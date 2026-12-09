# Integração com a FPGA

O dashboard chama `POST /previsoes/fpga` na API NestJS. A API mantém um processo `nios2-terminal` aberto, espera a linha `PRONTO`, envia os valores serializados e devolve `{ "previsaoCm": número }` após receber `R <previsão×100>`. Os pedidos são enfileirados para que apenas um comando use a JTAG UART por vez. O limite de espera padrão é 10 segundos.

## Contrato

```json
{ "entradas": [/* exatamente 14 números */] }
```

A ordem é a do `main_serial.c`: cotas diárias da mais antiga para a mais recente, seguidas pelas chuvas diárias. A API multiplica cada valor por 100 e arredonda para inteiro antes de enviar. A previsão recebida em centésimos é dividida por 100.

Este repositório ainda não armazena chuvas diárias nem uma série de treino de cotas diárias. Por isso, o cartão no dashboard solicita os 14 valores; ele não tenta derivá-los das leituras de sensores de 15 minutos. Quando a fonte diária de cotas e chuvas estiver disponível, essa entrada manual poderá ser substituída por uma consulta do backend.

## Preparar e executar

1. No projeto Nios II, coloque `fpga/main_serial.c` no lugar do `main.c` e mantenha `rede_nn.h` e `inferencia.h` junto dele. Compile e gere o `nn_app.elf`.
2. Programe o `.sof` e baixe o `.elf` para a placa. Feche qualquer cliente ativo da JTAG UART; somente um cliente pode usá-la por vez.
3. No Nios II Command Shell, confirme que `nios2-terminal` está disponível no PATH. Se não estiver, defina `NIOS2_TERMINAL_COMMAND` no ambiente do processo do backend com o caminho completo do executável.
4. Configure o `.env` do backend a partir de `backend/.env.example` e inicie o NestJS no PC conectado à placa. A conexão JTAG é aberta sob demanda quando chega a primeira previsão.
5. Configure `frontend/Barragem-IoT/.env.local` a partir do exemplo e inicie o Next.js. Na visão geral, informe os 14 valores diários e clique em **Solicitar previsão à FPGA**.

O backend deve rodar no computador conectado ao USB-Blaster. Ao desligar a placa, reprograme o `.sof` e baixe o `.elf` novamente.
