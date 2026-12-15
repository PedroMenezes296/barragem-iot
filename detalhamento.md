# Detalhamento do projeto BarragemIot

## 1. Apresentação e objetivo

O BarragemIot é um protótipo acadêmico desenvolvido no Projeto Integrador V do curso de Engenharia de Computação da UNIPAMPA. O projeto reúne aquisição de dados com sensores, comunicação em rede, armazenamento, visualização web e execução de previsões em uma FPGA.

Seu objetivo é acompanhar o nível da água em uma maquete de reservatório, registrar as medições e sinalizar situações de nível baixo ou elevado. O painel também apresenta previsão de chuva e permite solicitar uma estimativa de nível ao modelo executado na FPGA.

As funcionalidades atendem a quatro necessidades principais:

- **Monitoramento:** acompanhar a altura relativa da água, os níveis disponíveis e a umidade do ar.
- **Histórico:** consultar as leituras recebidas e preservar o contexto de cálculo de cada registro.
- **Alarmes:** configurar limites e apresentar sinalização física na maquete e avisos no navegador.
- **Previsões:** consultar precipitação prevista e solicitar uma inferência ao modelo externo da FPGA.

Este documento consolida o comportamento descrito nas specs e observado no código do repositório. A existência de uma integração no código não comprova sua validação física na montagem. As referências técnicas específicas continuam sendo a [spec geral](SPEC.md), a [spec do backend](backend/SPEC.md) e a [spec do frontend](frontend/barragemIot-v2/SPEC.md).

## 2. Escopo e limites do protótipo

O sistema trabalha com uma maquete e depende da instalação e da calibração dos sensores. O percentual exibido representa **altura relativa da água**, sem equivalência automática com o volume armazenado.

Os alarmes e as previsões não constituem uma avaliação de segurança de barragens reais. O sistema não implementa controle automático de comportas, e a previsão da FPGA não comanda os atuadores da maquete.

Também é necessário distinguir três tipos de informação:

| Tipo | Origem e significado |
| --- | --- |
| Medição | Dados coletados pelos sensores e enviados pelo Arduino. |
| Indicador calculado | Nível, percentual e classificação derivados das medições e da calibração. |
| Previsão | Dados futuros de precipitação fornecidos pela Open-Meteo ou estimativa produzida pelo modelo da FPGA. |

Umidade relativa do ar não é precipitação. Distância medida pelo ultrassônico não é nível da água. A previsão meteorológica não fornece automaticamente a chuva histórica medida exigida pelo modelo de inferência.

## 3. Arquitetura geral

### 3.1. Partes do sistema

| Parte | Tecnologias e componentes | Responsabilidade |
| --- | --- | --- |
| Aquisição e atuação local | Arduino Mega 2560, Ethernet Shield W5100, HC-SR04, sensor resistivo, DHT, RTC DS3231, buzzer e relé | Coletar dados, comunicar-se com a API e decidir os alarmes físicos localmente. |
| Backend | NestJS, TypeScript, Prisma e Socket.IO | Validar leituras, calcular indicadores, persistir dados, fornecer a API e integrar os serviços externos. |
| Banco de dados | MongoDB | Armazenar leituras, configurações, estados de alarme e consultas meteorológicas. |
| Painel web | Next.js App Router, React, TypeScript, Material UI, Emotion e MUI X Charts | Apresentar dados, histórico, alarmes, meteorologia e solicitações de previsão. |
| Inferência | FPGA com Nios II, firmware C e comunicação JTAG UART | Executar o modelo externo e devolver uma previsão numérica. |
| Provedor meteorológico | Open-Meteo | Fornecer precipitação diária prevista para a localização configurada. |

### 3.2. Fluxos de comunicação

```text
Sensores → Arduino Mega → HTTP/Ethernet → Backend NestJS ↔ MongoDB
                 │                            │
                 └→ Buzzer e relé             ├→ Open-Meteo
                                              │
Navegador ↔ Servidor Next.js ↔ API HTTP         └→ nios2-terminal
    ↕                                               ↕
Socket.IO com o backend                         JTAG UART
                                                    ↕
                                               FPGA / Nios II
```

O Arduino não acessa o MongoDB diretamente. O navegador não acessa o banco nem se conecta diretamente à FPGA. As consultas HTTP do painel passam pelo servidor Next.js; os avisos Socket.IO conectam o navegador ao backend.

A FPGA se comunica com o computador que executa o backend por meio do USB-Blaster/JTAG UART. Não existe comunicação direta Arduino–FPGA no fluxo atual.

### 3.3. Fluxo de uma leitura

