"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import DashboardCard from "@/components/ui/DashboardCard";
import { requestFpgaPrediction } from "@/app/(monitoramento)/actions";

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
      entradas.length !== 14 ||
      entradas.some((valor) => !Number.isFinite(valor))
    ) {
      setErro(
        "Informe exatamente 14 números válidos. Use ponto para decimais e espaço, vírgula ou quebra de linha para separar valores.",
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
          Informe as 14 entradas diárias na ordem do modelo: cotas em cm da mais
          antiga à mais recente, seguidas pelas chuvas em mm.
        </Typography>
        {demo && (
          <Alert severity="info">
            A previsão pela FPGA está disponível no modo API.
          </Alert>
        )}
        <Stack component="form" spacing={2} onSubmit={solicitar}>
          <TextField
            id="fpga-entradas"
            label="14 valores de entrada"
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
            Previsão:{" "}
            {previsao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm
          </Alert>
        )}
        {erro && <Alert severity="error">{erro}</Alert>}
      </Stack>
    </DashboardCard>
  );
}
