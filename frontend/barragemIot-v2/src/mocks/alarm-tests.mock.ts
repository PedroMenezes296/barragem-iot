import type { AlarmConfigDto } from "@/generated/api/models";
import type { ActiveAlarmState } from "@/types/alarms";

export const alarmTestConfig: AlarmConfigDto = {
  versao: 2,
  idDispositivo: "SIMULADOR-DE-ALERTAS",
  ativo: true,
  distanciaFundoCm: 120,
  alturaCheioCm: 100,
  secaPct: 20,
  atencaoPct: 80,
  inundacaoPct: 95,
  secaCm: null,
  atencaoCm: null,
  inundacaoCm: null,
  atualizadoEm: null,
  nivelMaximoConfiguravelCm: 118,
};

export const alarmTestScenarios: {
  state: ActiveAlarmState;
  title: string;
  description: string;
  level: number;
  action: string;
}[] = [
  {
    state: "seca",
    title: "Seca",
    description: "Nível baixo, com janela e destaque em laranja.",
    level: 10,
    action: "Disparar seca",
  },
  {
    state: "atencao",
    title: "Atenção",
    description: "Nível elevado, com janela e destaque em âmbar.",
    level: 85,
    action: "Disparar atenção",
  },
  {
    state: "inundacao",
    title: "Inundação",
    description: "Nível crítico, com janela e destaque em vermelho.",
    level: 98,
    action: "Disparar inundação",
  },
];

export const alarmTestNormalLevel = 50;