1. O Arduino coleta os sensores e obtém o horário no RTC.
2. O firmware monta o JSON V1 com os valores disponíveis e um identificador da medição.
3. A leitura é enviada por HTTP para `POST /leituras`.
4. O backend valida o contrato e consulta a configuração compartilhada.
5. O backend calcula nível, percentual e estado histórico quando houver dados válidos.
6. A leitura é gravada no MongoDB com o horário de recebimento e uma cópia da configuração utilizada.
7. Após a persistência, o backend emite `leitura:criada`.
8. O painel recebe o aviso e reconsulta os dados pela API.

Em paralelo, o Arduino avalia suas próprias amostras e decide a atuação física com a configuração local. Essa decisão não depende de consultar o estado de alarme calculado pelo backend.

## 4. Hardware e firmware do Arduino

### 4.1. Componentes utilizados

| Componente | Função no projeto |
| --- | --- |
| Arduino Mega 2560 | Executar o firmware de aquisição, comunicação e alarme local. |
| Ethernet Shield W5100 | Realizar a comunicação HTTP pela rede cabeada. |
| HC-SR04 | Medir a distância entre o sensor e a superfície da água. |
| Sensor resistivo | Fornecer uma medição complementar de nível dentro de sua faixa calibrada. |
| DHT | Medir a umidade relativa do ar; o fonte está configurado para DHT11. |
| RTC DS3231 | Fornecer data e hora da coleta com fuso informado no JSON. |
| Buzzer | Sinalizar alarmes de nível e falhas locais. |
| Relé | Disponibilizar uma saída física associada ao alarme. |
| EEPROM do Mega | Preservar configuração de alarme e contador de inicializações. |

O firmware está em [hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino](hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino). As regras locais de avaliação e armazenamento ficam em [local-alarm.h](hardware/arduino_pi5_ethernet/local-alarm.h).

### 4.2. Pinagem definida no fonte

| Sinal | Pino no Mega |
| --- | --- |
| ECHO do HC-SR04 | D2, com interrupção externa. |
| DHT | D3. |
| TRIG do HC-SR04 | D6. |
| Relé | D7. |
| Buzzer | D8. |
| Sensor resistivo | A0. |
| Seleção Ethernet do W5100 | D10. |
| Seleção do leitor SD do shield | Normalmente D4. |
| SPI do Mega | D50, D51, D52 e SS D53. |

A polaridade do relé deve corresponder ao módulo instalado. O fonte pressupõe acionamento em nível alto. A pinagem documenta o firmware, sem comprovar a ligação física da maquete.

### 4.3. Aquisição e periodicidade

Na configuração atual da maquete:

- O envio de leituras é agendado a cada **5 segundos**.
- A configuração de alarmes é consultada no início da comunicação e a cada **10 segundos**.
- O HC-SR04 é disparado em intervalos de aproximadamente **120 milissegundos** e usa interrupção no ECHO.
- A distância utiliza um filtro de até cinco amostras, com pelo menos três para iniciar uma média válida.
- A distância deixa de ser considerada atual quando passa mais de **1 segundo** sem amostra válida.
- A leitura do DHT é agendada a cada **2,5 segundos**.
- A leitura resistiva é agendada a cada **500 milissegundos**.

O ultrassônico evita `pulseIn()` e `delay()`. Entretanto, a comunicação HTTP e a biblioteca DHT ainda possuem trechos síncronos; o firmware não oferece uma garantia de prazo de tempo real.

### 4.4. Calibração e dados indisponíveis

O HC-SR04 mede distância, que será convertida em nível com a referência do fundo do reservatório. O sensor resistivo exige valores de calibração para seco, nível máximo e altura de referência.

No código atual, a calibração resistiva está indefinida. Por isso, o firmware omite `nivelResistivoCm` enquanto não houver condições para calculá-lo. Medições indisponíveis não devem ser representadas por zeros inventados.

O DHT participa da V1 com a umidade relativa. Temperatura não integra o contrato atual de leituras.

### 4.5. Comunicação e autonomia local

O firmware contém endereço e porta da API, identificação do dispositivo e parâmetros de rede ajustáveis no fonte. O endereço do servidor precisa corresponder ao computador acessível na rede do Arduino.

Uma leitura pendente é preservada com o mesmo conteúdo nas tentativas de reenvio. Isso não constitui uma fila completa de armazenamento de todas as amostras durante uma desconexão prolongada.

A configuração válida de alarmes é armazenada em duas cópias versionadas com CRC na EEPROM. Assim, a placa pode recuperar a última configuração sem rede e continuar avaliando novas amostras localmente.

Se uma medição se tornar inválida, um alarme de nível já ativo é preservado. Quando não há alarme ativo, uma falha de configuração ou medição pode produzir sinal intermitente no buzzer. A desativação explícita silencia o buzzer e desliga o relé.

## 5. Backend e contrato de dados

### 5.1. Organização

O backend fica em `backend/` e possui os módulos principais:

