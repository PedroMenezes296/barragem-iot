# Revisão de aderência do relatório Barragem-IoT

Data da revisão: 13/12/2026.

Documento analisado: `Barragem_IoT_PIV_ (1).pdf`, com 54 folhas. Foram lidos o texto integral e as tabelas, inspecionadas visualmente as páginas em folhas de contato e ampliadas as figuras e páginas técnicas relevantes.

As páginas citadas abaixo são as **páginas impressas no relatório**. No corpo principal, some 9 para obter a posição no leitor de PDF: página impressa 9 = folha 18 do PDF.

## Parecer

O relatório está amplamente alinhado ao software disponível. Descreve corretamente os fluxos separados de telemetria, alarmes, meteorologia e inferência, assim como as limitações atuais da integração neural. Não há base para declarar que todas as informações foram comprovadas: os resultados experimentais, parte do histórico das apresentações e os artefatos externos da FPGA não estão disponíveis para reprodução nesta revisão.

Os ajustes mais concretos são a nomenclatura da interface, a descrição do envio do sensor resistivo e a distinção entre os cinco segundos definidos no código e os cinco minutos atribuídos à apresentação. Os demais pontos abaixo são esclarecimentos ou necessidades de evidência, e não devem ser tratados automaticamente como informações falsas.

Não houve modificação do PDF, do firmware, da aplicação ou das specs. Não foram executados testes da aplicação, ensaios físicos ou treinamento de modelo. Esta é uma revisão documental e estática do código.

## Ajustes e esclarecimentos por página

### 1. Nome do painel: HidroLab versus BarragemIot

**Onde:** capa, resumo, seção 8, figuras e demais menções ao HidroLab; especialmente página 16.

O relatório apresenta HidroLab como o nome atual da interface. O guia antigo de integração também utiliza esse nome, portanto não é uma denominação sem qualquer origem documental. Entretanto, a versão atual do frontend exibe **BarragemIot** na sidebar e no título da página.

Evidências: [Sidebar.tsx](../frontend/barragemIot-v2/src/components/layout/Sidebar.tsx), linha 13; [layout.tsx](../frontend/barragemIot-v2/src/app/layout.tsx), linha 6; [guia de integração](../FPGA_INTEGRACAO.md).

**Correção sugerida:** “O painel web do Barragem-IoT, denominado HidroLab em documentos anteriores, é apresentado na versão atual da interface como BarragemIot.” Se HidroLab continuar sendo o nome escolhido pela equipe, explicitar que é uma denominação do relatório ainda não refletida na interface consultada.

### 2. Intervalo de cinco minutos não está configurado no código disponível

**Onde:** seção 4.8, página 9; seção 10.4, página 22; seção 14.3, página 35.

O relatório reconhece cinco segundos no firmware documentado e atribui cinco minutos à configuração de apresentação informada pela equipe. A distinção está correta, mas a segunda afirmação depende de evidência externa: o código disponível define `INTERVALO_ENVIO_MS = 5000UL`. Não foi localizada uma variante com 300.000 ms.

O backend considera a leitura atual por 30 segundos. Se a placa realmente enviar a cada cinco minutos, mantendo esse backend, haverá períodos com estado desatualizado entre os envios. Isso afeta o estado atual e o indicador principal; não significa que todo o histórico seja apagado ou que o alarme local deixe de funcionar.

Evidências: [firmware](../hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino), linhas 60 e 628; [AlertasService](../backend/src/alertas/alertas.service.ts), linha 365.

**Correção sugerida:** “O firmware disponível no repositório agenda a geração de telemetria a cada cinco segundos, em condições normais de operação. Um intervalo de cinco minutos para a apresentação exige identificar a versão gravada na placa e conferir sua compatibilidade com a validade de 30 segundos utilizada pelo painel.”

Os intervalos são agendamentos do firmware, sujeitos às operações síncronas e às retentativas; não são garantias formais de execução exatamente nesses instantes.

### 3. Sensor resistivo está explicitamente desabilitado no payload

**Onde:** seção 4.5, página 8; tabela 24, página 40; trabalhos futuros, página 43.

