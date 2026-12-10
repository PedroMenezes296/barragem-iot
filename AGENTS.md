# Instruções para agentes

Estas instruções se aplicam a todo o projeto. Considere também as instruções locais do diretório em que estiver trabalhando e as orientações atuais do usuário.

## Documentação e specs

- Manter as specs alinhadas ao comportamento implementado. Toda feat, fix, refatoração ou outra alteração de código que mude o contexto, as responsabilidades ou as funcionalidades documentadas deve atualizar as specs correspondentes na mesma tarefa.
- Atualizar a spec do backend quando a alteração afetar seu comportamento ou contexto; fazer o mesmo com a spec do frontend quando ele for afetado.
- Atualizar a spec macro quando houver mudanças no contexto geral, nas funcionalidades macro ou na relação entre as partes do sistema.
- Se uma alteração afetar mais de uma dessas áreas, atualizar todas as specs envolvidas.
- Evitar duplicar detalhes entre specs: a macro apresenta a visão geral e direciona para as specs específicas, que concentram os detalhes de cada área.
- Não inventar funcionalidades nem documentar como concluído algo que ainda está planejado.

### Organização da documentação

- [SPEC.md](SPEC.md): objetivo, contexto e funcionalidades macro; manter curta e com direcionamento às áreas específicas.
- [backend/SPEC.md](backend/SPEC.md): comportamento e informações técnicas essenciais do backend e de sua integração com o hardware.
- [frontend/barragemIot-v2/SPEC.md](frontend/barragemIot-v2/SPEC.md): comportamento e informações técnicas essenciais do painel.
- `docs/`: somente imagens PNG de referência. READMEs servem como pontos de entrada para as specs, sem duplicar a documentação.
- Não colocar tarefas, checklists de implementação, cronogramas ou backlogs nas specs. Elas descrevem contexto, comportamento, contratos e limites relevantes.
- O agente tem autonomia para analisar e sugerir funcionalidades quando necessário, sem depender de uma lista de tarefas nas specs. Sugestões não devem ser registradas como funcionalidades implementadas.

## Simplicidade e Clean Code

- Priorizar código simples, legível e fácil de manter, usando Clean Code como guia.
- Usar nomes claros e consistentes com o projeto.
- Manter funções, componentes e módulos com responsabilidades bem definidas.
- Evitar duplicação relevante, abstrações prematuras, camadas desnecessárias e soluções mais complexas do que o problema exige.
- Seguir os padrões existentes quando fizerem sentido e limitar as alterações ao escopo da tarefa.
- Usar comentários para explicar decisões e motivos quando necessário, sem repetir o que o código já expressa.

## Antes de implementar

- Ler o código relevante, as instruções aplicáveis e as specs existentes antes de editar.
- Simular mentalmente a solução antes de gerar código: considerar o fluxo de execução, as entradas, as saídas, os casos de erro relevantes e os impactos no backend, no frontend e na integração.
- Usar essa análise para escolher a solução mais simples que atende ao pedido e identificar as specs que precisarão de atualização.
- Essa simulação é uma preparação interna; não exige expor o raciocínio detalhado nem pedir aprovação para decisões rotineiras dentro do escopo solicitado.

## Testes e validações

- Por orientação atual do usuário, priorizar o mínimo de testes possível, restrito ao que for estritamente necessário para a alteração realizada.
- Não executar uma bateria de validações a cada etapa da implementação.
- Preferir testes existentes e direcionados ao comportamento afetado. Criar testes somente quando forem necessários para verificar a mudança ou prevenir uma regressão relevante.
- Não executar automaticamente a suíte completa, build, lint e checagem de tipos em toda tarefa. Selecionar apenas as verificações necessárias conforme a mudança.
- Evitar testes redundantes ou que apenas reproduzam a implementação.
- Para alterações apenas documentais, revisar o conteúdo sem executar testes da aplicação.
- Ao concluir, informar brevemente o que mudou, quais verificações foram feitas e eventuais limitações relevantes. Não afirmar que testes passaram sem tê-los executado.
