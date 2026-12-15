# Frontend — BarragemIot

O painel permite acompanhar o reservatório, consultar histórico e configurar os alarmes da maquete. Usa Next.js App Router, React, TypeScript, Material UI, Emotion e MUI X Charts. Contexto geral: [spec do projeto](../../SPEC.md). Regras de cálculo e contratos: [spec do backend](../../backend/SPEC.md).

## Páginas e experiência

| Rota | Finalidade |
| --- | --- |
| `/` | Visão geral com percentual de altura, níveis dos sensores, umidade, últimas leituras, previsão diária de chuva e solicitação manual de previsão à FPGA. |
| `/historico` | Tabela de leituras com filtro de período e paginação locais; estimativa pela FPGA usando os últimos 7 níveis em um modal. |
| `/alertas` | Configuração de dispositivo, calibração, ativação e limites; monitoramento real, eventos demonstrativos e formulário de e-mail simulado. |
| `/testes` | Ambiente isolado para experimentar alarmes, confirmação, sirene e perda de dados com estado local, sem modificar a API ou a placa. |

A interface usa tema escuro, tons de azul, formatação `pt-BR` e layout responsivo, com sidebar no desktop e menu adaptado ao celular. Carregamento, erro e ausência de dados têm estados próprios.

## Dados e apresentação

`DATA_SOURCE=api` é o padrão: leituras, percentual calibrado, estado dos alarmes e previsão vêm do backend. `DATA_SOURCE=mock` seleciona uma demonstração identificada e sem conexão Socket.IO. Uma falha da API mostra indisponibilidade, sem troca automática por mocks.

Os serviços consultam a API no servidor Next.js com clientes Fetch gerados pelo Orval, timeout e sem cache HTTP. Adaptadores convertem os DTOs para os modelos de apresentação, preservando os valores calculados pelo backend. Componentes não acessam MongoDB nem recalculam calibração.

O histórico e os gráficos usam o horário de recebimento (`recebidoEm`) para ordenação; o horário do RTC permanece disponível separadamente. Distância e nível são grandezas diferentes. Valores nulos não viram zero, e nível resistivo só é comparável dentro de sua faixa calibrada.

Se o firmware não tiver horário válido do RTC, o backend preenche `timestampRtc` com o horário de recebimento em UTC. Nesse fallback, o horário separado coincide com `recebidoEm` e não representa o instante original da coleta.

O contrato gerado inclui `resistivoRaw`, a leitura bruta de A0 entre 0 e 1023, usada nos botões de calibração e nunca interpretada diretamente como centímetros. O card resistivo e o gráfico usam a altura desde o fundo calculada pelo backend; o percentual resistivo usa a altura de cheio comum à barragem. Sem calibração, o nível permanece indisponível. Leituras antigas sem `estadoResistivo = na_faixa` não entram na comparação numérica, pois seu valor resistivo pode representar apenas imersão local; seus valores originais permanecem na API.

Com sensor seco, card e histórico mostram “Água não alcançou a faixa sensível”; com todas as trilhas cobertas, mostram “Faixa sensível coberta — limite de medição”. Os dois extremos ficam sem altura exata e percentual resistivos; o gráfico mantém lacunas. A comparação usa apenas o interior da faixa calibrada, sem extrapolar para o restante do reservatório.

O card principal usa o percentual e a validade do estado atual do backend. Sem calibração ou dados recentes, mostra indisponibilidade. Acima de 100%, mantém o número real e limita apenas o arco visual. A porcentagem expressa altura relativa, sem equivalência automática com volume.

A previsão apresenta hoje e os seis dias seguintes, precipitação em milímetros, localidade, fonte e horário da consulta ao provedor no fuso configurado. Dias nulos ficam sem barra, sem sugerir chuva zero. A área meteorológica carrega separadamente com `Suspense`. Com a página visível, reconsulta a cada duas horas e ao retornar à aba; após erro, tenta novamente a cada minuto.

A lista de eventos meteorológicos continua demonstrativa e separada dos alarmes reais de nível. O formulário de e-mail apenas valida e simula o cadastro; não envia mensagens nem persiste endereços.

