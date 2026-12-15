"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { captureResistiveReading } from "@/app/(monitoramento)/alertas/actions";
import type {
  ResistiveCalibrationDraft,
  ResistiveCapture,
} from "@/utils/resistive-calibration";

interface Props {
  value: ResistiveCalibrationDraft;
  deviceId: string;
  disabled?: boolean;
  onChange: (value: ResistiveCalibrationDraft) => void;
  onBusyChange: (busy: boolean) => void;
}

export default function ResistiveCalibrationFields({
  value,
  deviceId,
  disabled,
  onChange,
  onBusyChange,
}: Props) {
  const [capturing, setCapturing] = useState<"dry" | "wet" | null>(null);
  const [error, setError] = useState("");
  const top = Number(value.top.replace(",", "."));
  const locked = disabled || capturing !== null;
  const captureDetail = (capture?: ResistiveCapture) =>
    capture
      ? `Leitura ${capture.idLeitura} · ${new Date(capture.recebidoEm).toLocaleString("pt-BR")}`
      : "";

  async function capture(kind: "dry" | "wet") {
    setCapturing(kind);
    onBusyChange(true);
    setError("");
    onChange({
      ...value,
      [kind]: null,
      [kind === "dry" ? "dryCapture" : "wetCapture"]: undefined,
    });
    try {
      const result = await captureResistiveReading(deviceId.trim());
      if (!result.ok) throw new Error(result.message);
      if (result.reading.idDispositivo !== deviceId.trim())
        throw new Error("O dispositivo da captura mudou. Capture novamente.");
      onChange({
        ...value,
        [kind]: result.reading.resistivoRaw,
        [kind === "dry" ? "dryCapture" : "wetCapture"]: result.reading,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível capturar a leitura.",
      );
    } finally {
      setCapturing(null);
      onBusyChange(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h3">
        Sensor resistivo — faixa superior
      </Typography>
      <FormControlLabel
        label="Configurar sensor resistivo"
        control={
          <Switch
            checked={value.enabled}
            disabled={locked}
            onChange={(_, enabled) => {
              onChange({ ...value, enabled });
              setError("");
            }}
          />
        }
      />
      {value.enabled && (
        <>
          <TextField
            label="Altura do topo das trilhas até o fundo (cm)"
            value={value.top}
            required
            disabled={locked}
            onChange={(event) =>
              onChange({ ...value, top: event.target.value })
            }
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
            helperText="Meça até o topo das trilhas sensíveis, abaixo dos conectores. Não é a altura de barragem cheia."
          />
          <Typography variant="body2" color="text.secondary">
            Faixa sensível: 4 cm.
            {Number.isFinite(top) && top >= 4
              ? ` Mede de ${(top - 4).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} a ${top.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm acima do fundo.`
              : " Informe uma altura do topo de pelo menos 4 cm."}
          </Typography>
          <Alert severity="info">
            Para capturar seco, seque as trilhas. Para capturar coberto, cubra
            os 4 cm de trilhas com a água usada na maquete, sem molhar os
            conectores. Mantenha a condição durante a captura: aguardaremos uma
            nova leitura por até 15 segundos. Essas referências não definem a
            altura de barragem cheia.
          </Alert>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <Stack spacing={1} sx={{ flex: 1 }}>
              <TextField
                label="Leitura bruta — seco"
                value={value.dry ?? ""}
                slotProps={{ input: { readOnly: true } }}
                helperText={
                  captureDetail(value.dryCapture) ||
                  "Referência elétrica inicial (0 a 1023)."
                }
              />
              <Button
                variant="outlined"
                disabled={locked}
                onClick={() => void capture("dry")}
              >
                {capturing === "dry"
                  ? "Aguardando nova leitura…"
                  : "Capturar sensor seco"}
              </Button>
            </Stack>
            <Stack spacing={1} sx={{ flex: 1 }}>
              <TextField
                label="Leitura bruta — 4 cm cobertos"
                value={value.wet ?? ""}
                slotProps={{ input: { readOnly: true } }}
                helperText={
                  captureDetail(value.wetCapture) ||
                  "Referência elétrica final (0 a 1023)."
                }
              />
              <Button
                variant="outlined"
                disabled={locked}
                onClick={() => void capture("wet")}
              >
                {capturing === "wet"
                  ? "Aguardando nova leitura…"
                  : "Capturar com 4 cm cobertos"}
              </Button>
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Capturar preenche este formulário. A calibração será aplicada às
            novas leituras depois de salvar. Os alarmes continuam usando o
            ultrassônico.
          </Typography>
        </>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}
