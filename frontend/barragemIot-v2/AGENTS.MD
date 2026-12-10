# Instruções do frontend

Seguir também o [AGENTS.md da raiz](../../AGENTS.md). O contexto atual do painel está na [SPEC.md](SPEC.md); este arquivo contém apenas orientações de manutenção.

- Manter componentes React em `src/components`, organizados por página ou uso compartilhado. `src/app` concentra rotas, composição e responsabilidades do Next.js.
- Não criar diretório `features` nem subpastas `components` dentro dos grupos de página.
- Usar TypeScript com tipos claros, alias `@/` e Material UI com o tema compartilhado; evitar bibliotecas de interface redundantes.
- Separar apresentação, serviços, hooks, adaptadores e mocks. Não colocar dados simulados nos componentes.
- Consumir os contratos gerados pelo Orval; não editar `src/generated/api` manualmente nem duplicar DTOs.
- Preservar a distinção entre dados da API e demonstrações. Não transformar nulos em zero, distância em nível ou falha de API em fallback silencioso para mocks.
- Atualizar a spec quando o comportamento ou contexto do painel mudar. Manter as specs sem tarefas, backlog ou roteiros de implementação.
- Selecionar somente os testes estritamente necessários, conforme a orientação atual registrada no AGENTS.md da raiz.