É correto dizer que a calibração está indefinida e que o nível resistivo não é enviado. Falta uma precisão: `montarPayload()` define `const bool temNivelResistivo = false`, sem chamar `obterNivelResistivo()`. Assim, mesmo o preenchimento das constantes de calibração não habilitaria sozinho o envio.

A leitura analógica e a função de conversão existem, mas a integração da conversão ao payload está desabilitada.

Evidência: [firmware](../hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino), linhas 326, 334 e 371.

**Correção sugerida:** “O firmware contém leitura analógica e uma rotina de conversão do sensor resistivo, mas a calibração permanece indefinida e seu envio no JSON está explicitamente desabilitado.”

Nos trabalhos futuros, mencionar “calibrar o sensor resistivo e habilitar sua participação no payload após validação”.

### 4. Resultados de treinamento não podem ser confirmados pelo repositório

**Onde:** seções 12.3 a 12.6, páginas 25 a 27; tabelas 14, 15, 16 e 17.

Não foram encontrados os CSVs, notebooks, saídas de treinamento ou o documento de resultados V1 citado na referência [6]. Portanto, não foi possível confirmar:

- As contagens de 21.193 cotas, 28.844 precipitações, 20.103 vazões e 18.585 datas comuns.
- O descarte de janelas descontínuas, a divisão cronológica e o ajuste dos normalizadores somente no treino.
- Os valores de MAE, RMSE e R² das versões V1 e V3, nem as 2.251 datas comuns da V3.
- As arquiteturas efetivamente experimentadas e a equivalência entre notebook, pesos exportados e versão embarcada.

Os valores e procedimentos podem estar corretos, mas precisam ser vinculados aos registros originais do experimento. As referências genéricas de bibliotecas explicam os métodos, mas não comprovam que o experimento da equipe os seguiu.

**Conferência aritmética:** as amostras da tabela 15 somam 18.252 e seus percentuais arredondam para 68%, 12% e 20%. Há 333 registros a menos que as 18.585 datas comuns da tabela 14. A diferença pode resultar da criação das janelas e dos critérios de elegibilidade; não é, isoladamente, um erro. Explicar essa passagem com base no notebook.

**Correção sugerida:** acrescentar a identificação do notebook, da versão e da saída que sustenta cada tabela; informar as unidades de MAE e RMSE, caso confirmadas como centímetros. R² é adimensional. Manter a ressalva já existente de que os resultados históricos não descrevem automaticamente o modelo final.

### 5. Resultados numéricos da FPGA precisam dos vetores e logs originais

**Onde:** seção 13.7, páginas 31 e 32; tabela 19; resumo e conclusão.

O guia de integração registra inferência em bancada com pesos de teste e servidor textual ainda dependente de confirmação na placa. Essa distinção foi preservada corretamente no PDF.

Entretanto, as cinco linhas da tabela 19 e a diferença máxima inferior a 0,002 não foram localizadas em logs ou scripts reproduzíveis disponíveis. O guia apresenta um vetor de exemplo com saída `R 277098`; a tabela apresenta 277100 no teste 0, sem informar seu vetor. Não se pode concluir que exista erro entre esses valores sem saber se foram usados o mesmo vetor, os mesmos pesos e o mesmo procedimento de quantização.

Evidências disponíveis: [guia de integração](../FPGA_INTEGRACAO.md), seções 2, 4 e 5; [servidor textual](../fpga/main_serial.c).

**Correção sugerida:** identificar, para a tabela 19, os vetores, a versão dos pesos e o log do console. Separar a comparação Keras versus simulação em C da comparação Nios II versus referência após representação multiplicada por 100.

A diferença de uma unidade na representação ×100 equivale corretamente a 0,01 na escala original. Isso não contradiz automaticamente a comparação inferior a 0,002, pois são etapas distintas.

### 6. Detalhes de configuração e dificuldades da FPGA não são reprodutíveis com os arquivos atuais

**Onde:** seções 13.1 a 13.6, páginas 28 a 31; seções 18.1, páginas 40 e 41.

A configuração geral Cyclone III, Nios II/e, 48 KB e JTAG UART é compatível com o guia existente. O PDF informa corretamente que o projeto Quartus/Qsys, o BSP e os cabeçalhos do modelo são externos.

