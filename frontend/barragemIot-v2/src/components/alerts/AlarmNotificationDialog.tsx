"use client";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import { useAlarmMonitor } from "@/hooks/useAlarmMonitor";
import { ALARM_LABELS } from "@/utils/alarm-status";
import { ALARM_ICON_SX, ALARM_PRESENTATION } from "@/theme/alarm-presentation";
import AlarmReadingDetails from "./AlarmReadingDetails";
import AlarmSoundControl from "./AlarmSoundControl";

export default function AlarmNotificationDialog() {
  const monitor = useAlarmMonitor();
  const occurrence = monitor?.occurrence;
  if (!monitor || !occurrence) return null;
  const presentation = ALARM_PRESENTATION[occurrence.status.estado];
  return (
    <Dialog
      open={!occurrence.confirmed}
      role="alertdialog"
      aria-labelledby="alarm-dialog-title"
      aria-describedby="alarm-dialog-description"
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: {
          sx: {
            border: `2px solid ${presentation.color}`,
            borderTopWidth: 8,
            m: 2,
            width: "calc(100% - 32px)",
          },
        },
        backdrop: { sx: { bgcolor: "rgba(0,0,0,.8)" } },
      }}
    >
      <DialogTitle
        id="alarm-dialog-title"
        sx={{ color: presentation.color, pt: 3 }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <NotificationsActiveRounded
            sx={{ ...ALARM_ICON_SX, fontSize: 48, flexShrink: 0 }}
          />
          <Box
            component="span"
            sx={{ fontSize: { xs: "1.4rem", sm: "1.8rem" }, fontWeight: 800 }}
          >
            {!occurrence.available && "Último alerta: "}
            {ALARM_LABELS[occurrence.status.estado]}
          </Box>
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <DialogContentText
            id="alarm-dialog-description"
            sx={{ color: "text.primary" }}
          >
            {occurrence.available
              ? presentation.description
              : "Monitoramento sem dados atuais. Este é o último alerta conhecido; não é possível confirmar a situação agora."}
          </DialogContentText>
          <Box>
            <AlarmReadingDetails occurrence={occurrence} />
          </Box>
          <Typography variant="body2" color="text.secondary">
            Ao confirmar, a janela fecha e a sirene desta ocorrência para. O
            destaque permanece até uma leitura válida normal ou a desativação
            dos alarmes.
          </Typography>
          <AlarmSoundControl />
          {monitor.soundEnabled &&
            occurrence.available &&
            !occurrence.silenced && (
              <Button
                variant="outlined"
                color="inherit"
                onClick={() => monitor.silenceAlarm(occurrence.id)}
              >
                Silenciar ocorrência
              </Button>
            )}
          {monitor.soundEnabled && occurrence.silenced && (
            <Typography variant="caption">
              Sirene silenciada nesta ocorrência.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <Button
          autoFocus
          variant="contained"
          size="large"
          onClick={() => monitor.confirmAlarm(occurrence.id)}
          sx={{
            bgcolor: presentation.color,
            color: "#0B1728",
            width: { xs: "100%", sm: "auto" },
            "&:hover": {
              bgcolor: presentation.color,
              filter: "brightness(1.1)",
            },
          }}
        >
          OK, entendi
        </Button>
      </DialogActions>
    </Dialog>
  );
}
