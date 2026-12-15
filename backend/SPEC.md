# Backend — BarragemIot

O backend recebe a telemetria da maquete, calcula indicadores e disponibiliza os dados ao painel. Usa NestJS e TypeScript, com Prisma 6 e MongoDB. Os módulos principais são `leituras`, `alertas`, `meteorologia`, `previsoes` e `prisma`. Contexto geral: [spec do projeto](../SPEC.md).

## API e contrato de leituras

| Operação | Comportamento |
| --- | --- |
| `POST /leituras` | Valida, calcula e persiste uma leitura; retorna HTTP 201 com `{ mensagem, leitura }`. |
| `GET /leituras` | Retorna todas as leituras, por `recebidoEm` decrescente, sem filtros ou paginação remotos. |
| `GET /alertas/configuracao` | Retorna a configuração compartilhada com painel e Arduino. |
| `PUT /alertas/configuracao` | Salva dispositivo, ativação, calibração e limites percentuais. |
| `GET /alertas/estado` | Avalia a última leitura recebida; aceita `idDispositivo` opcional. |
| `GET /meteorologia/previsao` | Retorna sete dias de precipitação prevista e informações da consulta. |
| `POST /previsoes/fpga` | Executa inferência pela JTAG UART; retorna HTTP 201 com `{ previsaoCm }`. |

O contrato HTTP detalhado está nos DTOs e no Swagger em `/api/docs`, com JSON em `/api/docs-json`. A validação global rejeita campos desconhecidos.

O JSON V1 do dispositivo contém:

| Campo | Regra |
| --- | --- |
| `versao` | Inteiro igual a 1. |
| `idDispositivo`, `idLeitura` | Textos não vazios; identificam equipamento e medição. |
| `timestampRtc` | Horário do RTC em ISO 8601 com fuso explícito; opcional/anulável. Na ausência, o backend salva seu horário de recebimento em UTC nesse campo. Um horário informado inválido continua sendo rejeitado. |
| `distanciaCm` | Distância até a água, numérica e não negativa; opcional/anulável. |
| `resistivoRaw` | Leitura bruta de A0, inteira entre 0 e 1023, sem unidade de comprimento; opcional/anulável e independente de calibração. |
| `nivelResistivoCm` | Entrada legada opcional/anulável, numérica e não negativa; validada mas ignorada. O backend calcula o valor salvo a partir de `resistivoRaw`. |
| `umidadePct` | Umidade entre 0 e 100%; opcional/anulável. |
| `nivelUltrassonicoCm` | Entrada legada opcional/anulável, validada mas ignorada; o backend calcula o valor salvo. |

Falhas de sensor devem resultar em omissão do valor, nunca em zero inventado. O DTO atual aceita uma requisição sem medições: não implementa a exigência conjunta de ao menos uma medição dos documentos antigos. Temperatura não integra a V1.

O schema declara unicidade por `(idDispositivo, idLeitura)`. Reenvios da mesma medição preservam seus identificadores e valores, mas o serviço atual faz inserção direta: não há confirmação idempotente HTTP 200. Violações de unicidade e outros erros de persistência de leituras seguem o tratamento padrão HTTP 500; entrada inválida retorna 400.

## Nível, percentual e alarmes

O backend calcula `nivelUltrassonicoCm = distanciaFundoCm - distanciaCm` com duas casas decimais. A distância deve estar entre 2 e 400 cm, até a referência e pertencer ao dispositivo configurado. Sem essas condições, o nível é `null`. O cálculo independe da ativação dos alarmes.

`percentualNivelPct = nivelUltrassonicoCm / alturaCheioCm × 100`. O percentual é arredondado a duas casas antes da classificação, com aritmética equivalente à do firmware. Zero é válido e valores acima de 100% são preservados. O indicador representa altura relativa, sem cálculo de volume.

A configuração percentual V2 exige `2 < distanciaFundoCm <= 400`, `0 < alturaCheioCm <= distanciaFundoCm - 2` e `0 <= secaPct < atencaoPct < inundacaoPct <= 100`. Os padrões de instalações novas são 20/80/95%, desativados e sem calibração presumida.

| Faixa padrão | Estado |
| --- | --- |
| Até 20%, inclusive | `seca` |
| Acima de 20% e abaixo de 80% | `normal` |
| De 80% até abaixo de 95% | `atencao` |
| A partir de 95% | `inundacao` |

