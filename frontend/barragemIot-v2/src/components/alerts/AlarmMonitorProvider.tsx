"use client";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { AlarmMonitorContext } from "@/hooks/useAlarmMonitor";
import { currentAlarmStatus } from "@/utils/alarm-status";
import type { AlarmPageData } from "@/types/alarms";
import {
  alarmOccurrenceReducer,
  initialAlarmOccurrenceState,
  shouldPlayAlarm,
} from "@/utils/alarm-occurrence";
import { startAlarmSiren } from "@/lib/alarm-siren";

export default function AlarmMonitorProvider({
  data,
  children,
}: {
  data: AlarmPageData;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(
    alarmOccurrenceReducer,
    initialAlarmOccurrenceState,
  );
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const stopSiren = useRef<(() => void) | null>(null);
  const status = currentAlarmStatus(data.status, state.now);
  const occurrence = state.occurrence;
  const playSound = shouldPlayAlarm(occurrence, soundEnabled);
  useEffect(() => {
    const sync = () => dispatch({ type: "sync", data, now: Date.now() });
    sync();
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
  }, [data]);
  useEffect(
    () => () => {
      stopSiren.current?.();
      void audio.current?.close().catch(() => undefined);
    },
    [],
  );
  useEffect(() => {
    const context = audio.current;
    if (
      !playSound ||
      data.source === "mock" ||
      !context ||
      context.state !== "running"
    )
      return;
    const stop = startAlarmSiren(context);
    stopSiren.current = stop;
    return () => {
      stop();
      if (stopSiren.current === stop) stopSiren.current = null;
    };
  }, [playSound, occurrence?.id, data.source]);

  async function enableSound() {
    if (!window.AudioContext)
      throw new Error("Este navegador não oferece aviso sonoro.");
    if (!audio.current || audio.current.state === "closed")
      audio.current = new AudioContext();
    await audio.current.resume();
    if (audio.current.state !== "running")
      throw new Error("Não foi possível ativar o som. Tente novamente.");
    setSoundEnabled(true);
  }

  return (
    <AlarmMonitorContext.Provider
      value={{
        ...data,
        status,
        occurrence,
        confirmAlarm: (id) => {
          if (occurrence?.id !== id) return;
          stopSiren.current?.();
          dispatch({ type: "confirm", id });
        },
        silenceAlarm: (id) => {
          if (occurrence?.id !== id) return;
          stopSiren.current?.();
          dispatch({ type: "silence", id });
        },
        soundEnabled,
        enableSound,
        disableSound: () => {
          stopSiren.current?.();
          setSoundEnabled(false);
        },
      }}
    >
      {children}
    </AlarmMonitorContext.Provider>
  );
}
