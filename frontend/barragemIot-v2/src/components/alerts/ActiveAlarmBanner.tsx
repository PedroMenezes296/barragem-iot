"use client";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import { useAlarmMonitor } from "@/hooks/useAlarmMonitor";
import { ALARM_LABELS } from "@/utils/alarm-status";
import { ALARM_ICON_SX, ALARM_PRESENTATION } from "@/theme/alarm-presentation";
import AlarmReadingDetails from "./AlarmReadingDetails";
import AlarmSoundControl from "./AlarmSoundControl";

export default function ActiveAlarmBanner() {
  const monitor = useAlarmMonitor();
  if (!monitor || monitor.source === "mock") return null;
  const occurrence = monitor.occurrence;
  const presentation = occurrence
    ? ALARM_PRESENTATION[occurrence.status.estado]
    : null;
  return (
    <Box
      component="section"
      aria-label="Situação dos alarmes"
      sx={{
        bgcolor: presentation?.color ?? "background.default",
        color: occurrence ? "#0B1728" : "text.primary",
        px: { xs: 2, sm: 3, lg: 4 },
        py: occurrence ? 2 : 1,
        borderBottom: occurrence ? "3px solid rgba(0,0,0,.25)" : 1,
        borderColor: occurrence ? undefined : "divider",
      }}
    >
      <Stack
        direction={{ xs: "column", lg: "row" }}
        spacing={2}
        sx={{
          justifyContent: occurrence ? "space-between" : "flex-end",
          alignItems: { xs: occurrence ? "stretch" : "flex-end", lg: "center" },
        }}
      >
        {occurrence && (
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "flex-start", minWidth: 0 }}
          >
            <NotificationsActiveRounded
              sx={{ ...ALARM_ICON_SX, fontSize: 32, flexShrink: 0 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                role="status"
                aria-live="polite"
                sx={{
                  fontWeight: 800,
                  fontSize: { xs: "1.1rem", sm: "1.3rem" },
                }}
              >
                {!occurrence.available && "Último alerta: "}
                {ALARM_LABELS[occurrence.status.estado]}
              </Typography>
              {!occurrence.available && (
                <Typography sx={{ fontWeight: 700 }} variant="body2">
                  Dados desatualizados ou indisponíveis — situação atual não
                  confirmada.
                </Typography>
              )}
              <AlarmReadingDetails occurrence={occurrence} />
              <Chip
                size="small"
                label={
                  occurrence.confirmed
                    ? "Confirmado · sirene silenciada nesta ocorrência"
                    : "Aguardando confirmação"
                }
                sx={{
                  mt: 1,
                  color: "inherit",
                  bgcolor: "rgba(0,0,0,.1)",
                  maxWidth: "100%",
                  height: "auto",
                  "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 },
                }}
              />
            </Box>
          </Stack>
        )}
        <Stack spacing={1} sx={{ flexShrink: 0 }}>
          {occurrence &&
            !occurrence.confirmed &&
            !occurrence.silenced &&
            occurrence.available &&
            monitor.soundEnabled && (
              <Button
                color="inherit"
                variant="outlined"
                size="small"
                onClick={() => monitor.silenceAlarm(occurrence.id)}
              >
                Silenciar ocorrência
              </Button>
            )}
          <AlarmSoundControl />
        </Stack>
      </Stack>
    </Box>
  );
}