A classificação ocorre por intervalo em cada leitura válida, sem histerese nem permanência mínima. Configurações V1 existentes continuam usando centímetros até conversão explícita, com preservação dos valores originais.

O estado atual usa a última leitura **recebida** do dispositivo e expira após 30 segundos, independentemente do RTC. Também distingue `desativado`, `sem_dados` e `desatualizado`. Uma consulta por outro dispositivo retorna estado desativado e valores nulos. Alarmes desativados permitem consultar nível e percentual válidos. Alterar calibração ou dispositivo exige uma nova leitura para avaliação; não recalcula o histórico.

### Resistivo: faixa superior e referência ao fundo

`GET/PUT /alertas/configuracao` também disponibiliza `resistivoTopoFundoCm` (altura do topo das trilhas sensíveis ao fundo, pelo menos 4 cm), `resistivoRawSeco` e `resistivoRawCoberto` (inteiros distintos entre 0 e 1023). A faixa sensível deste modelo é fixa em 4 cm, instalada verticalmente. Os três campos devem ser informados juntos; todos `null` removem a calibração. Omissão preserva a calibração do mesmo dispositivo; ao trocar de dispositivo sem informar nova calibração, ela é removida. Configurações antigas retornam esses campos nulos. Não se presume calibração pelos valores sugeridos no painel.

Em novas leituras do dispositivo configurado, `fracao = (resistivoRaw - resistivoRawSeco) / (resistivoRawCoberto - resistivoRawSeco)`. Para `0 < fracao < 1`, `nivelResistivoCm = resistivoTopoFundoCm - 4 + fracao × 4`, arredondado a duas casas. A conversão funciona com ADC crescente ou decrescente. `percentualResistivoPct` usa a mesma `alturaCheioCm` da barragem; não representa a porcentagem de trilhas molhadas. O cálculo independe da ativação dos alarmes e não participa de sua classificação.

`estadoResistivo` distingue `sem_calibracao` (sem referências válidas ou outro dispositivo), `sem_dados` (ADC ausente/inválido), `seco` (`fracao <= 0`), `faixa_coberta` (`fracao >= 1`) e `na_faixa`. Nos estados diferentes de `na_faixa`, nível e percentual resistivos são nulos: seco não significa barragem vazia; faixa coberta não permite distinguir o limite superior de água acima dele. Sem altura de cheio, o percentual é nulo mesmo com nível resistivo válido.

A calibração faz parte do snapshot de cada nova leitura. Alterações só afetam novas medições; registros antigos preservam valores e semântica originais, com os novos campos de estado/percentual nulos. A conversão linear é uma aproximação da prova de conceito e depende de validação física num ponto intermediário, com a mesma água e montagem.

## Persistência e atualização

| Coleção | Conteúdo |
| --- | --- |
| `leituras` | Telemetria, recebimento, nível e percentual calculados, estado histórico e cópia da configuração usada. |
| `configuracoes_alarmes` | Configuração compartilhada, início de validade da calibração e conteúdo original importado. |
| `estados_alarmes` | Última avaliação consultada por dispositivo. |
| `previsoes_meteorologicas` | Histórico das consultas meteorológicas validadas. |

Leituras antigas sem os campos calculados continuam com esses valores nulos, sem preenchimento retroativo. Gravações de leituras e alterações de configuração são serializadas para uma instância do backend. A configuração ativa é única e associa-se a um dispositivo.

Se não existir configuração no banco, o backend importa e valida `ALARM_CONFIG_FILE` (padrão `.data/alertas.json`), preservando o original. Sem arquivo, grava os padrões desativados; arquivo inválido impede a importação. Após importar, o MongoDB passa a ser a fonte da configuração. A conversão V1 preserva também a cópia `.v1.json`.

Socket.IO usa a mesma porta HTTP, path `/socket.io`, namespace `/` e transporte WebSocket. `leitura:criada` envia `{ id }` somente após persistir; `alertas:configuracao` avisa sobre configuração salva. São avisos para reconsulta HTTP, sem log durável ou garantia de entrega. Falha no aviso não desfaz uma leitura salva. Escritas diretas no banco não emitem eventos.

`WS_ALLOWED_ORIGINS` controla origens de navegador no handshake; o padrão permite `localhost:3001` e `127.0.0.1:3001` via HTTP. Clientes sem `Origin` são aceitos. Não há autenticação implementada nem coordenação entre múltiplas instâncias.