| Módulo | Responsabilidade |
| --- | --- |
| `leituras` | Receber, calcular, persistir e listar a telemetria; emitir notificações de novas leituras. |
| `alertas` | Gerenciar a configuração compartilhada e avaliar o estado atual. |
| `meteorologia` | Consultar, validar e armazenar previsões de precipitação. |
| `previsoes` | Receber solicitações de inferência e comunicar-se com a FPGA. |
| `prisma` | Disponibilizar o acesso ao MongoDB. |

O NestJS aplica validação global com DTOs. Campos desconhecidos são rejeitados. Os contratos também são publicados pelo Swagger em `/api/docs` e em JSON em `/api/docs-json`.

### 5.2. Conteúdo de uma leitura V1

| Campo | Obrigatoriedade e significado |
| --- | --- |
| `versao` | Obrigatório; inteiro igual a `1`. |
| `idDispositivo` | Obrigatório; texto não vazio que identifica o equipamento. |
| `idLeitura` | Obrigatório; texto não vazio que identifica a medição. |
| `timestampRtc` | Obrigatório; data e hora ISO 8601 com fuso explícito. |
| `distanciaCm` | Opcional ou nulo; distância numérica não negativa até a água. |
| `nivelResistivoCm` | Opcional ou nulo; nível não negativo obtido com calibração resistiva. |
| `umidadePct` | Opcional ou nulo; umidade entre 0 e 100%. |
| `nivelUltrassonicoCm` | Campo legado opcional; é validado, mas ignorado como entrada do cálculo. |

Exemplo ilustrativo de envio:

```json
{
  "versao": 1,
  "idDispositivo": "arduino-mega-01",
  "idLeitura": "arduino-mega-01-exemplo-001",
  "timestampRtc": "2026-12-11T10:00:00-03:00",
  "distanciaCm": 30,
  "umidadePct": 65
}
```

Os valores acima não representam uma medição real. O nível resultante depende da calibração salva para o dispositivo.

O validador atual permite uma requisição sem nenhuma medição opcional. A API não exige que ao menos um sensor tenha valor, embora os campos de identificação e horário continuem obrigatórios.

### 5.3. Campos calculados e rastreabilidade

Além dos valores recebidos, cada leitura pode registrar:

- `nivelUltrassonicoCm`: altura calculada a partir da distância e da referência do fundo.
- `percentualNivelPct`: altura relativa à referência de cheio.
- `estadoNaLeitura`: classificação histórica no momento da gravação.
- `configuracaoCalculo`: cópia dos parâmetros utilizados naquele cálculo.
- `recebidoEm`: horário de recebimento definido pelo backend.

O horário do RTC descreve a coleta no dispositivo. O horário de recebimento orienta a ordenação e a validade do estado atual no sistema.

A combinação `(idDispositivo, idLeitura)` é única no banco. O serviço faz inserção direta: reenviar uma leitura já persistida não resulta em confirmação idempotente. A violação de unicidade segue atualmente o tratamento padrão de erro HTTP 500.

### 5.4. Endpoints principais

| Método e rota | Entrada ou finalidade | Resultado principal |
| --- | --- | --- |
| `POST /leituras` | JSON V1 da medição. | HTTP 201 com `{ mensagem, leitura }`. |
| `GET /leituras` | Consulta do histórico. | Todas as leituras por recebimento decrescente. |
| `GET /alertas/configuracao` | Consulta da configuração compartilhada. | Parâmetros de dispositivo, calibração e alarmes. |
| `PUT /alertas/configuracao` | Atualização dos parâmetros. | Configuração salva. |
| `GET /alertas/estado` | Consulta do estado, com `idDispositivo` opcional. | Última avaliação e indicadores disponíveis. |
| `GET /meteorologia/previsao` | Consulta meteorológica da localização configurada. | Precipitação prevista para sete dias e metadados. |
| `POST /previsoes/fpga` | `{ "entradas": [...] }` com 14 números. | HTTP 201 com `{ "previsaoCm": valor }`. |

`GET /leituras` não possui filtros ou paginação remotos. O painel realiza essas operações localmente após receber os registros.

## 6. Cálculo do nível e configuração dos alarmes

### 6.1. Distância, nível e percentual

O backend calcula o nível ultrassônico pela relação:

```text
nivelUltrassonicoCm = distanciaFundoCm - distanciaCm
```

O resultado é arredondado para duas casas decimais. Para ser válido, o dispositivo deve coincidir com o configurado, a referência precisa ser válida e a distância deve estar entre 2 e 400 cm, sem ultrapassar a distância até o fundo. Caso contrário, o nível calculado é `null`.

O percentual segue a relação:

```text
percentualNivelPct = nivelUltrassonicoCm / alturaCheioCm × 100
```

O arredondamento é aplicado antes da classificação, com aritmética equivalente à do firmware. Zero é um valor válido. Resultados acima de 100% são mantidos, pois a referência de cheio pode ser ultrapassada.

