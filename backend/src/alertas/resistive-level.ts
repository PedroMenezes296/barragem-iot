import type { AlarmConfigDto } from './alertas.dto.js';
import { calculatePercentage } from './sensor-level.js';

export const RESISTIVE_RANGE_CM = 4;
export const RESISTIVE_STATES = [
  'sem_calibracao',
  'sem_dados',
  'seco',
  'faixa_coberta',
  'na_faixa',
] as const;
export type ResistiveState = (typeof RESISTIVE_STATES)[number];

type Calibration = Pick<
  AlarmConfigDto,
  'resistivoTopoFundoCm' | 'resistivoRawSeco' | 'resistivoRawCoberto'
>;

export function isValidResistiveCalibration(config: Calibration): boolean {
  const {
    resistivoTopoFundoCm: top,
    resistivoRawSeco: dry,
    resistivoRawCoberto: wet,
  } = config;
  return (
    typeof top === 'number' &&
    Number.isFinite(top) &&
    top >= RESISTIVE_RANGE_CM &&
    typeof dry === 'number' &&
    Number.isInteger(dry) &&
    dry >= 0 &&
    dry <= 1023 &&
    typeof wet === 'number' &&
    Number.isInteger(wet) &&
    wet >= 0 &&
    wet <= 1023 &&
    dry !== wet
  );
}

export function calculateResistiveLevel(
  deviceId: string,
  raw: number | null | undefined,
  config: AlarmConfigDto,
): {
  estadoResistivo: ResistiveState;
  nivelResistivoCm: number | null;
  percentualResistivoPct: number | null;
} {
  const empty = (estadoResistivo: ResistiveState) => ({
    estadoResistivo,
    nivelResistivoCm: null,
    percentualResistivoPct: null,
  });
  if (deviceId !== config.idDispositivo || !isValidResistiveCalibration(config))
    return empty('sem_calibracao');
  if (raw == null || !Number.isInteger(raw) || raw < 0 || raw > 1023)
    return empty('sem_dados');
  const fraction =
    (raw - config.resistivoRawSeco!) /
    (config.resistivoRawCoberto! - config.resistivoRawSeco!);
  // Os extremos só indicam os limites da faixa, não uma altura exata da água.
  if (fraction <= 0) return empty('seco');
  if (fraction >= 1) return empty('faixa_coberta');
  const level = Number(
    (
      config.resistivoTopoFundoCm! -
      RESISTIVE_RANGE_CM +
      fraction * RESISTIVE_RANGE_CM
    ).toFixed(2),
  );
  return {
    estadoResistivo: 'na_faixa',
    nivelResistivoCm: level,
    percentualResistivoPct: calculatePercentage(level, config.alturaCheioCm),
  };
}