Não estão disponíveis para conferir a configuração efetivamente compilada, os relatórios de uso de memória, a versão do compilador ou os episódios de falha descritos. Em particular, não é possível reproduzir a exigência de 69 blocos, o excesso de 31.680 bytes, a troca de arquivo time-limited ou a correção da atribuição de clock apenas com `main_serial.c`.

**Correção sugerida:** manter esses relatos como histórico técnico acompanhado de relatórios ou capturas da equipe. Vincular a configuração final ao `.qsys`, `.qsf`, BSP e relatório de compilação correspondentes. A reserva sobre o timer já existente na tabela 18 é apropriada.

**Conferência aritmética:** para uma MLP 14 → 64 → 32 → 1 com vieses, os 3.073 parâmetros e 12.292 bytes apresentados estão corretos, supondo quatro bytes por parâmetro. Isso confirma o cálculo, não que essa arquitetura esteja atualmente embarcada.

### 7. Histórico de sprints: distinguir implementação de validação em bancada

**Onde:** tabela 1, página 4; seção 16 e tabela 23, página 39; tabela 24, página 40.

O histórico Git sustenta a evolução geral: criação do NestJS em outubro, persistência em outubro, frontend em novembro, Swagger/Orval/Socket.IO/alarmes em novembro e integração FPGA em dezembro.

Também foi possível recuperar do histórico Git os documentos `docs/Apresentacao2.pdf` e `docs/relatorioParcial2.pdf`, incluídos no commit `576bd99`, de 23/10/2026, e posteriormente removidos da árvore atual. Eles corroboram a mudança de Python para NestJS, de Wi-Fi para W5100, a pesquisa ANA e o estágio inicial do contrato V1.

Não foram localizadas as apresentações de 06/11 e 27/11 nem seus registros físicos. Commits de implementação não comprovam, sozinhos, que o circuito ou uma apresentação funcionaram em determinada data.

**Correção sugerida:** anexar ou disponibilizar as Sprint Reviews citadas e seus registros. Até isso, tratar a validação em bancada como informação histórica atribuída à equipe/documentos citados, sem apresentá-la como verificada por esta revisão.

### 8. Capítulo de testes pode representar melhor os testes existentes

**Onde:** seção 16, páginas 38 e 39.

Além das apresentações e verificações manuais, existem testes automatizados no repositório. O capítulo praticamente não os caracteriza.

Exemplos: [testes de serialização e falhas da FPGA](../backend/src/previsoes/fpga.service.spec.ts), [testes de meteorologia](../backend/src/meteorologia/meteorologia.service.spec.ts), [testes de persistência das leituras e avisos](../backend/src/leituras/leituras.service.spec.ts) e [testes locais do firmware com stubs](../hardware/tests/local-alarm.test.cpp).

O teste da integração FPGA substitui o processo terminal por um mock; o teste do firmware usa stubs de hardware. A existência desses testes não equivale à validação do circuito físico.

**Texto sugerido:** “O repositório também contém testes automatizados para comportamentos do backend, integração serial simulada e regras do firmware com stubs. Esses testes complementam os ensaios de bancada, sem substituí-los.”

Não informar quantos passaram nem registrar sucesso de execução sem um resultado efetivamente obtido. Nenhum teste foi executado nesta revisão.

### 9. Precisões menores sobre horário, ordenação e protocolo

**Onde:** seção 4.7, página 8; seção 8.4, página 18; seção 14.2, página 34; tabela 20, página 36.

- O RTC é consultado ao montar o payload. A distância enviada é uma média das amostras recentes. Portanto, `timestampRtc` identifica o instante de montagem da leitura de telemetria, não uma captura individual de cada borda do ECHO. A distinção entre horário do dispositivo e recebimento pelo backend está correta.
- A previsão usa as **14 últimas leituras por recebimento**, do dispositivo selecionado, e valida suas cotas. Não procura retrospectivamente 14 cotas válidas pulando registros inválidos. A seção 14.2 explica o bloqueio corretamente; a expressão “14 cotas disponíveis” da seção 8.4 pode ser substituída para evitar ambiguidade.
- A prévia do modal mostra a mais recente primeiro; o vetor enviado segue da mais antiga à mais recente. A afirmação sobre a ordem de envio está correta.
- A API exige exatamente 14 números. O parser C lê no máximo `N_IN` inteiros e ignora valores adicionais depois deles. `E ENTRADAS` não é uma validação semântica completa dos dados ou uma garantia de rejeitar todo tipo de conteúdo extra. A linha tem capacidade útil de 199 caracteres no fonte atual. Esses são detalhes adicionais para a seção de limites do protocolo, sem invalidar o fluxo HTTP descrito.