**Exemplo ilustrativo:** com o sensor a 50 cm do fundo, distância medida de 30 cm e referência de cheio de 40 cm, o nível calculado é 20 cm e o percentual é 50%.

O backend calcula esses indicadores independentemente da ativação dos alarmes. Desativar a sinalização não elimina uma medição válida.

### 6.2. Configuração percentual V2

A configuração reúne identificação do dispositivo, ativação, distância até o fundo, altura equivalente a 100% e limites de seca, atenção e inundação.

As restrições principais são:

```text
2 < distanciaFundoCm <= 400
0 < alturaCheioCm <= distanciaFundoCm - 2
0 <= secaPct < atencaoPct < inundacaoPct <= 100
```

Os valores iniciais para instalações novas são 20%, 80% e 95%, com alarmes desativados e sem presumir a calibração física.

| Percentual com os limites padrão | Estado |
| --- | --- |
| Até 20%, inclusive | `seca`. |
| Acima de 20% e abaixo de 80% | `normal`. |
| A partir de 80% e abaixo de 95% | `atencao`. |
| A partir de 95% | `inundacao`. |

A classificação ocorre por intervalo em cada leitura válida. Não há histerese nem tempo mínimo de permanência em uma faixa.

Configurações antigas V1 continuam usando centímetros até conversão explícita. Essa conversão exige informar a altura de cheio e revisar limites incompatíveis.

### 6.3. Estado atual e validade

Além das faixas de nível, a API distingue:

| Estado | Significado |
| --- | --- |
| `desativado` | Alarmes desativados ou consulta de dispositivo diferente do configurado. |
| `sem_dados` | Não há dados válidos para a avaliação. |
| `desatualizado` | A última leitura recebida ultrapassou a validade de 30 segundos. |

A avaliação considera a última leitura **recebida** do dispositivo. O RTC não determina essa expiração. Alterar a calibração ou o dispositivo exige uma nova leitura para avaliar o novo contexto; o histórico não é recalculado.

Existe uma única configuração ativa, vinculada a um dispositivo. O banco pode armazenar registros de outros dispositivos, mas isso não equivale a possuir configurações independentes de alarme para todos eles.

### 6.4. Alarme físico e alarme do painel

| Aspecto | Arduino | Painel web |
| --- | --- | --- |
| Origem da avaliação | Amostras locais e última configuração válida. | Estado disponibilizado pelo backend. |
| Saída | Buzzer e relé. | Janela de confirmação, destaque visual e sirene do navegador. |
| Dependência de rede | Pode operar com configuração recuperada da EEPROM. | Depende de comunicação com o backend para receber atualizações. |
| Confirmação do usuário | Não é controlada pelo botão de confirmação do painel. | Silencia e confirma uma ocorrência na sessão do navegador. |

Salvar no painel não instala firmware nem confirma que o Arduino recebeu a alteração. Enquanto a placa estiver desconectada, ela e o backend podem usar configurações diferentes.

## 7. Persistência e atualização dos dados

### 7.1. Coleções do MongoDB

O [schema Prisma](backend/prisma/schema.prisma) define:

| Coleção | Conteúdo |
| --- | --- |
| `leituras` | Dados dos sensores, horário de recebimento, cálculos, estado histórico e configuração utilizada. |
| `configuracoes_alarmes` | Configuração compartilhada, início de validade da calibração e conteúdo original importado. |
| `estados_alarmes` | Última avaliação consultada por dispositivo. |
| `previsoes_meteorologicas` | Consultas meteorológicas validadas, dias previstos e validade. |

Leituras antigas sem indicadores calculados permanecem com esses valores nulos. Não há preenchimento retroativo automático.

Quando ainda não existe configuração no banco, o backend pode importar o arquivo indicado por `ALARM_CONFIG_FILE`, cujo padrão é `.data/alertas.json`. Sem arquivo, grava a configuração padrão desativada. Depois da importação, o MongoDB passa a ser a fonte da configuração.

### 7.2. Atualizações por Socket.IO

O Socket.IO utiliza a mesma porta HTTP do backend, path `/socket.io`, namespace `/` e transporte WebSocket.

| Evento | Uso |
| --- | --- |
| `leitura:criada` | Informa `{ id }` após persistir uma leitura. |
| `alertas:configuracao` | Avisa que a configuração foi salva. |

O painel agrupa avisos próximos e utiliza `router.refresh()` para reconsultar a API. Conexões e reconexões também recuperam os dados atuais.

Esses eventos não substituem o histórico persistido e não possuem garantia de entrega ou log durável. Uma falha na notificação não desfaz uma leitura salva. Alterações feitas diretamente no banco não emitem os eventos da aplicação.

O indicador de conexão informa a comunicação navegador–backend; ele não comprova que o Arduino está conectado ou enviando leituras.

## 8. Painel web e funcionalidades por página

### 8.1. Experiência geral

