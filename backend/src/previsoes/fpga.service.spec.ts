import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { ValidationPipe } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { FpgaService } from './fpga.service.js';
import { PreverFpgaDto } from './dto/prever-fpga.dto.js';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));

function terminal() {
  return Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(() => true),
  });
}

describe('Integração serial da FPGA', () => {
  let processo: ReturnType<typeof terminal>;
  let service: FpgaService;
  const entradas = Array.from({ length: 7 }, (_, i) => i + 0.25);
  const iniciar = () => vi.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('FPGA_TIMEOUT_MS', '100');
    processo = terminal();
    vi.mocked(spawn).mockReturnValue(
      processo as unknown as ReturnType<typeof spawn>,
    );
    service = new FpgaService();
  });

  afterEach(() => {
    service.onModuleDestroy();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('serializa os pedidos, converte centésimos e ignora mensagens do terminal', async () => {
    const primeiro = service.prever(entradas);
    const segundo = service.prever(entradas.map(() => 0));
    await iniciar();
    expect(processo.stdin.read().toString()).toBe('0\n');
    processo.stdout.write(
      'JTAG UART conectada\nPRONTO\n\x1b[32mE ENTRADAS\x1b[0m\n',
    );
    await iniciar();
    expect(processo.stdin.read().toString()).toBe(
      entradas.map((v) => Math.round(v * 100)).join(' ') + '\n',
    );
    expect(processo.stdin.read()).toBeNull();
    processo.stdout.write('R 3525\n');
    await expect(primeiro).resolves.toEqual({ previsaoCm: 35.25 });
    await iniciar();
    expect(processo.stdin.read().toString()).toBe(
      Array(7).fill(0).join(' ') + '\n',
    );
    processo.stdout.write('R 0\n');
    await expect(segundo).resolves.toEqual({ previsaoCm: 0 });
  });

  it('retorna indisponibilidade quando a FPGA rejeita os valores', async () => {
    const tarefa = service.prever(entradas);
    const verificacao = expect(tarefa).rejects.toMatchObject({ status: 503 });
    await iniciar();
    processo.stdout.write('E ENTRADAS\n');
    await iniciar();
    processo.stdout.write('E ENTRADAS\n');
    await verificacao;
  });

  it('reconecta após timeout sem deixar o processo antigo rejeitar a nova consulta', async () => {
    const tarefa = service.prever(entradas);
    const verificacao = expect(tarefa).rejects.toMatchObject({ status: 504 });
    await iniciar();
    processo.stdout.write('E ENTRADAS\n');
    await iniciar();
    await vi.advanceTimersByTimeAsync(100);
    await verificacao;
    expect(processo.kill).toHaveBeenCalled();

    const novo = terminal();
    vi.mocked(spawn).mockReturnValue(
      novo as unknown as ReturnType<typeof spawn>,
    );
    const novaTarefa = service.prever(entradas);
    await iniciar();
    expect(novo.stdin.read().toString()).toBe('0\n');
    novo.stdout.write('E ENTRADAS\n');
    await iniciar();
    processo.emit('close', 1);
    novo.stdout.write('R 1200\n');
    await expect(novaTarefa).resolves.toEqual({ previsaoCm: 12 });
  });

  it('libera a conexão quando o terminal não confirma prontidão', async () => {
    const tarefa = service.prever(entradas);
    const verificacao = expect(tarefa).rejects.toMatchObject({ status: 504 });
    await iniciar();
    await vi.advanceTimersByTimeAsync(100);
    await verificacao;
    const novo = terminal();
    vi.mocked(spawn).mockReturnValue(
      novo as unknown as ReturnType<typeof spawn>,
    );
    const novaTarefa = service.prever(entradas);
    await iniciar();
    novo.stdout.write('E ENTRADAS\n');
    await iniciar();
    novo.stdout.write('R -50\n');
    await expect(novaTarefa).resolves.toEqual({ previsaoCm: -0.5 });
  });

  it('valida tamanho, números, faixa de 32 bits e campos desconhecidos na API', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validar = (value: unknown) =>
      pipe.transform(value, { type: 'body', metatype: PreverFpgaDto });
    await expect(validar({ entradas })).resolves.toBeInstanceOf(PreverFpgaDto);
    for (const value of [
      { entradas: entradas.slice(1) },
      { entradas: [...entradas, 1] },
      { entradas: Array(14).fill(9) },
      { entradas: entradas.map(() => '1') },
      { entradas: entradas.map(() => 21474836.48) },
      { entradas, extra: true },
    ]) {
      await expect(validar(value)).rejects.toMatchObject({ status: 400 });
    }
  });
});
