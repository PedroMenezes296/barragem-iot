import { validate } from 'class-validator';
import { CreateLeituraDto } from './create-leitura.dto.js';

describe('Leitura bruta do sensor resistivo', () => {
  const input = {
    versao: 1,
    idDispositivo: 'arduino-mega-01',
    idLeitura: 'raw-adc-test',
    timestampRtc: '2026-12-14T12:00:00-03:00',
  };

  it.each([0, 731, 1023, undefined, null])('aceita ADC %s', async (resistivoRaw) => {
    const dto = Object.assign(new CreateLeituraDto(), input, { resistivoRaw });
    expect(await validate(dto)).toEqual([]);
  });

  it.each([-1, 1024, 1.5, '731'])('rejeita ADC %s', async (resistivoRaw) => {
    const dto = Object.assign(new CreateLeituraDto(), input, { resistivoRaw });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(['resistivoRaw']);
  });

  it.each([undefined, null])('aceita RTC ausente: %s', async (timestampRtc) => {
    expect(await validate(Object.assign(new CreateLeituraDto(), input, { timestampRtc }))).toEqual([]);
  });

  it.each(['', 'invalido', '2026-12-14T12:00:00'])('rejeita horario informado invalido: %s', async (timestampRtc) => {
    const errors = await validate(Object.assign(new CreateLeituraDto(), input, { timestampRtc }));
    expect(errors.map((error) => error.property)).toEqual(['timestampRtc']);
  });
});
