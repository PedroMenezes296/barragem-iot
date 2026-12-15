import type { Reading } from "@/types/domain";
export type HistoryPeriod = "all" | "1" | "7";

export const PREDICTION_READING_COUNT = 7;
export const PREDICTION_SAMPLE_INTERVAL_MS = 5_000;
export const PREDICTION_SAMPLE_TOLERANCE_MS = 2_000;

export function predictionReadingsError(readings: Reading[]): string {
  if (readings.length !== PREDICTION_READING_COUNT) {
    return `São necessárias ${PREDICTION_READING_COUNT} medições deste dispositivo. Disponíveis: ${readings.length}.`;
  }
  const reference = readings[0].calculationConfig?.distanciaFundoCm;
  for (let index = 0; index < readings.length; index++) {
    const reading = readings[index];
    if (
      reading.ultrasonicLevelCm === null ||
      !Number.isFinite(reading.ultrasonicLevelCm) ||
      reading.ultrasonicLevelCm < 0
    ) {
      return "Há medições sem nível válido entre as últimas 7 leituras deste dispositivo. Não é possível enviar esta sequência.";
    }
    if (reading.calculationConfig?.distanciaFundoCm !== reference) {
      return "A sequência contém calibrações diferentes. Aguarde 7 medições com a mesma referência ao fundo.";
    }
    const time = Date.parse(reading.timestamp);
    const previous = index > 0 ? Date.parse(readings[index - 1].timestamp) : time;
    if (
      !Number.isFinite(time) ||
      (index > 0 &&
        Math.abs(time - previous - PREDICTION_SAMPLE_INTERVAL_MS) >
          PREDICTION_SAMPLE_TOLERANCE_MS)
    ) {
      return "As 7 medições precisam ter intervalos de aproximadamente 5 segundos (tolerância de 2 segundos). Aguarde uma sequência contínua.";
    }
  }
  const span = Date.parse(readings.at(-1)!.timestamp) - Date.parse(readings[0].timestamp);
  if (
    Math.abs(span - (PREDICTION_READING_COUNT - 1) * PREDICTION_SAMPLE_INTERVAL_MS) >
    PREDICTION_SAMPLE_TOLERANCE_MS
  ) {
    return "As 7 medições precisam cobrir aproximadamente 30 segundos (tolerância de 2 segundos). Aguarde uma sequência regular.";
  }
  return "";
}

export function selectPredictionReadings(
  readings: Reading[],
  deviceId: string,
): Reading[] {
  return readings
    .filter((reading) => reading.deviceId === deviceId)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, PREDICTION_READING_COUNT)
    .reverse();
}

export function filterReadings(
  readings: Reading[],
  period: HistoryPeriod,
): Reading[] {
  if (period === "all" || readings.length === 0) return readings;
  const reference = Date.parse(readings[0].timestamp);
  return readings.filter(
    (reading) =>
      reference - Date.parse(reading.timestamp) <= Number(period) * 86400000,
  );
}

export function clampPage(
  page: number,
  total: number,
  pageSize: number,
): number {
  return Math.max(0, Math.min(page, Math.ceil(total / pageSize) - 1));
}
