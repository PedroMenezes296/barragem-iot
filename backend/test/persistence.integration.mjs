import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from '../dist/app.module.js';
import { PrismaService } from '../dist/prisma/prisma.service.js';
import { toReading } from '../../frontend/barragemIot-v2/src/services/reading-adapter.ts';
import { toForecast } from '../../frontend/barragemIot-v2/src/services/forecast-adapter.ts';

// O destino configurado fornece só a conexão. Todos os documentos do teste
// ficam em um banco novo, cujo nome é verificado também antes da limpeza.
const testName = `pi5_contract_test_${randomUUID().replaceAll('-', '')}`;
const target = new URL(process.env.DATABASE_URL);
const originalDatabase = target.pathname.slice(1);
assert.notEqual(testName, originalDatabase);
assert.match(testName, /^pi5_contract_test_[a-f0-9]{32}$/);
target.pathname = `/${testName}`;
const prisma = new PrismaService({ datasources: { db: { url: target.href } } });
const directory = await mkdtemp(join(tmpdir(), 'pi5-persistence-'));
const previousFile = process.env.ALARM_CONFIG_FILE;
process.env.ALARM_CONFIG_FILE = join(directory, 'absent-config.json');
const originalFetch = globalThis.fetch;
let weatherRequests = 0;
globalThis.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname !== 'api.open-meteo.com')
    return originalFetch(input, options);
  assert.equal(url.searchParams.get('latitude'), '-31.33');
  assert.equal(url.searchParams.get('longitude'), '-54.11');
  weatherRequests++;
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  return Response.json({
    daily_units: { precipitation_sum: 'mm' },
    daily: {
      time: Array.from({ length: 7 }, (_, index) =>
        new Date(Date.parse(`${today}T00:00:00Z`) + index * 86400000)
          .toISOString()
          .slice(0, 10),
      ),
      precipitation_sum: [0, null, 2.5, 0, 11.4, 3.6, 0],
    },
  });
};
const json = (value) => JSON.parse(JSON.stringify(value));
let app;
async function application() {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  const instance = module.createNestApplication({ logger: false });
  instance.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await instance.listen(0, '127.0.0.1');
  return instance;
}
let url;
async function request(path, body) {
  const response = await fetch(
    `${url}${path}`,
    body
      ? {
          method: path === '/leituras' ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  assert.equal(
    response.status,
    path === '/leituras' && body ? 201 : 200,
    await response.clone().text(),
  );
  return response.json();
}
const settings = {
  idDispositivo: 'contract-test',
  ativo: true,
  distanciaFundoCm: 5.75,
  alturaCheioCm: 3.5,
  secaPct: 20,
  atencaoPct: 80,
  inundacaoPct: 95,
};
let sequence = 0;
const reading = (extra = {}) =>
  request('/leituras', {
    versao: 1,
    idDispositivo: settings.idDispositivo,
    idLeitura: `contract-${++sequence}`,
    timestampRtc: '2000-01-01T00:00:00-03:00',
    distanciaCm: 4,
    umidadePct: 0,
    ...extra,
  });
try {
  await prisma.$connect();
  const oldId = randomUUID().replaceAll('-', '').slice(0, 24);
  await prisma.$runCommandRaw({
    insert: 'leituras',
    documents: [
      {
        _id: { $oid: oldId },
        versao: 1,
        idDispositivo: 'legacy-device',
        idLeitura: 'legacy',
        timestampRtc: '2000-01-01T00:00:00-03:00',
        recebidoEm: { $date: '2020-01-01T00:00:00Z' },
        distanciaCm: null,
        nivelUltrassonicoCm: 1,
        nivelResistivoCm: null,
        umidadePct: 0,
      },
    ],
  });
  app = await application();
  url = await app.getUrl();
  const savedConfig = await request('/alertas/configuracao', settings);
  assert.deepEqual(
    (
      await prisma.configuracaoAlarme.findUniqueOrThrow({
        where: { id: 'reservatorio' },
      })
    ).config,
    savedConfig,
  );

  const { leitura: saved } = await reading();
  const stored = await prisma.leitura.findUniqueOrThrow({
    where: { id: saved.id },
  });
  assert.deepEqual(json(stored), saved);
  assert.equal(saved.percentualNivelPct, 50);
  assert.equal(saved.estadoNaLeitura, 'normal');
  assert.deepEqual(saved.configuracaoCalculo, savedConfig);
  const mapped = toReading(saved);
  assert.equal(mapped.levelPercentagePct, stored.percentualNivelPct);
  assert.equal(mapped.humidityPct, 0);
  assert.equal(mapped.stateAtReading, stored.estadoNaLeitura);
  assert.deepEqual(mapped.calculationConfig, stored.configuracaoCalculo);
  const status = await request('/alertas/estado');
  const {
    id: _id,
    avaliadoEm: evaluatedAt,
    ...statusRecord
  } = await prisma.estadoAlarme.findUniqueOrThrow({
    where: { id: settings.idDispositivo },
  });
  assert.deepEqual(json(statusRecord), status);
  await request('/alertas/estado');
  assert.deepEqual(
    (
      await prisma.estadoAlarme.findUniqueOrThrow({
        where: { id: settings.idDispositivo },
      })
    ).avaliadoEm,
    evaluatedAt,
  );
  await request('/alertas/estado?idDispositivo=other-device');
  assert.deepEqual(
    json(
      (
        await prisma.estadoAlarme.findUniqueOrThrow({
          where: { id: settings.idDispositivo },
        })
      ).recebidoEm,
    ),
    status.recebidoEm,
  );

  const old = (await request('/leituras')).find((row) => row.id === oldId);
  assert.equal(old.percentualNivelPct, null);
  assert.equal(old.estadoNaLeitura, null);
  assert.equal(old.configuracaoCalculo, null);
  await request('/alertas/configuracao', { ...settings, alturaCheioCm: 3 });
  assert.equal((await request('/alertas/estado')).estado, 'sem_dados');
  assert.deepEqual(
    json(await prisma.leitura.findUniqueOrThrow({ where: { id: saved.id } })),
    saved,
  );
  const zero = (await reading({ distanciaCm: 5.75, nivelResistivoCm: null }))
    .leitura;
  assert.equal(zero.percentualNivelPct, 0);
  assert.equal(zero.nivelResistivoCm, null);
  const high = (await reading({ distanciaCm: 2 })).leitura;
  assert.equal(high.percentualNivelPct, 125);
  assert.equal(high.estadoNaLeitura, 'inundacao');

  const forecast = await request('/meteorologia/previsao');
  const firstForecast = await prisma.previsaoMeteorologica.findFirstOrThrow();
  assert.deepEqual(firstForecast.dias, forecast.dias);
  assert.deepEqual(
    toForecast(forecast).days.map((day) => day.precipitationMm),
    [0, null, 2.5, 0, 11.4, 3.6, 0],
  );
  assert.equal(
    firstForecast.validoAte.getTime() - firstForecast.consultadoEm.getTime(),
    7200000,
  );
  await app.close();
  app = undefined;
  app = await application();
  url = await app.getUrl();
  assert.equal((await request('/alertas/configuracao')).alturaCheioCm, 3);
  assert.deepEqual(await request('/meteorologia/previsao'), forecast);
  assert.equal(weatherRequests, 1);
  await prisma.previsaoMeteorologica.update({
    where: { id: firstForecast.id },
    data: { validoAte: new Date(0) },
  });
  await request('/meteorologia/previsao');
  assert.equal(weatherRequests, 2);
  assert.equal(await prisma.previsaoMeteorologica.count(), 2);
  assert.equal(await prisma.leitura.count(), 4);
  console.log(
    'MongoDB isolado: HTTP, documentos e adaptadores iguais; legado, snapshots, zeros, nulos, >100%, estados, reinício e histórico meteorológico: OK.',
  );
} finally {
  globalThis.fetch = originalFetch;
  if (app) await app.close();
  assert.equal(new URL(target.href).pathname, `/${testName}`);
  assert.match(testName, /^pi5_contract_test_[a-f0-9]{32}$/);
  assert.notEqual(testName, originalDatabase);
  await prisma.$runCommandRaw({ dropDatabase: 1 });
  await prisma.$disconnect();
  if (previousFile === undefined) delete process.env.ALARM_CONFIG_FILE;
  else process.env.ALARM_CONFIG_FILE = previousFile;
  assert.equal(resolve(dirname(directory)), resolve(tmpdir()));
  await rm(directory, { recursive: true, force: true });
}
