# FPGA (Nios II) no BarragemIoT — guia para integrar backend e front

Este documento descreve como a FPGA do projeto funciona e como falar com ela. Use-o como fonte única de fatos. **Não invente** campos, protocolos, portas ou comportamentos que não estejam aqui; quando algo estiver marcado como "a confirmar", pergunte ao usuário.

## 1. Tarefa

Implementar o caminho completo da previsão:

```
React (botão) → POST /previsoes/fpga → API NestJS → nios2-terminal → JTAG UART → Nios II (rede neural) → resposta → NestJS → JSON → React
```

O front **nunca** fala com a FPGA nem com o MongoDB. A API monta o vetor de entradas, conversa com a placa e devolve o resultado.

Contexto do projeto (BarragemIoT / dashboard HidroLab): Arduino Mega 2560 com Ethernet Shield W5100 envia leituras em JSON por HTTP para uma API NestJS, que grava no MongoDB via Prisma. O dashboard é React e consulta só a API. A FPGA é um coprocessador de previsão ligado por USB ao computador que roda a API. O Arduino e a FPGA **não** se comunicam, e a FPGA não aciona atuadores.

## 2. O que é a FPGA e o que ela faz

- **Placa:** Cyclone III FPGA Starter Board, chip EP3C25F324C6, clock de 50 MHz (pino B9). Botão de reset: KEY0 (pino F1, ativo em 0).
- **Sistema dentro da FPGA** (montado no Quartus/Qsys): processador soft-core **Nios II/e** (sem unidade de ponto flutuante, sem cache), memória on-chip de **48 KB**, JTAG UART, System ID e timer.
- **Software no Nios II (C):** uma rede neural MLP (camadas Dense com ReLU, saída linear), treinada no PC com Keras. Os pesos e os parâmetros do MinMaxScaler foram exportados como arrays em C (`rede_nn.h`). A função `prever()` (`inferencia.h`) normaliza a entrada, executa as camadas em `float` e desfaz a normalização da saída.
- **Não há rede neural em Verilog/RTL.** A rede é software em C rodando no processador.
- **Canal com o computador:** somente a **JTAG UART**, pelo cabo USB-Blaster. Não há Ethernet, serial RS-232 nem outro canal em uso.
- **Arquivos do firmware:** `rede_nn.h` (pesos e N_IN), `inferencia.h` (função `prever`), `main_serial.c` (servidor de texto pela JTAG UART).

### Estado atual

| Item | Estado |
|---|---|
| Hardware (Quartus/Qsys), programação e execução no Nios II | validado em bancada |
| Inferência da rede em C no Nios II | validada em bancada, **com pesos de teste** (aleatórios); coincide com a referência em Python (diferença de arredondamento, ordem de 1e-3) |
| Modo servidor (`main_serial.c`) | validado em simulação no PC; **confirmar na placa** com o teste manual da seção 5 |
| Pesos finais treinados com dados reais | pendentes (trocar `rede_nn.h` e recompilar o `.elf`) |
| Tempo de inferência | não medido |

## 3. Protocolo pela JTAG UART

Texto ASCII, **uma linha por mensagem**, terminada em `\n`.

1. Ao iniciar, a FPGA envia `PRONTO`.
2. O computador envia **uma linha com N inteiros separados por espaço**. Cada valor é o valor real **multiplicado por 100** e arredondado (`Math.round(v * 100)`). Aceita sinal negativo.
3. A FPGA responde uma linha:
   - `R <n>`: previsão multiplicada por 100 (inteiro, pode ser negativo). Previsão real = `n / 100`.
   - `E ENTRADAS`: vieram menos de N inteiros (ou algo que não é número).

Observações:

- Os valores são inteiros porque o firmware não usa `printf`, `scanf` nem `atof` (economia de memória).
- A linha de entrada pode ter até 199 caracteres. Para N=14 com valores de até 6 dígitos cabe com folga; se N crescer muito, a constante `MAX_LINHA` do firmware precisa aumentar.
- Se vierem mais de N inteiros, os extras são ignorados.
- Uma linha curta (por exemplo `0`) retorna `E ENTRADAS`. Isso serve como **ping** para saber se a FPGA está viva.
- O firmware atende **uma requisição por vez**, em ordem.

## 4. Parâmetros da rede (a confirmar com o usuário)

O firmware tem `N_IN` fixo (definido em `rede_nn.h`). A API precisa montar exatamente `N_IN` valores, na ordem e unidade do treino.

| Parâmetro | Valor |
|---|---|
| N_IN | **a confirmar** (configuração de teste: 14 = janela de 7 dias, cota + chuva) |
| Janela (dias) e se usa chuva | **a confirmar** |
| Ordem das entradas | **cotas da mais antiga para a mais recente, depois as chuvas da mais antiga para a mais recente** (igual ao notebook) |
| Granularidade | **diária** |
| Unidades | cota em centímetros, chuva em milímetros (as mesmas do treino) |
| O que a previsão representa (horizonte) | **a confirmar** (definido pela configuração escolhida no notebook) |

Pontos em aberto que **não devem ser chutados**:

- De qual campo do MongoDB sai cada "cota" diária e de onde sai cada "chuva" diária, e como agregar para valores diários. O contrato V1 do Arduino tem `distanciaCm`, `nivelUltrassonicoCm`, `nivelResistivoCm` e `umidadePct`; não tem chuva.
- Se a série do sensor do reservatório é comparável (escala e unidade) à série histórica usada no treino da rede.

## 5. Teste manual (fazer antes de escrever código)

No computador conectado à placa, usando o **Nios II Command Shell**:

