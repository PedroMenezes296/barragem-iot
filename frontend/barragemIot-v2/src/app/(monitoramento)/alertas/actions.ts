"use server";
import { alertasControllerUpdate } from "@/generated/api/alertas/alertas";
import type { UpdateAlarmConfigDto } from "@/generated/api/models";
import { usesSimulatedReadings } from "@/lib/api-config";
import { leiturasControllerFindAll } from "@/generated/api/leituras/leituras";
import {
  waitForResistiveCapture,
  type ResistiveCapture,
} from "@/utils/resistive-calibration";

export async function captureResistiveReading(
  deviceId: string,
): Promise<
  { ok: true; reading: ResistiveCapture } | { ok: false; message: string }
> {
  if (usesSimulatedReadings())
    return { ok: false, message: "Captura indisponível no modo demonstração." };
  const deadline = Date.now() + 15_000;
  try {
    const reading = await waitForResistiveCapture(deviceId, async () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0)
        throw new Error("Tempo de captura esgotado. Tente novamente.");
      const response = await leiturasControllerFindAll({
        cache: "no-store",
        signal: AbortSignal.timeout(Math.min(5000, remaining)),
      });
      if (response.status !== 200 || !Array.isArray(response.data))
        throw new Error("Não foi possível consultar as leituras para captura.");
      return response.data;
    });
    return { ok: true, reading };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error && error.name !== "TimeoutError"
          ? error.message
          : "A consulta para captura excedeu o tempo disponível. Tente novamente.",
    };
  }
}

export async function saveAlarmLimits(
  input: UpdateAlarmConfigDto,
): Promise<{ ok: boolean; message?: string }> {
  if (usesSimulatedReadings())
    return {
      ok: false,
      message: "Configuração indisponível no modo demonstração.",
    };
  try {
    const response = await alertasControllerUpdate(input, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 200)
      return {
        ok: false,
        message:
          "Os limites não foram salvos. Verifique os valores e a disponibilidade da API.",
      };
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Não foi possível salvar os limites. Tente novamente.",
    };
  }
}
