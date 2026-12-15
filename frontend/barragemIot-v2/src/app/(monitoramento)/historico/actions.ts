"use server";

import { requestFpgaPrediction } from "@/app/(monitoramento)/actions";
import { getReadingData } from "@/services/readings.service";
import {
  predictionReadingsError,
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
  const selectionError = predictionReadingsError(readings);
  if (selectionError) {
    return {
      ok: false,
      message: selectionError,
      readings,
    };
  }

  const entradas = readings.map((reading) => reading.ultrasonicLevelCm!);

  return { ...(await requestFpgaPrediction({ entradas })), readings };
}
