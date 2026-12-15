import type { LeituraResponseDto } from "@/generated/api/models";

export type ResistiveCapture = Pick<
  LeituraResponseDto,
  "idLeitura" | "recebidoEm" | "idDispositivo"
> & { resistivoRaw: number };

export interface ResistiveCalibrationDraft {
  enabled: boolean;
  top: string;
  dry: number | null;
  wet: number | null;
  dryCapture?: ResistiveCapture;
  wetCapture?: ResistiveCapture;
}

// Capturar exige uma nova telemetria, para não reutilizar a condição anterior.
export async function waitForResistiveCapture(
  deviceId: string,
  read: () => Promise<LeituraResponseDto[]>,
  now = Date.now,
  pause = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
): Promise<ResistiveCapture> {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(deviceId))
    throw new Error("Informe um dispositivo válido para capturar.");
  const latest = (rows: LeituraResponseDto[]) =>
    rows
      .filter(
        (row) =>
          row.idDispositivo === deviceId &&
          Number.isFinite(Date.parse(row.recebidoEm)),
      )
      .sort((a, b) => Date.parse(b.recebidoEm) - Date.parse(a.recebidoEm))[0];
  const deadline = now() + 15_000;
  const baseline = latest(await read());
  while (now() < deadline) {
    await pause(Math.min(1000, deadline - now()));
    if (now() >= deadline) break;
    const reading = latest(await read());
    if (now() >= deadline) break;
    if (
      !reading ||
      reading.idLeitura === baseline?.idLeitura ||
      (baseline &&
        Date.parse(reading.recebidoEm) <= Date.parse(baseline.recebidoEm))
    )
      continue;
    const age = now() - Date.parse(reading.recebidoEm);
    if (age > 15_000 || age < -5000)
      throw new Error(
        "A nova leitura não tem um horário de recebimento recente.",
      );
    const raw = reading.resistivoRaw;
    if (raw == null || !Number.isInteger(raw) || raw < 0 || raw > 1023)
      throw new Error(
        "A nova leitura não contém uma leitura resistiva válida.",
      );
    return {
      idDispositivo: deviceId,
      idLeitura: reading.idLeitura,
      recebidoEm: reading.recebidoEm,
      resistivoRaw: raw,
    };
  }
  throw new Error(
    "Nenhuma nova leitura resistiva recebida em 15 segundos. Confira a conexão e tente novamente.",
  );
}
