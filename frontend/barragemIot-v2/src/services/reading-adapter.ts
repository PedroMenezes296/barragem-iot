import type { LeituraResponseDto } from "@/generated/api/models";
import type { Reading } from "@/types/domain";

export function toReading(dto: LeituraResponseDto): Reading {
  if (!Number.isFinite(Date.parse(dto.timestampRtc))) {
    throw new Error("Horário de leitura inválido retornado pela API.");
  }
  if (!Number.isFinite(Date.parse(dto.recebidoEm))) {
    throw new Error("Horário de recebimento inválido retornado pela API.");
  }
  return {
    id: dto.id,
    readingId: dto.idLeitura,
    deviceId: dto.idDispositivo,
    timestamp: dto.recebidoEm,
    rtcTimestamp: dto.timestampRtc,
    distanceCm: dto.distanciaCm,
    ultrasonicLevelCm: dto.nivelUltrassonicoCm,
    // Leituras antigas podem conter imersão local, sem a referência ao fundo.
    resistiveLevelCm:
      dto.estadoResistivo === "na_faixa" ? dto.nivelResistivoCm : null,
    resistiveState: dto.estadoResistivo ?? null,
    resistivePercentagePct: dto.percentualResistivoPct ?? null,
    humidityPct: dto.umidadePct,
    levelPercentagePct: dto.percentualNivelPct ?? null,
    stateAtReading: dto.estadoNaLeitura ?? null,
    calculationConfig: dto.configuracaoCalculo ?? null,
  };
}

export function sortReadings(readings: Reading[]): Reading[] {
  return [...readings].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp),
  );
}
