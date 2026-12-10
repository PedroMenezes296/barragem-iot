import type { ActiveAlarmState } from "@/types/alarms";

export const ALARM_PRESENTATION: Record<
  ActiveAlarmState,
  { color: string; background: string; description: string }
> = {
  atencao: {
    color: "#EBAE51",
    background: "#2B2414",
    description: "O nível da água está na faixa de atenção configurada.",
  },
  seca: {
    color: "#F2944B",
    background: "#2F1E12",
    description: "O nível da água está na faixa de seca configurada.",
  },
  inundacao: {
    color: "#E56B72",
    background: "#30171D",
    description: "O nível da água está na faixa de inundação configurada.",
  },
};

export const ALARM_ICON_SX = {
  animation: "alarmIconPulse 2s ease-in-out infinite",
  "@keyframes alarmIconPulse": {
    "0%, 100%": { opacity: 1 },
    "50%": { opacity: 0.55 },
  },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};
