# BarragemIot

Dashboard responsivo com Next.js App Router, React, TypeScript, Material UI e MUI X Charts. Leituras, percentual calibrado e alarmes de nível vêm da API por padrão; previsão e lista de eventos continuam demonstrativas.

## Executar localmente

```bash
npm ci
cp .env.example .env.local
npm run dev -- --port 3001
```

Use Node.js 24 (ambiente validado). No PowerShell, copie o exemplo com `Copy-Item .env.example .env.local`. Abra [http://localhost:3001](http://localhost:3001); o backend ocupa a porta 3000. Para produção, use `npm run build` e `npm start -- --port 3001`.

`API_BASE_URL` configura o backend e `OPENAPI_URL` configura seu documento JSON. São variáveis de servidor, sem prefixo `NEXT_PUBLIC_`. `DATA_SOURCE=api` é o padrão; `DATA_SOURCE=mock` restaura a demonstração original. Reinicie o processo após alterar o ambiente. As chamadas acontecem no servidor Next.js, sem cache e com timeout, sem exigir alteração de CORS no backend.

## Páginas

- `/` — visão geral com níveis, umidade e percentual calibrado da API e chuva simulada.
- `/historico` — leituras da API com filtro de período e paginação locais.
- `/alertas` — configuração e monitoramento dos alarmes reais, eventos simulados e formulário de inscrição demonstrativo.
- `/testes` — página isolada para disparar seca, atenção e inundação, experimentar a sirene e o OK, simular perda de dados e voltar ao normal. Usa os mesmos componentes do painel com dados locais, sem alterar a API ou o Arduino.

Os dados reais passam pelo cliente gerado em `src/generated/api`, pelo serviço de leituras e pelo adaptador de apresentação em `src/services`. Os mocks ficam em `src/mocks`, acessados pelo serviço demonstrativo. Falhas da API geram estado de erro, sem troca automática por mocks. Não há envio ou persistência de e-mails.

O percentual representa a altura da água em relação à altura de 100% informada no formulário, sem conversão para volume. Os limites padrão são seca até 20%, atenção de 80% até abaixo de 95% e inundação a partir de 95%. Configurações antigas em centímetros podem ser convertidas após informar a altura de 100%. No modo demonstração, o indicador permanece fictício e identificado. Os alertas da maquete não representam avaliação de segurança de uma barragem real.

## Atualização automática

A página Alertas também permite configurar os níveis de seca, atenção e inundação. Consulte [uso, persistência e atualização do Arduino](../../docs/alarmes-configuraveis.md). O controle físico exige gravar o firmware atualizado; configurar o painel não atualiza a placa automaticamente.

Alarmes de seca, atenção e inundação abrem uma janela global de confirmação. **OK, entendi** fecha a janela e silencia a ocorrência; a faixa fixa e o fundo colorido permanecem até normalização ou desativação. Leituras repetidas e navegação preservam a confirmação; mudança de tipo e novas ocorrências exigem outro OK. Se os dados expirarem ou a API falhar, o último alerta permanece identificado como desatualizado, sem sirene. Clique em **Ativar som neste navegador** para liberar a sirene alternada; após recarregar, é necessário habilitar o áudio e confirmar novamente um alerta ativo. Esses controles não alteram o alarme físico nem são acionados pelos eventos demonstrativos.

Em modo API, o navegador mantém uma conexão Socket.IO com o backend. Após uma leitura ser salva, o aviso atualiza os dados pelo Orval sem F5. A reconexão também reconsulta as leituras. Configure `WEBSOCKET_PUBLIC_URL` com a origem pública do backend, sem segredos. No backend, `WS_ALLOWED_ORIGINS` permite as origens do frontend.

O indicador representa a conexão do navegador com o backend; ele não confirma o estado do hardware. Consulte a [documentação do WebSocket](../../docs/websocket.md) para configuração e testes.

## Swagger e Orval

```bash
npm run api:refresh   # baixa o JSON real, valida e gera
npm run api:generate  # valida a cópia local e gera, inclusive offline
```

A configuração está em `orval.config.ts`; a especificação fica em `openapi/backend.json`; os clientes e tipos ficam em `src/generated/api`. Não edite os arquivos gerados. Ao mudar a documentação do backend, execute `api:refresh` e revise a diferença do contrato e dos clientes.

## Verificações

```bash
npm run typecheck
npm run lint
npm run build
npm run test:data
npm run test:alarms   # limites, ocorrências, confirmação, expiração e sirene
npm run test:api      # requer backend acessível; somente GET
npm run test:pages    # requer build; inicia processos temporários de produção
```

`test:pages` verifica as três rotas em demonstração e os estados de lista vazia/HTTP 500 em Visão Geral e Histórico. Não substitui a revisão interativa no navegador.

Consulte o [relatório da refatoração](docs/refatoracao-orval.md) para estruturas anterior/final, diagnóstico, validações e pendências.