1. Programe a FPGA com o `.sof` pelo Quartus Programmer (a configuração é volátil: se a placa for desligada, programe de novo).
2. Feche a sessão de execução do Eclipse (a JTAG UART só aceita um cliente por vez).
3. Na pasta do projeto do Nios: `nios2-download -g nn_app.elf`
4. Rode `nios2-terminal`. Deve aparecer `PRONTO`.
5. Digite uma linha de inteiros e dê Enter. Deve voltar `R <valor>`. Digite `0`: deve voltar `E ENTRADAS`.

Exemplo, **válido somente se o firmware estiver com os pesos de teste e N_IN = 14**:

```
entrada: 2806 34135 78026 12102 476 43388 40400 39417 20687 63925 76649 40852 83332 64502
saída:   R 277098
```

Com os pesos finais a resposta será outra.

## 6. Restrições operacionais

- A API **precisa rodar no computador conectado à placa por USB**. Não funciona em servidor remoto.
- **Um cliente por vez** na JTAG UART: o Eclipse (Run/Debug), o `nios2-terminal` e a API não podem usar a placa ao mesmo tempo.
- A FPGA é volátil: depois de ligar a placa, programar o `.sof` e baixar o `.elf` são passos manuais (ou um script de inicialização).
- O `nios2-terminal` precisa estar no PATH do processo da API (pasta `nios2eds\bin` do Nios II EDS, ambiente do Command Shell). Se o `spawn` direto falhar, execute-o por dentro do Nios II Command Shell. **Verifique no ambiente real.**
- O `nios2-terminal` encerra se o `stdin` for fechado, então mantenha o `stdin` aberto. As mensagens de status do programa saem no `stderr`; os dados da UART saem no `stdout`.
- Se a FPGA estava rodando antes de o terminal conectar, o `PRONTO` pode ter sido perdido. Não dependa dele: use o ping.

## 7. O que implementar

### 7.1 Serviço no NestJS (`FpgaService`)

- Mantém **um** processo `nios2-terminal` aberto e reinicia se ele cair.
- Serializa as chamadas com uma **fila** (uma requisição em voo).
- Escreve a linha no `stdin`, lê o `stdout` por linhas e usa **timeout** configurável (sugestão inicial: 5 s, já que o tempo de inferência não foi medido).
- Ignora linhas que não começam com `R ` ou `E `.
- Converte `R <n>` para `n / 100`.

Esboço, **não testado**:

```ts
import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import { createInterface } from 'readline';

export class FpgaService {
  private proc?: ChildProcessWithoutNullStreams;
  private fila: Promise<unknown> = Promise.resolve();
  private pendente?: { resolve: (v: number) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

  private iniciar() {
    this.proc = spawn('nios2-terminal', [], { shell: true });
    createInterface({ input: this.proc.stdout }).on('line', (l) => this.onLinha(l.trim()));
    this.proc.on('exit', () => {
      this.proc = undefined;
      this.pendente?.reject(new Error('nios2-terminal encerrou'));
    });
  }

  private onLinha(l: string) {
    if (!this.pendente) return;
    const r = /^R (-?\d+)$/.exec(l);
    if (r) { clearTimeout(this.pendente.timer); this.pendente.resolve(Number(r[1]) / 100); this.pendente = undefined; }
    else if (l.startsWith('E ')) { clearTimeout(this.pendente.timer); this.pendente.reject(new Error(l)); this.pendente = undefined; }
  }

  prever(entradas: number[]): Promise<number> {
    const tarefa = this.fila.then(() => new Promise<number>((resolve, reject) => {
      if (!this.proc) this.iniciar();
      const timer = setTimeout(() => { this.pendente = undefined; reject(new Error('timeout')); }, 5000);
      this.pendente = { resolve, reject, timer };
      this.proc!.stdin.write(entradas.map((v) => Math.round(v * 100)).join(' ') + '\n');
    }));
    this.fila = tarefa.catch(() => undefined);
    return tarefa;
  }
}
```

### 7.2 Endpoint

`POST /previsoes/fpga` (sem corpo obrigatório). Fluxo: consultar o histórico no MongoDB (via Prisma) → montar o vetor de N valores (seção 4) → validar → `FpgaService.prever()` → responder.

Resposta de sucesso (proposta):

```json
{ "previsaoCm": 142.5, "geradoEm": "2026-12-10T12:00:00-03:00" }
```

O valor é ilustrativo. Erros (proposta): `422` se faltarem dados para completar a janela; `503` se a FPGA ou o `nios2-terminal` estiver indisponível; `504` em timeout; `502` se a FPGA responder `E ...`.

### 7.3 React (HidroLab)

- Botão "Solicitar previsão" que chama `POST /previsoes/fpga`.
- Estados: carregando, sucesso (mostrar `previsaoCm`), erro (mensagem por tipo de falha).
- O React só conhece a API.

### 7.4 Modo de desenvolvimento sem a placa

Crie um simulador do `nios2-terminal` (script que lê linhas e responde `R <n>` ou `E ENTRADAS`) e uma variável de ambiente para trocar o comando. Assim a API e o front podem ser testados sem hardware.

## 8. Critérios de aceitação

1. Teste manual da seção 5 passa na placa.
2. `FpgaService` responde a 10 chamadas seguidas sem travar, na ordem.
3. Timeout e queda do `nios2-terminal` retornam erro sem derrubar a API.
4. O clique no React exibe o valor devolvido pela FPGA.
5. Nenhuma ligação direta React ↔ FPGA, React ↔ MongoDB ou Arduino ↔ FPGA.

## 9. O que não fazer

- Não alterar o protocolo da seção 3 sem alterar o firmware (`main_serial.c`) junto.
- Não usar números reais (float) na linha enviada à FPGA: só inteiros ×100.
- Não enviar a linha com valores fora da ordem ou da unidade do treino.
- Não afirmar precisão, tempo de inferência ou valores de previsão que não foram medidos.
