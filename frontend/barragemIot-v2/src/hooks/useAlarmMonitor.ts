"use client";
import { createContext, useContext } from "react";
import type { AlarmOccurrence, AlarmPageData } from "@/types/alarms";

export interface AlarmMonitor extends AlarmPageData {
  occurrence: AlarmOccurrence | null;
  confirmAlarm: (id: number) => void;
  silenceAlarm: (id: number) => void;
  soundEnabled: boolean;
  enableSound: () => Promise<void>;
  disableSound: () => void;
}
export const AlarmMonitorContext = createContext<AlarmMonitor | null>(null);
export function useAlarmMonitor() {
  return useContext(AlarmMonitorContext);
}
