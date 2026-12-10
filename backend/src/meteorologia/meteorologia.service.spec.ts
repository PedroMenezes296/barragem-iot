import { ConfigService } from '@nestjs/config';
import { MeteorologiaService } from './meteorologia.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createMemoryPersistence } from '../../test/support/persistence-memory.js';

describe('Weather forecast', () => {
  const settings: Record<string, string> = {
    WEATHER_LATITUDE: '-31.33',
    WEATHER_LONGITUDE: '-54.11',
    WEATHER_TIMEZONE: 'America/Sao_Paulo',
    WEATHER_LOCATION_NAME: 'Bagé, Rio Grande do Sul, Brasil',
  };
  let fetchMock: ReturnType<typeof vi.fn>;
  let memory: ReturnType<typeof createMemoryPersistence>;
  const service = (config: Record<string, string | undefined> = settings) =>
    new MeteorologiaService(
      new ConfigService(config),
      memory as unknown as PrismaService,
    );
  const payload = (start = '2026-11-25') => ({
    daily_units: { precipitation_sum: 'mm' },
    daily: {
      time: Array.from({ length: 7 }, (_, i) =>
        new Date(Date.parse(start + 'T00:00:00Z') + i * 86400000)
          .toISOString()
          .slice(0, 10),
      ),
      precipitation_sum: [0, 2.5, null, 4, 5, 6, 7],
    },
  });
  beforeEach(() => {
    memory = createMemoryPersistence();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T15:00:00Z'));
    fetchMock = vi
      .fn()
      .mockImplementation(async () => Response.json(payload()));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('requests seven local days in mm and preserves zero and missing values', async () => {
    const result = await service().getForecast();
    expect(result.dias).toHaveLength(7);
    expect(result.dias[0]).toEqual({ data: '2026-11-25', precipitacaoMm: 0 });
    expect(result.dias[2].precipitacaoMm).toBeNull();
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.origin).toBe('https://api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('-31.33');
    expect(url.searchParams.get('longitude')).toBe('-54.11');
    expect(url.searchParams.get('daily')).toBe('precipitation_sum');
    expect(url.searchParams.get('precipitation_unit')).toBe('mm');
    expect(url.searchParams.get('forecast_days')).toBe('7');
    expect(url.searchParams.get('timezone')).toBe('America/Sao_Paulo');
    expect(result.localidade).toBe('Bagé, Rio Grande do Sul, Brasil');
    expect(result.fusoHorario).toBe('America/Sao_Paulo');
    expect(memory.forecasts[0]).toMatchObject({
      latitude: -31.33,
      longitude: -54.11,
      dias: result.dias,
      consultadoEm: new Date(result.consultadoEm),
      validoAte: new Date('2026-11-25T17:00:00Z'),
    });
  });
  it('coalesces simultaneous requests and expires after two hours', async () => {
    const instance = service();
    await Promise.all([instance.getForecast(), instance.getForecast()]);
    await instance.getForecast();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-11-25T16:59:59Z'));
    await instance.getForecast();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-11-25T17:00:00Z'));
    await instance.getForecast();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(memory.forecasts).toHaveLength(2);
  });

  it('reuses a persisted forecast after restart without a new provider request', async () => {
    const first = await service().getForecast();
    expect(await service().getForecast()).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(memory.forecasts).toHaveLength(1);
  });

  it('uses separate persisted windows after changing coordinates', async () => {
    await service().getForecast();
    await service({ ...settings, WEATHER_LATITUDE: '-30' }).getForecast();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(memory.forecasts).toHaveLength(2);
    expect(memory.forecasts[1].latitude).toBe(-30);
  });

  it('does not fetch or return an unpersisted success when the database is unavailable', async () => {
    vi.spyOn(memory.previsaoMeteorologica, 'findFirst').mockRejectedValueOnce(
      new Error('offline'),
    );
    await expect(service().getForecast()).rejects.toThrow('indisponível');
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(memory.previsaoMeteorologica, 'create').mockRejectedValueOnce(
      new Error('offline'),
    );
    const instance = service();
    await expect(instance.getForecast()).rejects.toThrow('indisponível');
    expect(memory.forecasts).toHaveLength(0);
    await expect(instance.getForecast()).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-11-25T15:01:00Z'));
    await expect(instance.getForecast()).resolves.toHaveProperty('dias');
  });
  it('rolls the window at local midnight even with an unexpired cache', async () => {
    vi.setSystemTime(new Date('2026-11-26T02:59:00Z'));
    const instance = service();
    await instance.getForecast();
    vi.setSystemTime(new Date('2026-11-26T03:00:00Z'));
    fetchMock.mockResolvedValueOnce(Response.json(payload('2026-11-26')));
    expect((await instance.getForecast()).dias[0].data).toBe('2026-11-26');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it.each([
    { WEATHER_LATITUDE: '' },
    { WEATHER_LONGITUDE: '181' },
    { WEATHER_LATITUDE: '-91' },
    { WEATHER_TIMEZONE: 'Invalid/Zone' },
  ])(
    'rejects invalid configuration %o before contacting the provider',
    async (overrides) => {
      await expect(
        service({ ...settings, ...overrides }).getForecast(),
      ).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
  it.each(['missing', 'dates', 'negative', 'unit', 'http', 'timeout'])(
    'does not fabricate data after %s errors and retries after a minute',
    async (scenario) => {
      const body = payload();
      if (scenario === 'missing') body.daily.time.pop();
      if (scenario === 'dates') body.daily.time[0] = '2026-11-24';
      if (scenario === 'negative') body.daily.precipitation_sum[0] = -1;
      if (scenario === 'unit') body.daily_units.precipitation_sum = 'inch';
      if (scenario === 'http')
        fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
      else if (scenario === 'timeout')
        fetchMock.mockRejectedValueOnce(new Error('Timeout'));
      else fetchMock.mockResolvedValueOnce(Response.json(body));
      const instance = service();
      await expect(instance.getForecast()).rejects.toThrow(
        'Previsão temporariamente indisponível.',
      );
      await expect(instance.getForecast()).rejects.toThrow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      vi.setSystemTime(new Date('2026-11-25T15:01:00Z'));
      await expect(instance.getForecast()).resolves.toHaveProperty('dias');
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );
});
