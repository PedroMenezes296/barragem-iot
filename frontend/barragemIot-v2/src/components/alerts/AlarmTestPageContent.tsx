"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import RestartAltRounded from "@mui/icons-material/RestartAltRounded";
import WifiOffRounded from "@mui/icons-material/WifiOffRounded";
import AppShell from "@/components/layout/AppShell";
import DashboardCard from "@/components/ui/DashboardCard";
import AlarmMonitorProvider from "./AlarmMonitorProvider";
import { useAlarmMonitor } from "@/hooks/useAlarmMonitor";
import { alarmTestService } from "@/services/alarm-tests.service";
import { ALARM_LABELS } from "@/utils/alarm-status";
import { ALARM_PRESENTATION } from "@/theme/alarm-presentation";
import type { AlarmTestScenario } from "@/types/alarms";

export default function AlarmTestPageContent() {
  const [scenario, setScenario] = useState<AlarmTestScenario>("normal");
  const [data, setData] = useState(() => alarmTestService.getData("normal"));

  useEffect(() => {
    const timer = setInterval(
      () => setData(alarmTestService.getData(scenario, Date.now())),
      5000,
    );
    return () => clearInterval(timer);
  }, [scenario]);

  function simulate(next: AlarmTestScenario) {
    setScenario(next);
    setData(alarmTestService.getData(next, Date.now()));
  }

  return (
    <AlarmMonitorProvider data={data}>
      <AppShell sourceLabel="Testes · dados simulados">
        <AlarmTestControls scenario={scenario} onSimulate={simulate} />
      </AppShell>
    </AlarmMonitorProvider>
  );
}

function AlarmTestControls({
  scenario,
  onSimulate,
}: {
  scenario: AlarmTestScenario;
  onSimulate: (scenario: AlarmTestScenario) => void;
}) {
  const monitor = useAlarmMonitor();
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="overline" color="primary.light">
          Ambiente de demonstração
        </Typography>
        <Typography variant="h4" component="h1">
          Testes de alertas
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Experimente os mesmos avisos do painel e veja o que permanece na tela
          após confirmar.
        </Typography>
      </Box>
      <Alert severity="info">
        Todos os valores desta página são simulados. Os testes não alteram as
        leituras, os limites salvos ou o alarme do Arduino.
      </Alert>
      <Typography color="text.secondary">
        Para ouvir a sirene, ative o som no topo da página. Escolha um alerta e
        clique em “OK, entendi” para fechar a janela: a faixa e a cor do fundo
        continuarão em destaque.
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
          gap: 2.5,
        }}
      >
        {alarmTestService.getScenarios().map((item) => {
          const color = ALARM_PRESENTATION[item.state].color;
          return (
            <DashboardCard
              key={item.state}
              sx={{ borderTop: `4px solid ${color}` }}
            >
              <Stack
                spacing={2}
                sx={{ height: "100%", alignItems: "flex-start" }}
              >
                <NotificationsActiveRounded sx={{ color, fontSize: 32 }} />
                <Typography variant="h5" component="h2" sx={{ color }}>
                  {item.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {item.description}
                </Typography>
                <Typography sx={{ fontWeight: 700 }}>
                  {item.level}% da altura · {item.level} cm simulados
                </Typography>
                <Button
                  variant="contained"
                  fullWidth
                  onClick={() => onSimulate(item.state)}
                  sx={{
                    bgcolor: color,
                    color: "#0B1728",
                    "&:hover": { bgcolor: color, filter: "brightness(1.1)" },
                  }}
                >
                  {item.action}
                </Button>
              </Stack>
            </DashboardCard>
          );
        })}
      </Box>
      <DashboardCard>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            Controles da simulação
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
            <Chip
              color={scenario === "normal" ? "success" : "default"}
              label={ALARM_LABELS[scenario]}
            />
            {monitor?.occurrence && (
              <Chip
                label={
                  monitor.occurrence.confirmed
                    ? "Alerta confirmado"
                    : "Aguardando confirmação"
                }
              />
            )}
          </Stack>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ flexWrap: "wrap" }}
          >
            <Button
              variant="outlined"
              startIcon={<RestartAltRounded />}
              onClick={() => onSimulate("normal")}
            >
              Voltar ao normal
            </Button>
            <Button
              variant="outlined"
              color="warning"
              startIcon={<WifiOffRounded />}
              disabled={!monitor?.occurrence}
              onClick={() => onSimulate("desatualizado")}
            >
              Simular perda de dados
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => onSimulate("desativado")}
            >
              Desativar alarmes de teste
            </Button>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Para repetir a janela do mesmo alerta, volte ao normal e dispare
            novamente. Novas leituras do mesmo alerta chegam a cada cinco
            segundos e preservam sua confirmação.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            A perda de dados mantém o último alerta conhecido na faixa, com
            aviso de desatualização. Escolha novamente o mesmo alerta para
            simular a recuperação.
          </Typography>
        </Stack>
      </DashboardCard>
      <Button component={Link} href="/" sx={{ alignSelf: "flex-start" }}>
        Voltar ao painel
      </Button>
    </Stack>
  );
}
