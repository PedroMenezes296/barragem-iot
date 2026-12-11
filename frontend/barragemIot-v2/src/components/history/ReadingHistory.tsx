"use client";
import { useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import AutoGraphRounded from "@mui/icons-material/AutoGraphRounded";
import type { ReadingData } from "@/types/domain";
import { useReadingHistory } from "@/hooks/useReadingHistory";
import HistoryFilters from "./HistoryFilters";
import ReadingsTable from "./ReadingsTable";
import HistoryPredictionDialog from "./HistoryPredictionDialog";

export default function ReadingHistory({
  readings,
  source,
  error,
}: ReadingData) {
  const history = useReadingHistory(readings);
  const [predictionOpen, setPredictionOpen] = useState(false);
  const mock = source === "mock";
  const deviceLabel = mock
    ? "BRG-DEV-001"
    : [...new Set(readings.map((reading) => reading.deviceId))].join(", ") ||
      "—";
  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
      >
        <Box>
          <Typography variant="h4">Histórico de leituras</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.7 }}>
            {mock
              ? "Registros técnicos do dispositivo de demonstração."
              : "Registros técnicos consultados na API."}
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AutoGraphRounded />}
          onClick={() => setPredictionOpen(true)}
          sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}
        >
          Previsão pela FPGA
        </Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      <HistoryFilters
        period={history.period}
        total={history.total}
        deviceLabel={deviceLabel}
        onPeriodChange={history.changePeriod}
      />
      <ReadingsTable
        readings={history.visible}
        total={history.total}
        page={history.page}
        rowsPerPage={history.rowsPerPage}
        onPageChange={history.changePage}
        onRowsPerPageChange={history.changeRowsPerPage}
      />
      <Typography variant="caption" color="text.secondary">
        Valores ausentes são exibidos como —.{" "}
        {mock
          ? "Leituras simuladas para fins de demonstração."
          : "Leituras obtidas do backend. Filtros e paginação aplicados localmente."}
      </Typography>
      {predictionOpen && (
        <HistoryPredictionDialog
          readings={readings}
          demo={mock}
          onClose={() => setPredictionOpen(false)}
        />
      )}
    </Stack>
  );
}
