import type {
  AlarmOccurrence,
  AlarmPageData,
  ActiveAlarmState,
} from "@/types/alarms";
import { currentAlarmStatus } from "@/utils/alarm-status";

export interface AlarmOccurrenceState {
  now: number;
  deviceId: string | null;
  sequence: number;
  occurrence: AlarmOccurrence | null;
}

export type AlarmOccurrenceAction =
  | { type: "sync"; data: AlarmPageData; now: number }
  | { type: "confirm" | "silence"; id: number };

export const initialAlarmOccurrenceState: AlarmOccurrenceState = {
  now: 0,
  deviceId: null,
  sequence: 0,
  occurrence: null,
};

function isActiveState(state: string): state is ActiveAlarmState {
  return state === "seca" || state === "atencao" || state === "inundacao";
}

export function alarmOccurrenceReducer(
  previous: AlarmOccurrenceState,
  action: AlarmOccurrenceAction,
): AlarmOccurrenceState {
  if (action.type !== "sync") {
    if (!previous.occurrence || previous.occurrence.id !== action.id)
      return previous;
    return {
      ...previous,
      occurrence: {
        ...previous.occurrence,
        confirmed: previous.occurrence.confirmed || action.type === "confirm",
        silenced: true,
      },
    };
  }

  const { data, now } = action;
  const deviceId =
    data.config?.idDispositivo ??
    data.status?.idDispositivo ??
    previous.deviceId;
  const occurrence =
    deviceId === previous.deviceId ? previous.occurrence : null;
  const next = { ...previous, now, deviceId, occurrence };
  if (data.source === "mock" || data.config?.ativo === false)
    return { ...next, occurrence: null };

  const status = currentAlarmStatus(data.status, now);
  // Missing information never proves that the last known alarm has ended.
  if (data.error || !status || status.idDispositivo !== deviceId)
    return {
      ...next,
      occurrence: occurrence ? { ...occurrence, available: false } : null,
    };
  if (status.estado === "desativado") return { ...next, occurrence: null };

  const fresh =
    now > 0 &&
    status.recebidoEm != null &&
    Number.isFinite(Date.parse(status.recebidoEm)) &&
    status.nivelCm != null &&
    Number.isFinite(status.nivelCm) &&
    status.estado !== "desatualizado" &&
    status.estado !== "sem_dados";
  if (!fresh)
    return {
      ...next,
      occurrence: occurrence ? { ...occurrence, available: false } : null,
    };

  if (status.estado === "normal" && !status.alarmeAtivo)
    return { ...next, occurrence: null };
  if (!status.alarmeAtivo || !isActiveState(status.estado))
    return {
      ...next,
      occurrence: occurrence ? { ...occurrence, available: false } : null,
    };

  const activeStatus = { ...status, estado: status.estado };
  if (occurrence?.status.estado === status.estado)
    return {
      ...next,
      occurrence: { ...occurrence, status: activeStatus, available: true },
    };

  return {
    ...next,
    sequence: previous.sequence + 1,
    occurrence: {
      id: previous.sequence + 1,
      status: activeStatus,
      confirmed: false,
      silenced: false,
      available: true,
    },
  };
}

export function shouldPlayAlarm(
  occurrence: AlarmOccurrence | null,
  soundEnabled: boolean,
) {
  return (
    soundEnabled &&
    !!occurrence?.available &&
    !occurrence.confirmed &&
    !occurrence.silenced
  );
}
