"use client";
import { useState } from "react";
import { Alert, Button, Stack } from "@mui/material";
import VolumeUpRounded from "@mui/icons-material/VolumeUpRounded";
import VolumeOffRounded from "@mui/icons-material/VolumeOffRounded";
import { useAlarmMonitor } from "@/hooks/useAlarmMonitor";

export default function AlarmSoundControl() {
  const monitor = useAlarmMonitor();
  const [error, setError] = useState("");
  if (!monitor || monitor.source === "mock") return null;
  return (
    <Stack spacing={1}>
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        startIcon={
          monitor.soundEnabled ? <VolumeOffRounded /> : <VolumeUpRounded />
        }
        onClick={async () => {
          setError("");
          if (monitor.soundEnabled) monitor.disableSound();
          else {
            try {
              await monitor.enableSound();
            } catch (reason) {
              setError(
                reason instanceof Error ? reason.message : "Som indisponível.",
              );
            }
          }
        }}
      >
        {monitor.soundEnabled
          ? "Desativar som neste navegador"
          : "Ativar som neste navegador"}
      </Button>
      {error && <Alert severity="warning">{error}</Alert>}
    </Stack>
  );
}
