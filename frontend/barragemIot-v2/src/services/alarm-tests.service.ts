import {
  alarmTestConfig,
  alarmTestNormalLevel,
  alarmTestScenarios,
} from "@/mocks/alarm-tests.mock";
import type { AlarmPageData, AlarmTestScenario } from "@/types/alarms";

export const alarmTestService = {
  getScenarios: () => alarmTestScenarios,
  getData(
    scenario: AlarmTestScenario,
    now: number | null = null,
  ): AlarmPageData {
    const active = alarmTestScenarios.find((item) => item.state === scenario);
    const unavailable = scenario === "desatualizado";
    const level = unavailable ? null : (active?.level ?? alarmTestNormalLevel);
    return {
      source: "test",
      error: null,
      config: { ...alarmTestConfig, ativo: scenario !== "desativado" },
      status: {
        idDispositivo: alarmTestConfig.idDispositivo,
        estado: scenario,
        alarmeAtivo: !!active,
        nivelCm: level,
        percentualNivelPct: level,
        idLeitura: now === null ? null : `teste-${now}`,
        recebidoEm:
          now === null
            ? null
            : new Date(now - (unavailable ? 31_000 : 0)).toISOString(),
      },
    };
  },
};