Evidências: [montagem da telemetria](../hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino), linha 364; [seleção das leituras](../frontend/barragemIot-v2/src/utils/history.ts), linha 6; [ação do histórico](../frontend/barragemIot-v2/src/app/%28monitoramento%29/historico/actions.ts), linha 16; [modal](../frontend/barragemIot-v2/src/components/history/HistoryPredictionDialog.tsx), linha 107; [parser C](../fpga/main_serial.c), linhas 11, 38 e 63.

### 10. Pendências editoriais e bibliográficas

**Onde:** capa; abstract nas folhas 2 e 3; referências na página 45.

- A capa ainda contém campos de preenchimento para integrantes e professor/orientador.
- O abstract começa na mesma página do resumo e continua na seguinte. É uma observação de apresentação; conferir o formato exigido pela disciplina.
- As figuras são predominantemente conceituais. Elas explicam a arquitetura, mas não substituem as capturas e registros experimentais citados como evidência.
- As referências [2], [3] e [6] precisam permitir localizar os documentos e resultados internos usados nas afirmações.
- A referência [7] não informa edição, ano ou localização do manual que fundamenta a pinagem; completar a identificação. O mesmo vale para a versão do manual Nios II.
- A referência [11] tem título de documentação da API, mas aponta para a página inicial. Para reproduzir os parâmetros, indicar a página específica de documentação. Conferir também as demais referências genéricas, suas versões e datas de acesso conforme o padrão adotado pela disciplina.
- A descrição da metodologia Scrum é compatível com o histórico documental, que menciona PBL e práticas inspiradas em Scrum. Se a intenção for afirmar adoção integral do framework, sustentar isso com os registros da equipe.

## Conferência dos capítulos

| Parte | Páginas impressas | Resultado da comparação |
| --- | --- | --- |
| Resumo e abstract | i–ii | Arquitetura e ressalvas coerentes; validações históricas dependem dos registros e o nome do painel precisa ser harmonizado. |
| 1. Introdução e objetivos | 1–2 | Compatíveis com o protótipo e seus limites; previsão é complementar e não controla atuadores. |
| 2. Metodologia e evolução | 2–4 | Evolução geral compatível com Git e documentos recuperados; não comprovadas todas as apresentações citadas. |
| 3. Arquitetura | 4–6 | Separação de responsabilidades e canais coerentes. A figura 1 representa corretamente os caminhos distintos. |
| 4. Hardware | 6–11 | Pinagem, interrupção ECHO, filtragem, DHT, RTC, EEPROM e atuação local coerentes; esclarecer cinco minutos e resistivo desabilitado. |
| 5. Telemetria | 11–12 | V1, campos opcionais, legado ignorado, unicidade e ausência de confirmação idempotente coerentes. |
| 6. Backend | 13–15 | Módulos, rotas de domínio, Swagger, OpenAPI, Orval, validação e ausência de autenticação coerentes. |
| 7. Persistência | 15–16 | Coleções, indicadores históricos, snapshot e ausência de recálculo retroativo coerentes com schema e serviço. |
| 8. Frontend | 16–18 | Páginas, modo mock explícito e funções coerentes; ajustar nomenclatura e a expressão sobre cotas disponíveis. |
| 9. Atualização | 18–19 | Socket.IO notifica após persistência e o frontend reconsulta; reconexão e limites de entrega corretamente descritos. |
| 10. Calibração e alarmes | 19–22 | Fórmulas, faixas 20/80/95, arredondamento, validade de 30 s e independência dos atuadores coerentes. A figura 5 está consistente com as equações. |
| 11. Meteorologia | 23–24 | Sete dias, chuva em mm, cache persistido de duas horas, retentativa e separação da rede neural coerentes. |
| 12. Estudo neural | 24–27 | Contexto ANA corroborado por documento histórico; resultados e procedimentos experimentais não reproduzíveis com os arquivos disponíveis. |
| 13. FPGA | 27–33 | Integração e descrição geral compatíveis com o guia; configuração detalhada, cabeçalhos e resultados dependem de artefatos externos. Contagem de parâmetros correta. |
| 14. API e FPGA | 33–38 | Manual, histórico, 14 números, ordem de envio, ausência de chuva automática, ping, fila, timeouts e status HTTP coerentes. |
| 15. Separação dos fluxos | 38 | Coerente com a implementação. |
| 16. Testes e evidências | 38–39 | Distingue implementação de validação física corretamente; completar fontes e caracterizar testes automatizados. |
| 17. Estado atual | 39–40 | Entregas de software compatíveis; validações em bancada dependem das fontes citadas. |
| 18. Dificuldades e limites | 40–42 | Limites de software coerentes; episódios e números específicos da FPGA exigem logs externos. |
| 19. Trabalhos futuros | 42–43 | Compatíveis com lacunas atuais; acrescentar habilitação do resistivo ao trabalho de calibração. |
| 20. Conclusão | 43–44 | Mantém a distinção adequada entre fluxo computacional e validade científica; resultados históricos precisam das respectivas fontes. |
| Referências | 45 | Completar identificação e acesso às fontes técnicas e experimentais. |

