"use server";

import { requestFpgaPrediction } from "@/app/(monitoramento)/actions";
import { getReadingData } from "@/services/readings.service";
import {
  PREDICTION_READING_COUNT,
  selectPredictionReadings,
} from "@/utils/history";
import type { Reading } from "@/types/domain";

export async function refreshHistoryPredictionReadings() {
  return getReadingData();
}

export async function requestHistoryFpgaPrediction(
  deviceId: string,
): Promise<
  Awaited<ReturnType<typeof requestFpgaPrediction>> & { readings: Reading[] }
> {
  const data = await getReadingData();
  if (data.error || data.source === "mock") {
    return {
      ok: false,
      message: data.error ?? "Previsão indisponível no modo demonstração.",
      readings: [],
    };
  }

  const readings = selectPredictionReadings(data.readings, deviceId);
  if (readings.length !== PREDICTION_READING_COUNT) {
    return {
      ok: false,
      message: `São necessárias ${PREDICTION_READING_COUNT} medições deste dispositivo. Disponíveis: ${readings.length}.`,
      readings,
    };
  }

  const entradas = readings.map((reading) => reading.ultrasonicLevelCm);
  if (
    !entradas.every(
      (value): value is number => value !== null && Number.isFinite(value),
    )
  ) {
    return {
      ok: false,
      message:
        "Há medições sem cota válida entre as últimas 14 leituras deste dispositivo. Não é possível enviar esta sequência.",
      readings,
    };
  }

  return { ...(await requestFpgaPrediction({ entradas })), readings };
}
