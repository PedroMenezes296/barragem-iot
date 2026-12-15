# BarragemIot — visão do projeto

O BarragemIot é um protótipo acadêmico do Projeto Integrador V de Engenharia de Computação da UNIPAMPA. Seu objetivo é acompanhar o nível da água em uma maquete de reservatório, registrar o histórico e sinalizar situações de nível baixo ou elevado, com apoio de um painel web e de informações meteorológicas.

## Contexto e funcionamento

O Arduino Mega 2560 coleta a distância até a água com o HC-SR04 e dispõe de sensor resistivo complementar, DHT para umidade e RTC para horário. A comunicação com o backend usa Ethernet Shield W5100 e HTTP. O backend NestJS valida e persiste os dados em MongoDB por meio do Prisma; o frontend Next.js apresenta medições, histórico, previsão de chuva e alarmes configuráveis.

Sem horário válido do RTC, a placa continua enviando as medições e o backend usa seu horário de recebimento como referência temporal.

O painel também solicita previsões de nível a um modelo executado na FPGA, com entradas manuais ou cotas selecionadas do histórico. O backend faz a ponte com a JTAG UART no computador conectado à placa. Essa previsão não altera os alarmes da maquete; o comportamento de cada entrada e seus limites estão nas specs específicas.

Arduino e backend calculam o nível independentemente com referências compartilhadas. O alarme físico é decidido localmente pela placa, permitindo operação com a última configuração válida mesmo sem rede. O painel recebe notificações de atualização pelo backend e oferece seus próprios avisos visuais e sonoros.

O resistivo complementa o ultrassônico numa faixa superior de 4 cm, com posição e calibração elétrica configuradas pelo painel. O backend converte sua leitura bruta em altura desde o fundo para comparação entre sensores; a altura de barragem cheia é comum aos dois. Os alarmes continuam baseados no ultrassônico. Detalhes de calibração e limites estão nas specs específicas.

## Limites do protótipo

As medições dependem da montagem e da calibração dos sensores. O percentual indica altura relativa da água, sem equivalência automática com volume armazenado. Os alarmes da maquete e a previsão de chuva não constituem uma avaliação de segurança de barragens reais.

A aplicação possui integração com dados da API e um modo explícito de demonstração. A lista de eventos meteorológicos e a inscrição por e-mail permanecem demonstrativas. A pesquisa com ANA/HidroWeb não possui integração automática com o fluxo atual. Os arquivos do modelo treinado e a configuração de hardware Nios II são externos ao repositório; a execução da inferência depende deles e da placa programada.

## Documentação específica

- [Backend](backend/SPEC.md): recepção das leituras, cálculos, persistência, alarmes, meteorologia e integração com o hardware.
- [Frontend](frontend/barragemIot-v2/SPEC.md): páginas, apresentação dos dados, integração com a API e experiência de monitoramento.
- [Instruções para agentes](AGENTS.md): manutenção do código e destas specs.

Os PNGs em `docs/` são referências conceituais preservadas. Eles incluem propostas antigas, como ESP12F, e não definem a arquitetura implementada.