O cartão da FPGA na visão geral recebe manualmente 7 níveis em cm, da medição mais antiga à mais recente, sem chuva. Aceita espaço, vírgula, ponto e vírgula ou quebra de linha como separadores; decimais usam ponto. Uma Server Action compartilhada com o histórico consulta `POST /previsoes/fpga` com o cliente Orval e `API_BASE_URL`, sem expor uma URL HTTP adicional ao navegador. A chamada tem limite de 30 segundos (timeout HTTP, sem equivalência com o horizonte previsto) e apresenta resultado em cm ou mensagem de erro. O formulário fica bloqueado durante a solicitação e no modo demonstração, que também é recusado no servidor. A previsão depende da placa conectada e programada e não modifica os alarmes. Protocolo e preparação estão na [spec do backend](../../backend/SPEC.md#previsão-pela-fpga).

Nas respostas 503 e 504 da previsão pela FPGA, a ação apresenta a mensagem específica do backend quando houver `message` textual, permitindo distinguir executável ausente, dependências não carregadas, terminal ocupado e timeout. Sem mensagem válida, usa a orientação genérica para o status. Falhas de comunicação com a API também têm mensagem própria.

No histórico, o botão “Previsão pela FPGA” abre um modal com seleção de dispositivo. No modo API, a abertura reconsulta as leituras no servidor Next.js, sem cache, para montar a prévia das últimas 7 medições por recebimento, independentemente dos filtros e da paginação. A prévia mostra a mais recente primeiro, com ID da leitura, horário com segundos e posição na sequência. Cada entrada mantém o horário real, sem representar artificialmente um dia. O nível corresponde a `nivelUltrassonicoCm`; somente esse nível em cm é enviado em `{ entradas: number[] }`.

Ao solicitar a previsão, uma Server Action consulta novamente a API e seleciona as 7 leituras mais recentes do dispositivo naquele momento, valida os níveis e envia o vetor da medição mais antiga à mais recente pela ação compartilhada da FPGA. A lista retornada com o resultado corresponde aos registros selecionados nessa tentativa, podendo incluir leituras recebidas após a prévia. Dispositivos diferentes não são misturados. Menos de 7 registros, nível ausente/não finito/negativo, mudança da referência ao fundo, intervalos fora de 5 ± 2 segundos ou duração total fora de 30 ± 2 segundos bloqueiam o envio. A validação é compartilhada entre a prévia e o servidor, sem substituir valores por zero, interpolar ou pular leituras. Falha na reconsulta apresenta erro e não envia uma lista antiga.

O modal mostra carregamento, erro ou a estimativa única em cm e preserva a lista da consulta ao exibir a resposta, mesmo com novas leituras no histórico. A seleção fica bloqueada durante a atualização inicial e a solicitação; o modal pode ser fechado. Reabrir reconsulta os dados e limpa o resultado anterior. No modo demonstração, a prévia usa os mocks da página e o envio fica desabilitado. O cartão manual e o modal identificam o resultado como experimental: os pesos originais foram treinados com cotas diárias de rio e precisam de treinamento e avaliação locais para representar uma previsão em segundos da maquete. A unidade original do estudo não foi confirmada; apresentar `previsaoCm` não comprova essa equivalência. O frontend não transforma o horizonte do modelo, não usa chuva e não apresenta uma série de previsões futuras.

## Configuração e monitoramento dos alarmes

O formulário permite informar dispositivo, distância do sensor ao fundo, altura correspondente a 100%, limites de seca/atenção/inundação e ativação. Aceita vírgula decimal e segue as faixas validadas pelo backend. Configurações antigas em centímetros podem ser convertidas explicitamente após informar a altura de 100%, com revisão de limites inválidos ou sobrepostos. Salvar desativado mantém os valores guardados.

Na mesma tela `/alertas`, a seção resistiva permite habilitar/remover sua calibração e informar a altura do **topo das trilhas sensíveis** ao fundo, com faixa fixa de 4 cm. Mostra o intervalo de altura calculado (`topo - 4` até `topo`). Sem valores salvos, sugere 15,70 cm para a referência ultrassônica e 9,60 cm para o topo resistivo, mantendo a altura de cheio em branco e a calibração resistiva desabilitada. As sugestões não são aplicadas automaticamente. A altura de cheio é única para os dois sensores e não corresponde necessariamente ao topo do resistivo.

“Capturar sensor seco” e “Capturar com 4 cm cobertos” consultam as leituras pela API existente, por Server Action e sem cache. Após obter a leitura inicial do dispositivo selecionado, aguardam outra leitura com ID e recebimento posteriores, por até 15 segundos, consultando a cada segundo. A nova leitura precisa conter ADC inteiro válido e recebimento recente. Erro ou timeout limpa a referência em recaptura e apresenta a falha, sem salvar. Os botões mostram carregamento; a captura concluída exibe ADC, ID e horário de recebimento. A orientação é manter as trilhas secas ou os 4 cm cobertos durante a operação, sem molhar conectores.

Capturas preenchem apenas o rascunho. Salvar exige ambas as referências distintas, posição válida e os demais campos existentes, incluindo a altura de cheio. A calibração passa a valer nas próximas leituras; retirar a habilitação e salvar a remove. Trocar o dispositivo limpa as capturas. Atualizações ao vivo de leituras preservam o formulário, e seus controles ficam bloqueados durante captura/salvamento. O modo demonstração bloqueia captura e persistência. Essa calibração não exige editar o `.ino`; os alarmes permanecem ultrassônicos.

Alarmes reais de seca, atenção ou inundação abrem uma janela global de confirmação e mantêm faixa fixa e fundo na cor do estado. Confirmar fecha a janela e silencia aquela ocorrência. Novas leituras do mesmo alerta e navegação entre páginas preservam a confirmação; mudança de tipo ou nova ocorrência após normalização exige outra confirmação. Recarregar reinicia essa memória.

O som depende de habilitação explícita no navegador. A sirene contínua alterna entre frequências; é possível silenciar só a ocorrência ou desativar o áudio das próximas. Após recarregar, o áudio precisa ser habilitado novamente. Esses controles não alteram os atuadores físicos.

Se a leitura expirar após 30 segundos ou a consulta falhar, o último alerta conhecido permanece identificado como desatualizado/indisponível, sem sirene ou nova janela. A falta de dados não indica normalização. Recuperar o mesmo alerta preserva sua confirmação; leitura normal válida ou desativação explícita encerra o destaque. Eventos demonstrativos não acionam o monitor global.

## Atualização e contratos

Uma conexão Socket.IO compartilhada recebe `leitura:criada` e `alertas:configuracao`, agrupa avisos próximos e dispara `router.refresh()` para reconsultar a API. Conectar ou reconectar também recupera os dados atuais. O evento não insere medições diretamente na interface. O indicador de conexão representa navegador → backend, sem confirmar que o hardware está online.

`openapi/backend.json` guarda o snapshot do Swagger; `orval.config.ts` configura a geração em `src/generated/api`. Não editar os arquivos gerados nem duplicar manualmente os DTOs. `npm run api:refresh` baixa, valida e regenera a partir de `OPENAPI_URL`; `npm run api:generate` usa o snapshot local, inclusive o exportado pelo backend.

## Organização e ambiente

`src/app` contém rotas, composição e responsabilidades do Next.js. Componentes ficam em `src/components`, agrupados por página ou uso compartilhado. Serviços, hooks, adaptadores, tipos de apresentação, tema, utilitários e mocks mantêm responsabilidades separadas. Não há diretório `features` nem dados mockados dentro dos componentes.

Em `frontend/barragemIot-v2/`, usar `npm ci`, copiar `.env.example` para `.env.local` e executar `npm run dev`. O painel usa a porta 3001; o backend usa 3000 por padrão.

| Variável | Uso |
| --- | --- |
| `API_BASE_URL` | Endereço HTTP do backend para chamadas no servidor Next.js. |
| `OPENAPI_URL` | Endereço do JSON Swagger para atualizar o cliente. |
| `DATA_SOURCE` | Seleção explícita entre `api` e `mock`. |
| `WEBSOCKET_PUBLIC_URL` | Origem pública do backend acessível pelo navegador, sem caminho ou credenciais. |

As URLs HTTP de consulta e de geração são privadas do servidor; a origem WebSocket é enviada ao navegador. A origem do painel deve estar permitida em `WS_ALLOWED_ORIGINS` no backend. Em HTTPS, o backend e o proxy também precisam suportar WebSocket seguro. Reiniciar os processos após mudar o ambiente.

Os scripts de desenvolvimento e verificação estão em `package.json`. Selecionar somente as verificações necessárias à alteração, seguindo o [AGENTS.md da raiz](../../AGENTS.md).
