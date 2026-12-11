import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
  GatewayTimeoutException,
} from '@nestjs/common';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import {
  createInterface,
  type Interface as ReadlineInterface,
} from 'node:readline';

const N_ENTRADAS = 14;
const tempoLimite = () => {
  const valor = Number(process.env.FPGA_TIMEOUT_MS ?? 10_000);
  return Number.isFinite(valor) && valor > 0 ? valor : 10_000;
};

interface RespostaPendente {
  resolve: (valor: number) => void;
  reject: (erro: Error) => void;
  timer: NodeJS.Timeout;
}

@Injectable()
export class FpgaService implements OnModuleDestroy {
  private processo?: ChildProcessWithoutNullStreams;
  private linhas?: ReadlineInterface;
  private pronto?: Promise<void>;
  private pendente?: RespostaPendente;
  private fila: Promise<void> = Promise.resolve();
  private encerrado = false;

  prever(entradas: number[]): Promise<{ previsaoCm: number }> {
    const tarefa = this.fila.then(async () => ({
      previsaoCm: await this.enviar(entradas),
    }));
    this.fila = tarefa.then(
      () => undefined,
      () => undefined,
    );
    return tarefa;
  }

  onModuleDestroy() {
    this.encerrado = true;
    const pendente = this.pendente;
    this.pendente = undefined;
    if (pendente) {
      clearTimeout(pendente.timer);
      pendente.reject(new ServiceUnavailableException('A API foi encerrada.'));
    }
    this.linhas?.close();
    this.processo?.kill();
  }

  private async enviar(entradas: number[]): Promise<number> {
    if (this.encerrado) {
      throw new ServiceUnavailableException('A API foi encerrada.');
    }
    if (entradas.length !== N_ENTRADAS) {
      throw new ServiceUnavailableException(
        `A FPGA espera ${N_ENTRADAS} entradas.`,
      );
    }

    await this.conectar();
    const processo = this.processo;
    if (this.encerrado || !processo || !processo.stdin.writable) {
      throw new ServiceUnavailableException(
        'O terminal JTAG UART não está disponível.',
      );
    }

    const linha = entradas
      .map((valor) => String(Math.round(valor * 100)))
      .join(' ');
    return new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendente = undefined;
        processo.kill();
        this.limparConexao(processo);
        reject(
          new GatewayTimeoutException(
            'A FPGA não respondeu dentro do tempo limite.',
          ),
        );
      }, tempoLimite());

      this.pendente = { resolve, reject, timer };
      processo.stdin.write(`${linha}\n`, (erro) => {
        if (!erro || this.processo !== processo) return;
        clearTimeout(timer);
        this.pendente = undefined;
        processo.kill();
        this.limparConexao(processo);
        reject(
          new ServiceUnavailableException(
            `Falha ao enviar dados à JTAG UART: ${erro.message}`,
          ),
        );
      });
    });
  }

  private async conectar(): Promise<void> {
    if (this.processo && this.pronto) return this.pronto;

    const comando = process.env.NIOS2_TERMINAL_COMMAND ?? 'nios2-terminal';
    const processo = spawn(comando, [], {
      stdio: 'pipe',
      windowsHide: true,
    });
    this.processo = processo;
    this.linhas = createInterface({ input: processo.stdout });
    processo.stderr.resume();

    this.pronto = new Promise<void>((resolve, reject) => {
      let finalizado = false;
      const timer = setTimeout(() => {
        if (finalizado) return;
        finalizado = true;
        processo.kill();
        this.limparConexao(processo);
        reject(
          new GatewayTimeoutException(
            'A FPGA não respondeu ao ping. Confira o .elf e a JTAG UART.',
          ),
        );
      }, tempoLimite());

      const limpar = () => clearTimeout(timer);
      const falhar = (erro: Error) => {
        if (this.processo !== processo) return;
        if (!finalizado) {
          finalizado = true;
          limpar();
          reject(
            new ServiceUnavailableException(
              `Não foi possível abrir o nios2-terminal: ${erro.message}`,
            ),
          );
        }
        const pendente = this.pendente;
        this.pendente = undefined;
        if (pendente) {
          clearTimeout(pendente.timer);
          pendente.reject(
            new ServiceUnavailableException(
              'A conexão JTAG UART foi encerrada.',
            ),
          );
        }
        processo.kill();
        this.limparConexao(processo);
      };

      this.linhas!.on('line', (linha) => {
        if (this.processo !== processo) return;
        const texto = linha.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '').trim();
        if (!finalizado) {
          // A resposta ao ping confirma a sessão mesmo se PRONTO já foi perdido.
          if (texto === 'E ENTRADAS') {
            finalizado = true;
            limpar();
            resolve();
          }
          return;
        }

        if (!this.pendente) return;
        const resposta = /^R\s+(-?\d+)$/.exec(texto);
        if (resposta) {
          const pendente = this.pendente;
          this.pendente = undefined;
          clearTimeout(pendente.timer);
          pendente.resolve(Number(resposta[1]) / 100);
        } else if (texto.startsWith('E ')) {
          const pendente = this.pendente;
          this.pendente = undefined;
          clearTimeout(pendente.timer);
          pendente.reject(
            new ServiceUnavailableException(
              `A FPGA rejeitou a entrada: ${texto}`,
            ),
          );
        }
      });

      processo.once('error', falhar);
      processo.stdin.on('error', falhar);
      processo.once('close', (codigo) =>
        falhar(
          new Error(
            `nios2-terminal encerrou (código ${codigo ?? 'desconhecido'}).`,
          ),
        ),
      );
      // Permite reconectar sem reiniciar o programa embarcado.
      processo.stdin.write('0\n', (erro) => {
        if (erro) falhar(erro);
      });
    });

    return this.pronto;
  }

  private limparConexao(processo: ChildProcessWithoutNullStreams) {
    if (this.processo !== processo) return;
    this.linhas?.close();
    this.linhas = undefined;
    this.processo = undefined;
    this.pronto = undefined;
  }
}