## Meteorologia

A integração Open-Meteo consulta `precipitation_sum` em milímetros para hoje e os seis dias seguintes, no fuso configurado. Não depende do RTC nem altera os alarmes de nível.

Uma previsão validada é persistida antes da resposta e reutilizada por até duas horas, inclusive após reinício. A chave considera coordenadas, localidade, fuso e dia local. Mudança de dia ou localização exige nova consulta. Consultas simultâneas da mesma janela são agrupadas; após falha, há intervalo de um minuto para nova tentativa. Cada renovação preserva o histórico. Valores ausentes permanecem nulos; falhas de configuração, provedor ou banco retornam indisponibilidade HTTP 503, sem previsão fictícia.

## Previsão pela FPGA

`POST /previsoes/fpga` recebe `{ entradas: number[] }` com exatamente 14 números finitos. A ordem segue o modelo treinado: cotas diárias em cm, da mais antiga à mais recente, seguidas pelas chuvas diárias em mm. Cada entrada deve estar entre -21474836,48 e 21474836,47 para caber, após multiplicação por 100 e arredondamento, no inteiro de 32 bits com sinal do Nios II. Entradas inválidas retornam 400.

O fluxo do histórico do painel envia provisoriamente 14 cotas em cm (`nivelUltrassonicoCm`), da mais antiga à mais recente, tratando cada medição como um dia. O contrato numérico permanece o mesmo; o backend não consulta o histórico nem transforma essas cotas em pares de cota e chuva. A compatibilidade desse vetor composto somente de cotas com o modelo externo ainda não foi verificada. A resposta contém um único `previsaoCm`, sem série de previsões para os 14 dias seguintes.

O serviço abre `nios2-terminal` sob demanda e mantém o processo entre consultas. Envia uma linha curta `0` e espera `E ENTRADAS` como confirmação de prontidão, usando o protocolo existente e permitindo reconexão mesmo que o `PRONTO` de inicialização tenha sido perdido. Cada inferência envia uma linha com os 14 inteiros; `R <inteiro>` retorna a previsão em centésimos de cm, dividida por 100 na API. Durante a inferência, `E <motivo>` indica rejeição. Pedidos são serializados em uma fila em memória por instância; não executar múltiplos clientes sobre a mesma JTAG UART. Desconexão, erro de envio ou rejeição retornam 503. Ausência de prontidão ou resposta retorna 504 e encerra a conexão para permitir nova tentativa.

`NIOS2_TERMINAL_COMMAND` define o executável (padrão `nios2-terminal`); pode receber um caminho completo, sem argumentos de shell. `NIOS2_TERMINAL_EXTRA_PATH` acrescenta diretórios ao PATH apenas do processo filho, preservando o ambiente do backend. Usa `;` como separador no Windows e `:` no Linux. No Altera 13.1 para Windows, o executável fica em `nios2eds/bin/nios2-terminal.exe` e depende das DLLs em `quartus/bin` e `quartus/bin/cygwin/bin`, sob a mesma instalação. O `.env.example` contém exemplos; reiniciar o backend após alterar o `.env`.

Falha ao localizar o executável, ausência das DLLs e JTAG UART ocupada retornam 503 com mensagens específicas. O serviço preserva até os últimos 4096 caracteres de stderr por conexão e registra o diagnóstico no log em caso de falha do processo. O aviso `find_fast_cwd` do Cygwin pode aparecer mesmo quando o terminal abre e não é, isoladamente, indicação de falha. Para liberar a JTAG no Eclipse, usar o botão Terminate na aba Nios II Console; isso desconecta o terminal e mantém o programa executando no processador. Outras sessões de terminal também precisam ser encerradas antes do uso pela API.

`FPGA_TIMEOUT_MS` define o limite de cada etapa de prontidão e resposta (padrão 10000 ms, sem incluir espera na fila). O timeout HTTP do painel é 30 segundos; fila longa ou aumento do limite pode fazer o painel desistir antes da API. A previsão não é persistida nem aciona os alarmes. Não há agregação diária das cotas nem fonte integrada de chuva medida para preencher as entradas do modelo.

