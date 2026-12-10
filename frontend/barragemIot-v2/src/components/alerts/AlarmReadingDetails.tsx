"use client";
import { Typography } from "@mui/material";
import type { AlarmOccurrence } from "@/types/alarms";
import { formatDateTime, formatValue } from "@/utils/formatters";

export default function AlarmReadingDetails({
  occurrence,
}: {
  occurrence: AlarmOccurrence;
}) {
  const { status, available } = occurrence;
  return (
    <>
      <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
        {available ? "Nível de água" : "Último nível conhecido"}:{" "}
        {formatValue(status.nivelCm, " cm")}
        {status.percentualNivelPct != null &&
          ` · ${formatValue(status.percentualNivelPct, "% da altura")}`}
        {" · "}
        {status.idDispositivo}
      </Typography>
      <Typography variant="caption" component="p">
        Leitura recebida em{" "}
        {status.recebidoEm
          ? formatDateTime(status.recebidoEm)
          : "horário indisponível"}
      </Typography>
    </>
  );
}
