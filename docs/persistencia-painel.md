# Contrato de persistência do painel

O MongoDB, acessado pelo Prisma 6.19, guarda todos os dados reais usados pelo frontend. Os adaptadores apenas renomeiam campos e serializam datas; não recalculam os valores dos sensores. Demonstrações, formatação e contagens derivadas não são registros independentes.

| Coleção | Conteúdo |
| --- | --- |
| `leituras` | Identificadores, versão, RTC, recebimento, distância, níveis, umidade, percentual, estado histórico e configuração usada no cálculo |
| `configuracoes_alarmes` | Configuração atual com ID `reservatorio`, referências, limites, ativação, versão, data e início de validade da calibração |
| `estados_alarmes` | Última avaliação por dispositivo, com os mesmos campos de `GET /alertas/estado` e horário da avaliação |
| `previsoes_meteorologicas` | Histórico das consultas validadas à Open-Meteo, coordenadas, fonte, localidade, fuso, consulta, validade e sete dias de precipitação |

## Leituras e estado atual

O backend calcula `nivelUltrassonicoCm`, `percentualNivelPct` e `estadoNaLeitura` antes de inserir a leitura. `configuracaoCalculo` contém uma cópia dos parâmetros usados. A resposta de criação retorna o documento salvo; a notificação WebSocket só ocorre após sucesso da gravação. O payload V1 do Arduino permanece igual, incluindo a compatibilidade com o nível legado ignorado.

Os campos novos são opcionais no Prisma. Leituras antigas são retornadas com `null` nesses campos, sem backfill nem alteração das medições originais. Zero continua válido e percentuais acima de 100% são preservados.

O estado histórico não muda. O estado atual continua considerando a configuração vigente, troca de calibração, dispositivo e validade de 30 segundos. A avaliação é salva antes de ser retornada, com atualização do registro apenas quando seus valores mudam. Consultas para outros dispositivos possuem registros separados e não sobrescrevem o dispositivo configurado.

## Importação da configuração

Na inicialização, uma configuração existente no MongoDB tem prioridade. Se não existir, o backend valida e importa o arquivo definido por `ALARM_CONFIG_FILE`, cujo padrão é `.data/alertas.json`. O arquivo original é preservado e seu conteúdo também fica em `originalJson` no banco. A conversão explícita de V1 mantém a cópia `.v1.json` já prevista no contrato.

Sem arquivo nem configuração no banco, são persistidos os padrões desativados, com limites 20/80/95% e referências nulas. Arquivos inválidos impedem a importação. Depois da importação, salvar pelo painel modifica apenas o MongoDB; editar o JSON antigo não altera a configuração ativa. A implementação mantém a fila de operações para uma instância do backend.

## Previsão meteorológica

A previsão persistida é reutilizada por até duas horas, inclusive após reiniciar o backend. A chave inclui coordenadas, localidade, fuso e dia local. A mudança do dia ou localização exige uma nova consulta. Cada renovação validada cria um documento com seus sete dias; não há exclusão automática do histórico.

O banco deve confirmar a gravação antes de a API retornar a nova previsão. Falhas de banco, rede ou provedor resultam em indisponibilidade, sem dados fictícios ou substituição por zeros. O frontend mantém a atualização de duas horas e não exibe o identificador do fuso no rodapé.

## Aplicação e verificação

Em `backend`, execute `npx prisma validate`, `npx prisma generate` e `npx prisma db push`. Não use reset nem aceite perda de dados. O conector MongoDB utiliza `db push`, sem migrations SQL. Depois, reinicie o backend para importar a configuração existente.

`npm run api:export` compila e exporta o Swagger real sem iniciar o servidor ou acessar o banco. Em `frontend/barragemIot-v2`, `npm run api:generate` valida esse documento e regenera os clientes Orval.

`npm run test:persistence`, no backend, verifica HTTP → MongoDB → adaptadores do frontend usando um banco temporário exclusivo na conexão de `DATABASE_URL`. O teste valida o nome do destino antes da criação e da limpeza, e não altera as leituras nem as configurações do banco do projeto. Os valores meteorológicos desse teste são controlados. Os testes unitários e as integrações de alarmes/WebSocket também cobrem indisponibilidade, reinício, nulos, zero, calibração e notificações após gravação.