O frontend fica em `frontend/barragemIot-v2/`. A interface usa tema escuro, tons de azul, formatação `pt-BR` e layout responsivo, com navegação lateral no desktop e menu adaptado ao celular.

Carregamento, erro e ausência de dados possuem estados próprios. Os componentes preservam valores nulos, utilizam os indicadores calculados pelo backend e não acessam o MongoDB.

### 8.2. Visão geral — `/`

A página inicial reúne:

- Indicador do percentual de altura da água.
- Métricas de nível ultrassônico, nível resistivo quando disponível e umidade.
- Visualização das últimas leituras e gráfico de nível.
- Previsão diária de precipitação para sete dias.
- Formulário manual de previsão pela FPGA.

O indicador principal depende de calibração e dados recentes. Sem essas condições, mostra indisponibilidade. Quando o percentual ultrapassa 100%, o número real é preservado; somente o arco visual fica limitado.

### 8.3. Histórico — `/historico`

A página apresenta as leituras em tabela, com filtro de período e paginação locais. O horário de recebimento orienta a ordenação; o horário do RTC permanece disponível separadamente.

O botão **Previsão pela FPGA** abre um modal com seleção de dispositivo e prévia das últimas 14 medições desse equipamento. Essa seleção não depende do filtro ou da página atual da tabela.

Ao abrir o modal, o servidor Next.js consulta novamente a API. Ao solicitar a previsão, faz outra consulta para selecionar os registros mais recentes naquele momento. Por isso, a lista efetivamente enviada pode incluir medições recebidas depois da prévia inicial.

O envio é bloqueado quando há menos de 14 registros ou quando qualquer uma das 14 cotas está ausente ou inválida. O sistema não mistura dispositivos, não pula registros inválidos e não substitui valores por zero.

Após a resposta, o modal mantém a lista correspondente àquela tentativa junto da previsão. Reabrir o modal atualiza os dados e limpa o resultado anterior.

### 8.4. Alertas — `/alertas`

A página permite configurar:

- Identificador do dispositivo monitorado.
- Distância entre o sensor e o fundo.
- Altura correspondente a 100%.
- Limites percentuais de seca, atenção e inundação.
- Ativação ou desativação dos alarmes.

O formulário aceita vírgula decimal e segue as restrições do backend. Salvar com os alarmes desativados preserva os valores configurados.

Alarmes reais abrem uma janela global de confirmação e mantêm uma faixa fixa e fundo com a cor do estado. Confirmar silencia aquela ocorrência. Novas leituras do mesmo alerta e a navegação entre páginas preservam a confirmação. Uma mudança de tipo ou nova ocorrência após normalização exige outra confirmação.

A sirene depende de habilitação explícita no navegador. É possível silenciar a ocorrência ou desativar o áudio das próximas. Recarregar a página reinicia a memória de confirmação e exige habilitar novamente o som.

Quando os dados expiram ou a consulta falha, o último alerta permanece identificado como desatualizado ou indisponível, sem nova janela ou sirene. A falta de dados não representa normalização. Uma leitura normal válida ou a desativação explícita encerra o destaque.

Os eventos meteorológicos listados e o formulário de inscrição por e-mail são demonstrativos. O formulário valida e simula o cadastro, sem persistir endereços ou enviar mensagens.

### 8.5. Testes locais de interface — `/testes`

Essa página oferece um ambiente isolado para experimentar estados de alarme, confirmação, sirene e perda de dados. Utiliza estado local e não altera a configuração da API nem os atuadores da placa.

### 8.6. Dados reais e demonstração

| Modo | Comportamento |
| --- | --- |
| `DATA_SOURCE=api` | Padrão; consulta o backend e usa Socket.IO para avisos de atualização. |
| `DATA_SOURCE=mock` | Demonstração identificada com dados simulados e sem conexão Socket.IO. |

Uma falha da API não ativa automaticamente o modo de demonstração. Nesse caso, a interface apresenta indisponibilidade.

No modo de demonstração, as solicitações de inferência ficam bloqueadas, inclusive na validação do servidor.

## 9. Integração meteorológica

O backend consulta a Open-Meteo para obter `precipitation_sum`, em milímetros, para hoje e os seis dias seguintes no fuso configurado.

O painel apresenta precipitação, localidade, fonte e horário da consulta. Valores ausentes permanecem nulos e não são apresentados como chuva zero.

Uma resposta validada é persistida antes de ser disponibilizada e pode ser reutilizada por até **duas horas**, inclusive após reinício. A chave considera coordenadas, localidade, fuso e dia local. Mudanças de localização ou de dia exigem nova consulta.

Consultas simultâneas da mesma janela são agrupadas. Após falha, existe intervalo de um minuto para uma nova tentativa. Problemas de configuração, provedor ou persistência resultam em HTTP 503, sem gerar previsão fictícia.

