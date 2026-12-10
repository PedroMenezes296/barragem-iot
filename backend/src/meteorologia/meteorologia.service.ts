import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ForecastResponseDto } from './meteorologia.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

const CACHE_MS = 2 * 60 * 60_000;
const RETRY_MS = 60_000;

function dayAt(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

@Injectable()
export class MeteorologiaService {
  private pending?: { key: string; promise: Promise<ForecastResponseDto> };
  private failed?: { key: string; retryAt: number };

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async getForecast(): Promise<ForecastResponseDto> {
    const lat = this.config.get<string>('WEATHER_LATITUDE');
    const lon = this.config.get<string>('WEATHER_LONGITUDE');
    const latitude = Number(lat);
    const longitude = Number(lon);
    const timezone =
      this.config.get<string>('WEATHER_TIMEZONE') ?? 'America/Sao_Paulo';
    const location =
      this.config.get<string>('WEATHER_LOCATION_NAME')?.trim() ||
      'Local do reservatório';
    if (
      !lat?.trim() ||
      !lon?.trim() ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new ServiceUnavailableException(
        'Localização do reservatório ainda não configurada para a previsão.',
      );
    }
    let today: string;
    try {
      today = dayAt(new Date(), timezone);
    } catch {
      throw new ServiceUnavailableException(
        'Fuso horário da previsão inválido.',
      );
    }
    const key = JSON.stringify([
      latitude,
      longitude,
      timezone,
      location,
      today,
    ]);
    if (this.pending?.key === key) return this.pending.promise;
    if (this.failed?.key === key && Date.now() < this.failed.retryAt) {
      throw new ServiceUnavailableException(
        'Previsão temporariamente indisponível.',
      );
    }
    const promise = this.loadForecast(
      key,
      latitude,
      longitude,
      timezone,
      location,
      today,
    )
      .then((value) => {
        this.failed = undefined;
        return value;
      })
      .catch(() => {
        this.failed = { key, retryAt: Date.now() + RETRY_MS };
        throw new ServiceUnavailableException(
          'Previsão temporariamente indisponível.',
        );
      })
      .finally(() => {
        if (this.pending?.key === key) this.pending = undefined;
      });
    this.pending = { key, promise };
    return promise;
  }

  private async loadForecast(
    key: string,
    latitude: number,
    longitude: number,
    timezone: string,
    location: string,
    today: string,
  ): Promise<ForecastResponseDto> {
    let stored = await this.prisma.previsaoMeteorologica.findFirst({
      where: {
        chave: key,
        validoAte: { gt: new Date() },
        consultadoEm: { lte: new Date() },
      },
      orderBy: { consultadoEm: 'desc' },
    });
    if (!stored) {
      const forecast = await this.fetchForecast(
        latitude,
        longitude,
        timezone,
        location,
        today,
      );
      const consultadoEm = new Date(forecast.consultadoEm);
      stored = await this.prisma.previsaoMeteorologica.create({
        data: {
          fonte: forecast.fonte,
          localidade: forecast.localidade,
          fusoHorario: forecast.fusoHorario,
          dias: forecast.dias,
          chave: key,
          latitude,
          longitude,
          consultadoEm,
          validoAte: new Date(consultadoEm.getTime() + CACHE_MS),
        },
      });
    }
    if (dayAt(new Date(), timezone) !== today)
      throw new Error('Forecast day changed');
    return {
      fonte: stored.fonte,
      localidade: stored.localidade,
      fusoHorario: stored.fusoHorario,
      consultadoEm: stored.consultadoEm.toISOString(),
      dias: stored.dias,
    };
  }

  private async fetchForecast(
    latitude: number,
    longitude: number,
    timezone: string,
    location: string,
    today: string,
  ): Promise<ForecastResponseDto> {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      daily: 'precipitation_sum',
      precipitation_unit: 'mm',
      forecast_days: '7',
      timezone,
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Weather HTTP failure');
    const body = (await response.json()) as {
      daily?: { time?: unknown; precipitation_sum?: unknown };
      daily_units?: { precipitation_sum?: unknown };
    };
    const dates = body.daily?.time;
    const values = body.daily?.precipitation_sum;
    if (
      !Array.isArray(dates) ||
      !Array.isArray(values) ||
      dates.length !== 7 ||
      values.length !== 7 ||
      body.daily_units?.precipitation_sum !== 'mm' ||
      dayAt(new Date(), timezone) !== today
    )
      throw new Error('Invalid forecast');
    const start = Date.parse(`${today}T00:00:00Z`);
    const dias = dates.map((date: unknown, i: number) => {
      const expected = new Date(start + i * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const value: unknown = values[i];
      if (
        date !== expected ||
        (value !== null &&
          (typeof value !== 'number' || !Number.isFinite(value) || value < 0))
      )
        throw new Error('Invalid forecast day');
      return { data: expected, precipitacaoMm: value as number | null };
    });
    return {
      fonte: 'Open-Meteo',
      localidade: location,
      fusoHorario: timezone,
      consultadoEm: new Date().toISOString(),
      dias,
    };
  }
}
