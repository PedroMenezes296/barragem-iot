import { calculateResistiveLevel } from './resistive-level.js';
import type { AlarmConfigDto } from './alertas.dto.js';

const config: AlarmConfigDto = {
  versao: 2,
  idDispositivo: 'test-device',
  ativo: false,
  distanciaFundoCm: 15.7,
  alturaCheioCm: 10,
  secaPct: 20,
  atencaoPct: 80,
  inundacaoPct: 95,
  secaCm: null,
  atencaoCm: null,
  inundacaoCm: null,
  atualizadoEm: null,
  nivelMaximoConfiguravelCm: 13.7,
  resistivoTopoFundoCm: 9.6,
  resistivoRawSeco: 100,
  resistivoRawCoberto: 700,
};

describe('Resistivo referenciado ao fundo', () => {
  it.each([
    [250, 6.6, 66],
    [400, 7.6, 76],
    [550, 8.6, 86],
  ])('converte ADC %s em nível %s e percentual %s', (raw, level, percent) => {
    expect(calculateResistiveLevel('test-device', raw, config)).toEqual({
      estadoResistivo: 'na_faixa',
      nivelResistivoCm: level,
      percentualResistivoPct: percent,
    });
  });
  it('aceita calibração decrescente e altura sem referência de cheio', () => {
    expect(
      calculateResistiveLevel('test-device', 400, {
        ...config,
        resistivoRawSeco: 700,
        resistivoRawCoberto: 100,
        alturaCheioCm: null,
      }),
    ).toEqual({
      estadoResistivo: 'na_faixa',
      nivelResistivoCm: 7.6,
      percentualResistivoPct: null,
    });
  });
  it.each([
    [0, 'seco'],
    [100, 'seco'],
    [700, 'faixa_coberta'],
    [1023, 'faixa_coberta'],
    [null, 'sem_dados'],
    [undefined, 'sem_dados'],
    [NaN, 'sem_dados'],
    [400.5, 'sem_dados'],
  ])('não inventa nível exato para %s', (raw, state) => {
    expect(
      calculateResistiveLevel(
        'test-device',
        raw as number | null | undefined,
        config,
      ),
    ).toEqual({
      estadoResistivo: state,
      nivelResistivoCm: null,
      percentualResistivoPct: null,
    });
  });
  it('exige calibração válida e o mesmo dispositivo', () => {
    for (const change of [
      { resistivoTopoFundoCm: null },
      { resistivoTopoFundoCm: 3.99 },
      { resistivoRawSeco: 700 },
    ]) {
      expect(
        calculateResistiveLevel('test-device', 400, { ...config, ...change })
          .estadoResistivo,
      ).toBe('sem_calibracao');
    }
    expect(calculateResistiveLevel('other', 400, config).estadoResistivo).toBe(
      'sem_calibracao',
    );
  });
});