A área meteorológica carrega separadamente no frontend. Com a página visível, reconsulta a cada duas horas e ao retornar à aba; após erro, tenta novamente a cada minuto.

Esses dados não dependem do RTC e não alteram os alarmes de nível ou a atuação física.

## 10. Previsão de nível pela FPGA

### 10.1. Papel da FPGA

A integração utiliza um programa C executado no processador Nios II implementado na FPGA. O arquivo [fpga/main_serial.c](fpga/main_serial.c) recebe entradas pela JTAG UART, chama a função externa `prever()` e devolve o resultado.

Os arquivos `rede_nn.h` e `inferencia.h`, com o modelo e a função de inferência, são externos ao repositório. O projeto Quartus, o BSP e os artefatos necessários para programar a placa também não estão incluídos. Portanto, o repositório isoladamente não permite reconstruir todo o ambiente da FPGA.

A execução de inferência depende desses arquivos, de `N_IN` compatível com 14 entradas e da placa programada. Os pesos finais, o horizonte previsto, a precisão e o tempo de inferência não podem ser comprovados apenas pelo código de integração.

### 10.2. Contrato HTTP e protocolo serial

`POST /previsoes/fpga` exige exatamente 14 números finitos. Cada valor deve estar entre `-21474836,48` e `21474836,47`, para que sua representação multiplicada por 100 caiba no inteiro de 32 bits com sinal utilizado na comunicação.

A ordem esperada pelo contrato segue o modelo treinado: cotas diárias em centímetros, da mais antiga à mais recente, seguidas pelas chuvas diárias em milímetros. A composição exata precisa ser compatível com o modelo externo; o contrato numérico, sozinho, não valida o significado das entradas.

O backend multiplica cada entrada por 100, arredonda e envia os inteiros em uma linha separada por espaços. O protocolo é:

| Mensagem | Significado |
| --- | --- |
| `PRONTO` | Aviso emitido pelo firmware ao iniciar. |
| Linha com 14 inteiros | Solicitação de inferência. |
| `R <inteiro>` | Resultado em centésimos de centímetro. |
| `E ENTRADAS` | Quantidade de entradas insuficiente ou inválida para o firmware. |

Para verificar a prontidão, o backend envia a linha curta `0` e aguarda `E ENTRADAS`. Esse procedimento permite conectar mesmo quando o aviso inicial `PRONTO` já foi perdido.

Na resposta `R <inteiro>`, a API divide o número por 100 e retorna um único campo `previsaoCm`. O resultado não é uma série de previsões para 14 dias futuros.

### 10.3. Formulário manual da visão geral

O usuário informa os 14 valores na ordem e nas unidades do modelo. São aceitos espaço, vírgula, ponto e vírgula ou quebra de linha como separadores; números decimais usam ponto.

Uma Server Action chama a API com o cliente gerado pelo Orval. Durante a solicitação, o formulário fica bloqueado e apresenta carregamento, resultado em centímetros ou mensagem de erro.

### 10.4. Uso das cotas do histórico

O fluxo do histórico envia provisoriamente 14 valores de `nivelUltrassonicoCm`, da medição mais antiga à mais recente. Cada registro é tratado como um dia, mesmo que as leituras tenham ocorrido com poucos segundos de diferença.

Esse fluxo não agrega medições por data, não acrescenta chuva medida e não converte automaticamente as cotas em uma janela de cota e chuva. A compatibilidade desse vetor formado somente por cotas com o modelo externo ainda não foi verificada.

Assim, a existência do botão e do envio à FPGA não comprova validade científica da previsão gerada a partir desse mapeamento.

### 10.5. Processo, fila e erros

O backend abre `nios2-terminal` sob demanda e mantém o processo entre consultas. Os pedidos são serializados em uma fila em memória, com uma inferência por vez em cada instância.

| Situação | Resposta da API |
| --- | --- |
| Corpo inválido ou diferente de 14 entradas | HTTP 400. |
| Terminal indisponível, falha de envio, desconexão ou rejeição da FPGA | HTTP 503. |
| Prontidão ou resultado não recebido no prazo | HTTP 504. |
| Inferência concluída | HTTP 201 com `previsaoCm`. |

O limite padrão é de **10 segundos por etapa** de prontidão e resposta, sem incluir a espera na fila. O frontend possui limite de **30 segundos** para a chamada. Uma fila longa pode fazer o painel encerrar a espera antes da API.

Após timeout, a conexão é encerrada para permitir uma tentativa posterior. O painel apresenta mensagens específicas do backend para indisponibilidade e timeout quando disponíveis.

As previsões não são persistidas e não modificam os alarmes.

### 10.6. Preparação do ambiente físico

Para usar a integração, é necessário:

