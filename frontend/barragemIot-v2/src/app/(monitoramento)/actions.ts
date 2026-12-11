"use server";

import { previsoesControllerPrever } from "@/generated/api/previsoes/previsoes";
import type { PreverFpgaDto } from "@/generated/api/models";
import { usesSimulatedReadings } from "@/lib/api-config";

export async function requestFpgaPrediction(
  input: PreverFpgaDto,
): Promise<{ ok: true; previsaoCm: number } | { ok: false; message: string }> {
  if (usesSimulatedReadings()) {
    return {
      ok: false,
      message: "Previsão indisponível no modo demonstração.",
    };
  }
  try {
    const response = await previsoesControllerPrever(input, {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status !== 201) {
      const errorData: unknown = response.data;
      const apiMessage =
        errorData !== null &&
        typeof errorData === "object" &&
        "message" in errorData &&
        typeof errorData.message === "string"
          ? errorData.message
          : null;
      const messages = {
        400: "Informe exatamente 14 números válidos dentro da faixa aceita pela FPGA.",
        503: "A FPGA está indisponível. Verifique a placa e a conexão JTAG UART.",
        504: "A FPGA não respondeu dentro do tempo limite. Tente novamente.",
      };
      return {
        ok: false,
        message:
          (response.status === 503 || response.status === 504
            ? apiMessage
            : null) ??
          messages[response.status] ??
          "A API não conseguiu obter uma resposta da FPGA.",
      };
    }
    if (!Number.isFinite(response.data.previsaoCm)) {
      return { ok: false, message: "A API retornou uma previsão inválida." };
    }
    return { ok: true, previsaoCm: response.data.previsaoCm };
  } catch {
    return {
      ok: false,
      message:
        "Não foi possível consultar a FPGA. Verifique a disponibilidade da API e tente novamente.",
    };
  }
}