O backend deve executar no computador conectado ao USB-Blaster. No projeto Nios II, usar `fpga/main_serial.c` junto dos arquivos externos `rede_nn.h` e `inferencia.h` do modelo, com `N_IN` igual a 14. Compilar o `.elf`, programar o `.sof` e carregar o `.elf` na placa; repetir após desligá-la. Fechar outros clientes JTAG e disponibilizar o executável no PATH do processo do backend ou informar seu caminho completo. O repositório não contém os cabeçalhos do modelo nem o projeto Quartus/BSP e não permite gerar esses artefatos sozinho. Os pesos finais, o horizonte de previsão e o tempo de inferência dependem do modelo externo; a integração não comprova precisão nem validação física do servidor JTAG.

## Integração com o hardware

O firmware em `hardware/arduino_pi5_ethernet/` usa Mega 2560, W5100, HC-SR04, DHT e RTC DS3231. Envia JSON por HTTP a cada cinco segundos na maquete, sem acesso direto ao banco. Envia a leitura real de A0 em `resistivoRaw` mesmo sem calibração, preservando zero quando efetivamente lido. O caminho legado de conversão local resistiva continua indefinido no fonte, e seu eventual `nivelResistivoCm` enviado é ignorado pelo backend. A calibração do painel é aplicada pelo backend ao ADC recebido, sem recompilar o firmware. Registros anteriores sem o campo bruto retornam `null`. O ADC não confirma por si só a presença ou a conexão correta do sensor.

A placa consulta a configuração ao iniciar a comunicação e a cada dez segundos. Calcula nível, percentual e alarme físico localmente; envia a distância para cálculo independente no backend. `/alertas/estado` não comanda o buzzer ou relé. A última configuração válida fica em duas cópias versionadas com CRC na EEPROM e é recuperada sem rede.

RTC ausente ou data inválida não bloqueia o envio: o firmware omite `timestampRtc`, identifica a leitura com `SEMRTC` mais os contadores de boot/sequência e registra o fallback na serial. O backend preenche o campo com o mesmo instante de `recebidoEm`, em UTC. Esse horário representa a chegada ao servidor, não a coleta original; em reenvios, pode ser posterior à medição. Com RTC válido, o horário da placa continua sendo enviado normalmente.

Falha de comunicação preserva a configuração e a avaliação local das novas amostras. Uma medição inválida ou sem atualização válida há mais de um segundo preserva um alarme de nível já ativo. Sem alarme ativo, falta de configuração ou medição gera sinal intermitente de falha apenas no buzzer. Desativação explícita silencia o buzzer e desliga o relé. Existem trechos síncronos; não há prazo de tempo real garantido.

Salvar no painel não instala firmware nem confirma atuação física. Durante desconexão, placa e backend podem usar configurações diferentes. O funcionamento físico depende da versão gravada, rede e calibração da montagem; compilar ou simular o fonte não comprova esses aspectos.

## Ambiente e execução

Em `backend/`, usar `npm ci` e `npm run start:dev`. Configurar `DATABASE_URL` no `.env`; o backend depende de MongoDB acessível. `HOST` e `PORT` têm padrões `127.0.0.1` e `3000`. Para o Arduino acessar, a escuta deve aceitar a interface da rede e o firmware deve apontar para o IP real do servidor.

As variáveis `WEATHER_LATITUDE`, `WEATHER_LONGITUDE`, `WEATHER_LOCATION_NAME` e `WEATHER_TIMEZONE` configuram a previsão. O exemplo `.env.weather.example` usa Bagé/RS e `America/Sao_Paulo`; `.env.websocket.example` documenta as origens permitidas. Preservar credenciais no servidor e reiniciar após mudar o ambiente.

`.env.example` contém os parâmetros de escuta HTTP, `CORS_ORIGIN` e comunicação com a FPGA. `CORS_ORIGIN` permite a origem HTTP configurada (padrão `http://localhost:3001`); as chamadas HTTP do painel v2 usam o servidor Next.js e `API_BASE_URL`, sem depender de CORS do navegador.

O schema MongoDB usa `prisma generate` e `prisma db push`, sem migrations SQL ou reset de dados. `npm run api:export` exporta os DTOs para o snapshot OpenAPI do frontend sem iniciar o servidor ou conectar ao banco. Os scripts de verificação disponíveis estão em `package.json`; selecionar somente os necessários à alteração conforme o [AGENTS.md](../AGENTS.md).