1. Executar o backend no computador conectado ao USB-Blaster.
2. Compilar o programa Nios II com `main_serial.c` e os cabeçalhos externos do modelo.
3. Programar a FPGA com o `.sof` e carregar o `.elf` correspondente.
4. Disponibilizar `nios2-terminal` e suas dependências ao processo do backend.
5. Encerrar outros clientes da mesma JTAG UART, incluindo consoles do Eclipse.

A programação precisa ser repetida após desligar a placa. A JTAG UART admite um cliente por vez; a API e um terminal manual não devem disputar a conexão.

No Altera 13.1 para Windows, o terminal fica em `nios2eds/bin/nios2-terminal.exe` e depende das DLLs de `quartus/bin` e `quartus/bin/cygwin/bin`. O executável e os diretórios adicionais podem ser definidos pelas variáveis de ambiente do backend.

O arquivo [FPGA.md](FPGA.md) direciona para as specs atuais. Já [FPGA_INTEGRACAO.md](FPGA_INTEGRACAO.md) contém orientações e propostas de integração que não devem ser tomadas integralmente como contrato implementado; por exemplo, a API atual exige o vetor no corpo e não monta a janela consultando o banco.

## 11. Configuração e execução local

### 11.1. Backend

O backend exige Node.js/npm compatíveis com as dependências do projeto e MongoDB acessível. A instalação e a execução de desenvolvimento ocorrem dentro de `backend/`:

```powershell
cd backend
npm ci
npm run start:dev
```

Antes de iniciar, o ambiente precisa estar configurado. Os comandos `npx prisma generate` e `npx prisma db push` atendem, respectivamente, à geração do cliente e à sincronização do schema quando necessárias. O projeto utiliza MongoDB, sem migrations SQL.

| Variável | Finalidade |
| --- | --- |
| `DATABASE_URL` | Conexão com o MongoDB; manter credenciais no servidor. |
| `HOST` | Interface de escuta; padrão `127.0.0.1`. |
| `PORT` | Porta HTTP; padrão `3000`. |
| `CORS_ORIGIN` | Origem HTTP permitida; padrão `http://localhost:3001`. |
| `WS_ALLOWED_ORIGINS` | Origens de navegador permitidas no Socket.IO. |
| `ALARM_CONFIG_FILE` | Arquivo de configuração para importação inicial, quando não existe configuração no banco. |
| `WEATHER_LATITUDE` e `WEATHER_LONGITUDE` | Coordenadas da consulta meteorológica. |
| `WEATHER_LOCATION_NAME` | Nome da localidade exibida. |
| `WEATHER_TIMEZONE` | Fuso da previsão; o exemplo usa `America/Sao_Paulo`. |
| `NIOS2_TERMINAL_COMMAND` | Executável do terminal JTAG; aceita caminho completo, sem argumentos de shell. |
| `NIOS2_TERMINAL_EXTRA_PATH` | Diretórios acrescentados ao PATH somente do processo filho do terminal. |
| `FPGA_TIMEOUT_MS` | Limite de prontidão e resposta da FPGA; padrão `10000`. |

Para receber o Arduino, a interface de escuta deve aceitar conexões da rede, e o firmware deve apontar para o IP real do servidor. Os exemplos de ambiente do repositório documentam as opções; alterações exigem reiniciar o backend.

### 11.2. Frontend

Dentro de `frontend/barragemIot-v2/`, instalar as dependências, copiar `.env.example` para `.env.local`, ajustar o ambiente e iniciar o desenvolvimento:

```powershell
cd frontend/barragemIot-v2
npm ci
npm run dev
```

O painel usa a porta `3001`.

| Variável | Finalidade |
| --- | --- |
| `API_BASE_URL` | Endereço do backend para chamadas do servidor Next.js. |
| `OPENAPI_URL` | Endereço do JSON Swagger utilizado para atualizar o cliente. |
| `DATA_SOURCE` | Seleção explícita entre `api` e `mock`. |
| `WEBSOCKET_PUBLIC_URL` | Origem pública do backend acessível pelo navegador. |

As URLs HTTP de consulta e geração são utilizadas no servidor. A origem WebSocket é enviada ao navegador e deve corresponder a um endereço que ele consiga acessar, permitido em `WS_ALLOWED_ORIGINS`.

### 11.3. Contratos gerados

O snapshot OpenAPI fica em `frontend/barragemIot-v2/openapi/backend.json`, e o Orval gera os clientes e tipos em `src/generated/api/`.

- `npm run api:export`, no backend, exporta os contratos sem iniciar o servidor ou conectar ao banco.
- `npm run api:refresh`, no frontend, busca o OpenAPI configurado, valida e regenera o cliente.
- `npm run api:generate`, no frontend, utiliza o snapshot local.

Esses comandos apoiam a manutenção dos contratos e não são necessários a cada simples execução do painel. Os arquivos gerados não devem ser editados manualmente.

## 12. Estrutura do repositório

