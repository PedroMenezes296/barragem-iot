# Previsão de chuva dos próximos sete dias

O backend consulta a Forecast API da Open-Meteo e expõe `GET /meteorologia/previsao`, documentado no Swagger. O gráfico usa precipitação total diária prevista (`precipitation_sum`) em milímetros. A janela inclui hoje e os próximos seis dias, calculados no fuso configurado. Não depende do RTC do Arduino.

## Localização

O reservatório está configurado para Bagé, Rio Grande do Sul, Brasil. As opções de `backend/.env.weather.example` devem estar presentes no arquivo `backend/.env`:

```dotenv
WEATHER_LATITUDE=-31.33
WEATHER_LONGITUDE=-54.11
WEATHER_LOCATION_NAME="Bagé, Rio Grande do Sul, Brasil"
WEATHER_TIMEZONE=America/Sao_Paulo
```

Reinicie o backend após mudar o arquivo de ambiente. O frontend deve usar `DATA_SOURCE=api` para consultar a previsão do provedor. Não é necessária uma chave de API para o uso acadêmico da API pública.

Sem coordenadas válidas, o endpoint responde HTTP 503 e o painel indica que a localização ainda não foi configurada. Outros recursos do sistema continuam funcionando.

## Atualização e falhas

A primeira consulta busca a previsão no provedor e grava os sete dias no MongoDB antes de retornar. Consultas seguintes reutilizam o registro por até 2 horas, inclusive após reiniciar o backend. Na mudança do dia local ou da configuração, uma nova janela é consultada. Requisições simultâneas para a mesma janela compartilham a consulta em andamento. Após uma falha, novas tentativas aguardam um minuto. Cada renovação cria um registro, preservando o histórico. Veja o [contrato de persistência](persistencia-painel.md).

Com a Visão Geral aberta e visível, o frontend reconsulta o backend a cada 2 horas e ao retornar à aba. Em caso de erro, tenta novamente a cada minuto. O backend renova os valores conforme o prazo acima. O painel mostra a localidade, a fonte e o horário local da consulta ao provedor, sem exibir o identificador do fuso. Esse horário não é o horário de geração do modelo meteorológico.

Falhas de rede, timeout ou resposta inválida mostram indisponibilidade, sem substituir a previsão por valores fictícios ou por zeros. Valores diários ausentes continuam nulos. Datas são dias locais, sem deslocamento indevido por conversão de fuso no gráfico. A previsão carrega em uma área própria com `Suspense`, sem aguardar a consulta meteorológica para mostrar os sensores.

O modo explícito `DATA_SOURCE=mock` mantém a demonstração identificada, com datas móveis. Os alertas meteorológicos da lista de eventos continuam demonstrativos; esta integração não cria regras de inundação por chuva nem modifica os alarmes do hardware.

## Verificação

- Backend: `npm test` e `npm run build`, incluindo janela de sete dias, cache, concorrência, virada do dia no fuso, configurações inválidas, nulos, erros e recuperação.
- Frontend: `npm run test:data`, `npm run typecheck`, `npm run lint`, `npm run build` e `npm run test:pages`, com API substituída por um servidor de teste local.

Fonte e atribuição: [Open-Meteo](https://open-meteo.com/) e [documentação da Forecast API](https://open-meteo.com/en/docs).
