"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import DashboardCard from "@/components/ui/DashboardCard";
import { requestFpgaPrediction } from "@/app/(monitoramento)/actions";
import { PREDICTION_READING_COUNT } from "@/utils/history";

export default function FpgaPredictionCard({ demo }: { demo: boolean }) {
  const [texto, setTexto] = useState("");
  const [previsao, setPrevisao] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function solicitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (carregando || demo) return;
    setErro("");
    setPrevisao(null);

    const entradas = texto
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(Number);
    if (
      entradas.length !== PREDICTION_READING_COUNT ||
      entradas.some((valor) => !Number.isFinite(valor))
    ) {
      setErro(
        "Informe exatamente 7 números válidos. Use ponto para decimais e espaço, vírgula ou quebra de linha para separar valores.",
      );
      return;
    }

    setCarregando(true);
    try {
      const resultado = await requestFpgaPrediction({ entradas });
      if (resultado.ok) setPrevisao(resultado.previsaoCm);
      else setErro(resultado.message);
    } catch {
      setErro("Não foi possível solicitar a previsão. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <DashboardCard>
      <Stack spacing={2}>
        <Typography variant="h6">Previsão pela FPGA</Typography>
        <Typography color="text.secondary">
          Informe 7 níveis da água em cm, da medição mais antiga à mais recente,
          sem valores de chuva.
        </Typography>
        <Alert severity="warning">
          O modelo original foi treinado com dados diários de rio. Seu uso na
          maquete é experimental até o treinamento com medições locais; a saída
          ainda não representa uma previsão validada em segundos.
        </Alert>
        {demo && (
          <Alert severity="info">
            A previsão pela FPGA está disponível no modo API.
          </Alert>
        )}
        <Stack component="form" spacing={2} onSubmit={solicitar}>
          <TextField
            id="fpga-entradas"
            label="7 níveis em centímetros"
            value={texto}
            onChange={(event) => setTexto(event.target.value)}
            multiline
            minRows={3}
            fullWidth
            helperText="Use ponto para decimais e espaço, vírgula ou quebra de linha para separar valores."
            disabled={carregando || demo}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={carregando || demo}
            sx={{ alignSelf: "flex-start" }}
          >
            {carregando ? "Aguardando a FPGA…" : "Solicitar previsão à FPGA"}
          </Button>
        </Stack>
        {previsao !== null && (
          <Alert severity="success" role="status">
            Estimativa experimental:{" "}
            {previsao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm
          </Alert>
        )}
        {erro && <Alert severity="error">{erro}</Alert>}
      </Stack>
    </DashboardCard>
  );
}