```text
ProjetoIntegrador5/
├── AGENTS.md                         Orientações de manutenção
├── SPEC.md                           Contexto e funcionalidades macro
├── detalhamento.md                   Visão consolidada e detalhada do projeto
├── FPGA.md                           Entrada para a documentação atual da FPGA
├── FPGA_INTEGRACAO.md                 Guia com contexto e propostas de integração
├── backend/
│   ├── SPEC.md                       Comportamento técnico do backend
│   ├── prisma/schema.prisma          Modelo de persistência
│   ├── src/leituras/                 Telemetria e notificações
│   ├── src/alertas/                  Configuração e avaliação de alarmes
│   ├── src/meteorologia/             Integração com a Open-Meteo
│   ├── src/previsoes/                Integração com a FPGA
│   └── test/                        Testes de integração e suporte
├── frontend/barragemIot-v2/
│   ├── SPEC.md                       Comportamento técnico do painel
│   ├── openapi/                      Snapshot dos contratos
│   └── src/
│       ├── app/                      Rotas, layouts e Server Actions
│       ├── components/               Componentes de interface
│       ├── services/                 Consultas e adaptação de dados
│       ├── hooks/                    Comportamentos compartilhados
│       ├── generated/api/            Clientes e tipos gerados
│       ├── mocks/                    Dados de demonstração
│       └── theme/                    Tema e apresentação
├── hardware/
│   ├── arduino_pi5_ethernet/          Firmware e regras do alarme local
│   └── tests/                        Testes locais do firmware com stubs
├── fpga/main_serial.c                Comunicação e chamada de inferência no Nios II
└── docs/                             Imagens PNG de referência conceitual
```

Os PNGs de `docs/` incluem propostas antigas, como uso de ESP12F. Eles são referências conceituais e não definem a arquitetura atual com Ethernet Shield W5100.

## 13. Situação das funcionalidades e limitações atuais

| Funcionalidade ou aspecto | Situação no repositório |
| --- | --- |
| Recebimento e persistência de leituras | Implementados na API e no schema MongoDB. |
| Cálculo de nível, percentual e estado histórico | Implementado, condicionado à calibração e à validade dos dados. |
| Configuração de alarmes pelo painel | Implementada, com persistência no backend. |
| Alarme físico independente da rede | Implementado no firmware com configuração em EEPROM; depende da montagem e da versão gravada. |
| Atualização do painel por avisos Socket.IO | Implementada, com reconsulta HTTP. |
| Histórico, filtro de período e paginação | Implementados no frontend; filtro e paginação são locais. |
| Avisos visuais, confirmação e sirene do navegador | Implementados; áudio depende de habilitação pelo usuário. |
| Previsão de chuva | Integrada à Open-Meteo com validação, persistência e reutilização por tempo limitado. |
| Solicitação manual de previsão à FPGA | Implementada no painel e na API; depende de placa e modelo externos. |
| Previsão a partir das 14 últimas cotas | Fluxo implementado com mapeamento provisório, sem compatibilidade comprovada com o modelo. |
| Calibração resistiva | Indefinida no firmware atual; o nível resistivo é omitido enquanto indisponível. |
| Arquivos do modelo e ambiente Quartus/BSP | Externos ao repositório. |
| Histórico diário de cota e chuva para a rede | Não há agregação diária de cotas nem fonte integrada de chuva medida. |
| Persistência das previsões da FPGA | Não implementada. |
| Inscrição por e-mail e eventos meteorológicos | Demonstrativos, sem envio real de e-mails ou persistência do cadastro. |
| Integração automática com ANA/HidroWeb | Não implementada no fluxo atual. |
| Autenticação | Não implementada. |
| Coordenação entre múltiplas instâncias | Não implementada para as filas e os recursos compartilhados descritos. |
| Confirmação idempotente de leitura duplicada | Não implementada; a unicidade no banco pode resultar em HTTP 500. |
| Validação física e precisão das previsões | Não comprovadas pela presença do código ou por este documento. |

## 14. Referências para aprofundamento

- [SPEC.md](SPEC.md): objetivo, contexto, relação entre as partes e limites gerais.
- [backend/SPEC.md](backend/SPEC.md): contratos HTTP, persistência, cálculo, alarmes, meteorologia, FPGA e integração com o Arduino.
- [frontend/barragemIot-v2/SPEC.md](frontend/barragemIot-v2/SPEC.md): páginas, apresentação, monitoramento e modos de dados.
- [backend/prisma/schema.prisma](backend/prisma/schema.prisma): estrutura persistida no MongoDB.
- [hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino](hardware/arduino_pi5_ethernet/arduino_pi5_ethernet.ino): configuração e execução do firmware da maquete.
- [fpga/main_serial.c](fpga/main_serial.c): protocolo implementado no programa Nios II.
- [AGENTS.md](AGENTS.md): orientações de manutenção do projeto e da documentação.
