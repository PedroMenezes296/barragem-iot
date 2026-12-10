import type { AlarmConfigDto, AlarmStatusDto } from "@/generated/api/models";

export interface AlarmPageData {
  config: AlarmConfigDto | null;
  status: AlarmStatusDto | null;
  error: string | null;
  source: "api" | "mock" | "test";
}

export type ActiveAlarmState = "seca" | "atencao" | "inundacao";

export type AlarmTestScenario =
  ActiveAlarmState | "normal" | "desatualizado" | "desativado";

export interface AlarmOccurrence {
  id: number;
  status: AlarmStatusDto & { estado: ActiveAlarmState };
  confirmed: boolean;
  silenced: boolean;
  available: boolean;
}
