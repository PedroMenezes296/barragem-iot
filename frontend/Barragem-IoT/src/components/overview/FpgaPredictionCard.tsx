"use client";

import { useState, type FormEvent } from "react";
import Card from "@/components/ui/Card";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000";

export default function FpgaPredictionCard() {
  const [texto, setTexto] = useState("");
  const [previsao, setPrevisao] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function solicitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro("");
    setPrevisao(null);

    const entradas = texto.trim().split(/[\s,;]+/).filter(Boolean).map(Number);
    if (entradas.length !== 14 || entradas.some((valor) => !Number.isFinite(valor))) {
      setErro("Informe exatamente 14 números válidos, separados por espaço, vírgula ou quebra de linha.");
      return;
    }

    setCarregando(true);
    try {
      const resposta = await fetch(`${API_URL}/previsoes/fpga`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entradas }),
      });
      const dados = await resposta.json().catch(() => null) as { previsaoCm?: number; message?: string | string[] } | null;
      if (!resposta.ok) {
        const mensagem = Array.isArray(dados?.message) ? dados.message.join(" ") : dados?.message;
        throw new Error(mensagem ?? "A API não conseguiu obter uma resposta da FPGA.");
      }
      if (typeof dados?.previsaoCm !== "number" || !Number.isFinite(dados.previsaoCm)) {
        throw new Error("A API retornou uma previsão inválida.");
      }
      setPrevisao(dados.previsaoCm);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao solicitar a previsão.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Card>
      <h3><span>Previsão pela FPGA</span></h3>
      <p className="note fpga-intro">
        Informe as 14 entradas diárias do modelo, na ordem usada no treino: primeiro as cotas da mais antiga à mais recente, depois as chuvas.
        A API envia os valores ×100 pela JTAG UART.
      </p>
      <form className="fpga-form" onSubmit={solicitar}>
        <label htmlFor="fpga-entradas">14 valores de entrada</label>
        <textarea
          id="fpga-entradas"
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
          placeholder="cota₁ cota₂ … cota₇ chuva₁ chuva₂ … chuva₇"
          rows={3}
          aria-describedby="fpga-ajuda"
          disabled={carregando}
        />
        <p id="fpga-ajuda" className="note">Use valores em cm e mm, respectivamente, na mesma granularidade diária do treinamento.</p>
        <button className="fpga-button" type="submit" disabled={carregando}>
          {carregando ? "Aguardando a FPGA…" : "Solicitar previsão à FPGA"}
        </button>
      </form>
      {previsao !== null && <p className="fpga-result" role="status">Previsão: <b>{previsao.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm</b></p>}
      {erro && <p className="fpga-error" role="alert">{erro}</p>}
    </Card>
  );
}
