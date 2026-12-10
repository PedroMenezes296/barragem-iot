"use client";
import { useState } from "react";
import { Box } from "@mui/material";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { useLiveReadings } from "@/hooks/useLiveReadings";
import ActiveAlarmBanner from "@/components/alerts/ActiveAlarmBanner";
import AlarmNotificationDialog from "@/components/alerts/AlarmNotificationDialog";
import { useAlarmMonitor } from "@/hooks/useAlarmMonitor";
import { ALARM_PRESENTATION } from "@/theme/alarm-presentation";
export default function AppShell({
  children,
  sourceLabel = "Modo demonstração",
  websocketUrl,
}: {
  children: React.ReactNode;
  sourceLabel?: string;
  websocketUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const liveStatus = useLiveReadings(websocketUrl);
  const monitor = useAlarmMonitor();
  const alarmState = monitor?.occurrence?.status.estado;
  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: alarmState
          ? ALARM_PRESENTATION[alarmState].background
          : "background.default",
      }}
    >
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <Box sx={{ ml: { md: "252px" } }}>
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: (theme) => theme.zIndex.appBar,
          }}
        >
          <Header
            onMenu={() => setOpen(true)}
            sourceLabel={sourceLabel}
            liveStatus={liveStatus}
          />
          <ActiveAlarmBanner />
        </Box>
        <Box
          component="main"
          sx={{ maxWidth: 1600, mx: "auto", p: { xs: 2, sm: 3, lg: 4 } }}
        >
          {children}
        </Box>
      </Box>
      <AlarmNotificationDialog />
    </Box>
  );
}