## Afirmações técnicas confirmadas no código

- ECHO do HC-SR04 em interrupção externa com `CHANGE`; aquisição ultrassônica sem `pulseIn()` ou `delay()` no sketch. Existem operações síncronas no restante do fluxo. Durante a espera por bytes HTTP, ultrassom e alarme local continuam sendo atendidos explicitamente.
- Média de até cinco amostras, mínimo de três e validade de um segundo desde a última amostra válida.
- DHT participa com umidade; temperatura e precipitação não fazem parte do JSON V1.
- Arduino e backend calculam indicadores independentemente; o alarme físico é decidido localmente com a configuração válida. O painel não envia comandos diretos de atuação ao buzzer ou relé.
- A última configuração pode ser recuperada da EEPROM com duas cópias e CRC. Retentativas preservam uma leitura pendente, sem fila offline completa.
- O contrato V1 aceita ausência de todas as medições opcionais, rejeita campos desconhecidos e ignora o nível ultrassônico legado como fonte do cálculo oficial.
- A persistência usa Prisma/MongoDB, com unicidade de dispositivo e ID da leitura, sem confirmação idempotente específica para duplicação.
- O backend calcula nível e percentual, preserva o contexto de cálculo e não recalcula automaticamente registros antigos.
- O painel diferencia API e mock; falha na API não ativa dados simulados silenciosamente. Cadastro de e-mail e eventos meteorológicos permanecem demonstrativos.
- A Open-Meteo fornece hoje e os próximos seis dias; esses dados não são adicionados automaticamente às entradas da FPGA.
- O histórico envia as 14 últimas cotas do dispositivo, sem agregação diária, ordenadas da mais antiga à mais recente. Registros inválidos bloqueiam o envio.
- A API aceita 14 números no total e retorna uma única previsão. Não implementa 14 cotas mais 14 chuvas nem uma série de 14 previsões futuras.
- A integração JTAG utiliza inteiros ×100, ping `0`/`E ENTRADAS`, serialização por instância e timeout. O modelo neural propriamente dito depende de arquivos externos.

## Limite do parecer

A comparação confirma aderência documental ao código disponível e aponta afirmações que ainda precisam de comprovação. Não atesta a versão atualmente gravada nas placas, a montagem física, a execução das apresentações, a precisão hidrológica, os resultados originais de treinamento ou a configuração final de hardware externo ao repositório.

Para fechar a revisão experimental, as fontes necessárias são: registros das Sprint Reviews de novembro; notebook e dados/versionamento do experimento ANA; vetores e console da inferência; configuração Quartus/Qsys/BSP; e identificação do firmware efetivamente utilizado na apresentação.
