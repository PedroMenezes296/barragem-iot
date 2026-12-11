"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  refreshHistoryPredictionReadings,
  requestHistoryFpgaPrediction,
} from "@/app/(monitoramento)/historico/actions";
import type { Reading } from "@/types/domain";
import { formatValue } from "@/utils/formatters";
import {
  PREDICTION_READING_COUNT,
  selectPredictionReadings,
} from "@/utils/history";

interface Props {
  readings: Reading[];
  demo: boolean;
  onClose: () => void;
}

const readingDateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "medium",
});

export default function HistoryPredictionDialog({
  readings,
  demo,
  onClose,
}: Props) {
  const [freshReadings, setFreshReadings] = useState<Reading[] | null>(null);
  const availableReadings = freshReadings ?? readings;
  const devices = [
    ...new Set(availableReadings.map((reading) => reading.deviceId)),
  ];
  const [deviceId, setDeviceId] = useState(readings[0]?.deviceId ?? "");
  const [refreshing, setRefreshing] = useState(!demo);
  const [refreshError, setRefreshError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState<number | null>(null);
  const [submittedReadings, setSubmittedReadings] = useState<Reading[] | null>(
    null,
  );

  useEffect(() => {
    if (demo) return;
    let active = true;
    refreshHistoryPredictionReadings()
      .then((data) => {
        if (!active) return;
        setFreshReadings(data.readings);
        setRefreshError(data.error ?? "");
        setDeviceId((current) =>
          data.readings.some((reading) => reading.deviceId === current)
            ? current
            : data.readings[0]?.deviceId ?? "",
        );
      })
      .catch(() => {
        if (active) {
          setRefreshError(
            "Não foi possível atualizar as leituras. Feche e abra novamente esta janela.",
          );
        }
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [demo]);

  const selected = selectPredictionReadings(availableReadings, deviceId);
  const selectionError =
    selected.length < PREDICTION_READING_COUNT
      ? `São necessárias ${PREDICTION_READING_COUNT} medições deste dispositivo. Disponíveis: ${selected.length}.`
      : selected.some(
            (reading) =>
              reading.ultrasonicLevelCm === null ||
              !Number.isFinite(reading.ultrasonicLevelCm),
          )
        ? "Há medições sem cota válida entre as últimas 14 leituras deste dispositivo. Não é possível enviar esta sequência."
        : "";
  const displayed = [...(submittedReadings ?? selected)].reverse();

  async function request() {
    if (loading || refreshing || demo || refreshError || selectionError) return;
    setError("");
    setPrediction(null);
    setSubmittedReadings(null);
    setLoading(true);
    try {
      const response = await requestHistoryFpgaPrediction(deviceId);
      setSubmittedReadings(response.readings);
      if (response.ok) {
        setPrediction(response.previsaoCm);
      } else {
        setError(response.message);
      }
    } catch {
      setError("Não foi possível solicitar a previsão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function resetResult() {
    setPrediction(null);
    setSubmittedReadings(null);
    setError("");
  }

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="history-prediction-title"
      aria-describedby="history-prediction-description"
    >
      <DialogTitle id="history-prediction-title">
        Previsão a partir do histórico
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Typography
            id="history-prediction-description"
            color="text.secondary"
          >
            Envie as cotas das últimas 14 medições do dispositivo, da mais antiga
            à mais recente. Cada medição representa um dia nesta consulta,
            independentemente do filtro e da página da tabela. O resultado é uma
            previsão de nível em centímetros.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            A prévia mostra as mais recentes primeiro. Antes do envio, as leituras
            são atualizadas e ordenadas da mais antiga à mais recente.
          </Typography>
          {demo && (
            <Alert severity="info">
              A previsão pela FPGA está disponível somente no modo API.
            </Alert>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              label="Sequência de entrada"
              value="14 dias · 14 medições"
              slotProps={{ input: { readOnly: true } }}
              fullWidth
            />
            <TextField
              select
              label="Dispositivo"
              value={devices.includes(deviceId) ? deviceId : ""}
              onChange={(event) => {
                setDeviceId(event.target.value);
                resetResult();
              }}
              disabled={loading || refreshing || devices.length === 0}
              fullWidth
            >
              {devices.map((device) => (
                <MenuItem key={device} value={device}>
                  {device}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          {refreshing && (
            <Alert severity="info" role="status">
              Atualizando as últimas leituras…
            </Alert>
          )}
          {refreshError && <Alert severity="error">{refreshError}</Alert>}
          {selectionError &&
            !submittedReadings &&
            !refreshing &&
            !refreshError && (
              <Alert severity="warning">{selectionError}</Alert>
            )}
          {prediction !== null && (
            <Alert severity="success" role="status">
              <Typography variant="body2">Resposta da FPGA</Typography>
              <Typography variant="h5">
                {formatValue(prediction, " cm")}
              </Typography>
              <Typography variant="body2">
                Consulta com {submittedReadings?.length} cotas do histórico.
              </Typography>
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {loading && (
            <Alert severity="info" role="status">
              Atualizando as 14 leituras mais recentes e consultando a FPGA…
            </Alert>
          )}
          {displayed.length > 0 && !refreshing && !refreshError && !loading && (
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {submittedReadings ? "Medições da consulta" : "Prévia das medições"}
              </Typography>
              <TableContainer sx={{ maxHeight: 240, borderRadius: 2 }}>
                <Table
                  stickyHeader
                  size="small"
                  aria-label="Medições da previsão"
                >
                  <TableHead>
                    <TableRow>
                      <TableCell>Dia da sequência</TableCell>
                      <TableCell>Recebimento</TableCell>
                      <TableCell>ID leitura</TableCell>
                      <TableCell align="right">
                        Cota (nível ultrassônico)
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {displayed.map((reading, index) => (
                      <TableRow key={reading.id}>
                        <TableCell>{displayed.length - index}</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          {readingDateTime.format(new Date(reading.timestamp))}
                        </TableCell>
                        <TableCell sx={{ overflowWrap: "anywhere" }}>
                          {reading.readingId ?? reading.id}
                        </TableCell>
                        <TableCell align="right">
                          {formatValue(reading.ultrasonicLevelCm, " cm")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button onClick={onClose}>Fechar</Button>
        <Button
          variant="contained"
          onClick={request}
          disabled={
            loading || refreshing || demo || Boolean(refreshError || selectionError)
          }
        >
          {loading ? "Consultando…" : "Solicitar previsão"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
