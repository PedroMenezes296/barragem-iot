import assert from "node:assert/strict";
import {
  parseAlarmDraft,
  convertLegacyLimits,
} from "../src/utils/alarm-form.ts";
import { currentAlarmStatus } from "../src/utils/alarm-status.ts";
import {
  alarmOccurrenceReducer,
  initialAlarmOccurrenceState,
  shouldPlayAlarm,
} from "../src/utils/alarm-occurrence.ts";
import { startAlarmSiren } from "../src/lib/alarm-siren.ts";
import { alarmTestService } from "../src/services/alarm-tests.service.ts";
const draft = {
  deviceId: "arduino-mega-01",
  enabled: true,
  reference: "5,75",
  full: "3,50",
  dry: "20",
  attention: "80",
  flood: "95",
};
assert.deepEqual(parseAlarmDraft(draft), {
  idDispositivo: "arduino-mega-01",
  ativo: true,
  distanciaFundoCm: 5.75,
  alturaCheioCm: 3.5,
  secaPct: 20,
  atencaoPct: 80,
  inundacaoPct: 95,
});
for (const change of [
  { dry: "" },
  { dry: "-1" },
  { flood: "100,01" },
  { attention: "95" },
  { flood: "NaN" },
  { attention: "1e2" },
  { deviceId: "" },
  { reference: "" },
  { reference: "2" },
  { reference: "400,01" },
  { reference: "5,123" },
  { reference: "3" },
  { full: "" },
  { full: "0" },
  { full: "3,76" },
])
  assert.throws(() => parseAlarmDraft({ ...draft, ...change }));
assert.equal(
  parseAlarmDraft({ ...draft, reference: "10,2", full: "8,2" }).alturaCheioCm,
  8.2,
);
const old = { secaCm: 0.5, atencaoCm: 2.5, inundacaoCm: 3.5 };
assert.deepEqual(convertLegacyLimits("3,5", old), {
  dry: "14.29",
  attention: "71.43",
  flood: "100",
});
assert.deepEqual(convertLegacyLimits("5", old), {
  dry: "10",
  attention: "50",
  flood: "70",
});
assert.throws(() => convertLegacyLimits("3", old));
assert.throws(() => convertLegacyLimits("", old));
assert.throws(() =>
  convertLegacyLimits("100", {
    secaCm: 0.001,
    atencaoCm: 0.002,
    inundacaoCm: 1,
  }),
);
const now = Date.now();
const fresh = {
  idDispositivo: "arduino-mega-01",
  estado: "seca",
  alarmeAtivo: true,
  nivelCm: 0,
  percentualNivelPct: 0,
  idLeitura: "test",
  recebidoEm: new Date(now).toISOString(),
};
assert.equal(currentAlarmStatus(fresh, now).nivelCm, 0);
assert.equal(currentAlarmStatus(fresh, now + 30_001).alarmeAtivo, false);
assert.equal(currentAlarmStatus(fresh, now + 30_001).estado, "desatualizado");
assert.equal(currentAlarmStatus(fresh, now + 30_001).percentualNivelPct, null);
assert.equal(
  currentAlarmStatus(
    {
      ...fresh,
      estado: "desativado",
      alarmeAtivo: false,
      percentualNivelPct: 80,
    },
    now,
  ).percentualNivelPct,
  80,
);
assert.equal(
  currentAlarmStatus(
    { ...fresh, estado: "desativado", alarmeAtivo: false },
    now + 30_001,
  ).percentualNivelPct,
  null,
);
assert.equal(currentAlarmStatus(null, now), null);
console.log(
  "Alarmes percentuais: referências, limites, conversão legada, zero e expiração: OK.",
);

const alarmData = {
  source: "api",
  error: null,
  config: { idDispositivo: fresh.idDispositivo, ativo: true },
  status: fresh,
};
const sync = (state, data = alarmData, clock = now) =>
  alarmOccurrenceReducer(state, { type: "sync", data, now: clock });
for (const scenario of alarmTestService.getScenarios()) {
  const preview = alarmTestService.getData(scenario.state, now);
  assert.equal(preview.source, "test");
  assert.equal(
    sync(initialAlarmOccurrenceState, preview).occurrence.status.estado,
    scenario.state,
  );
}
const withStatus = (change) => ({
  ...alarmData,
  status: { ...fresh, ...change },
});
let state = sync(initialAlarmOccurrenceState);
assert.equal(state.occurrence.status.estado, "seca");
assert.equal(state.occurrence.status.nivelCm, 0);
assert.equal(state.occurrence.confirmed, false);
assert.equal(shouldPlayAlarm(state.occurrence, false), false);
assert.equal(shouldPlayAlarm(state.occurrence, true), true);
const firstId = state.occurrence.id;
state = alarmOccurrenceReducer(state, { type: "silence", id: firstId });
assert.equal(state.occurrence.confirmed, false);
assert.equal(shouldPlayAlarm(state.occurrence, true), false);
state = alarmOccurrenceReducer(state, { type: "confirm", id: firstId });
assert.equal(state.occurrence.confirmed, true);
state = sync(
  state,
  withStatus({ idLeitura: "next", nivelCm: 1, percentualNivelPct: 10 }),
);
assert.equal(state.occurrence.id, firstId);
assert.equal(state.occurrence.confirmed, true);
assert.equal(state.occurrence.status.nivelCm, 1);
assert.equal(shouldPlayAlarm(state.occurrence, true), false);

state = sync(state, alarmData, now + 30_001);
assert.equal(state.occurrence.available, false);
assert.equal(state.occurrence.confirmed, true);
assert.equal(
  state.occurrence.status.nivelCm,
  1,
  "Preserves the last valid snapshot, not a stale incoming value",
);
state = sync(state, {
  ...alarmData,
  status: null,
  config: null,
  error: "API indisponível",
});
assert.equal(state.occurrence.id, firstId);
assert.equal(state.occurrence.available, false);
state = sync(
  state,
  withStatus({ estado: "sem_dados", alarmeAtivo: false, nivelCm: null }),
);
assert.equal(state.occurrence.id, firstId);
state = sync(state);
assert.equal(state.occurrence.available, true);
assert.equal(
  state.occurrence.confirmed,
  true,
  "Recovery of the same alarm keeps acknowledgement",
);

state = sync(
  state,
  withStatus({ estado: "inundacao", nivelCm: 11, percentualNivelPct: 110 }),
);
const floodId = state.occurrence.id;
assert.notEqual(floodId, firstId);
assert.equal(state.occurrence.confirmed, false);
assert.equal(state.occurrence.status.percentualNivelPct, 110);
assert.equal(shouldPlayAlarm(state.occurrence, true), true);
assert.equal(
  alarmOccurrenceReducer(state, { type: "confirm", id: firstId }),
  state,
  "An old dialog cannot acknowledge a newer occurrence",
);
state = sync(state, alarmData, now + 30_001);
assert.equal(shouldPlayAlarm(state.occurrence, true), false);
assert.equal(state.occurrence.id, floodId);
state = sync(
  state,
  withStatus({ estado: "atencao", nivelCm: 8, percentualNivelPct: 80 }),
);
assert.equal(state.occurrence.status.estado, "atencao");
assert.equal(
  state.occurrence.confirmed,
  false,
  "A change to a lower alarm level also needs acknowledgement",
);

const normalData = withStatus({ estado: "normal", alarmeAtivo: false });
const beforeNormal = state;
state = sync(state, normalData, now + 30_001);
assert.equal(
  state.occurrence.id,
  beforeNormal.occurrence.id,
  "Stale normal data cannot clear an alarm",
);
state = sync(state, normalData);
assert.equal(state.occurrence, null);
state = sync(state);
assert.ok(state.occurrence.id > floodId);
assert.equal(
  state.occurrence.confirmed,
  false,
  "A recurrence after normal requires acknowledgement",
);
assert.equal(
  sync(initialAlarmOccurrenceState).occurrence.confirmed,
  false,
  "Reloading requires acknowledgement again",
);

const disabledConfig = {
  ...alarmData,
  config: { ...alarmData.config, ativo: false },
  error: "Estado indisponível",
  status: null,
};
assert.equal(sync(state, disabledConfig).occurrence, null);
assert.equal(
  sync(state, withStatus({ estado: "desativado", alarmeAtivo: false }))
    .occurrence,
  null,
);
assert.equal(sync(state, { ...alarmData, source: "mock" }).occurrence, null);
assert.equal(
  sync(state, {
    ...alarmData,
    config: { ...alarmData.config, idDispositivo: "another-device" },
  }).occurrence,
  null,
);
for (const change of [
  { recebidoEm: new Date(now - 30_001).toISOString() },
  { recebidoEm: new Date(now + 5001).toISOString() },
  { recebidoEm: "invalid" },
  { recebidoEm: null },
  { nivelCm: null },
  { nivelCm: NaN },
  { estado: "sem_dados", alarmeAtivo: false },
])
  assert.equal(
    sync(initialAlarmOccurrenceState, withStatus(change)).occurrence,
    null,
  );
console.log(
  "Ocorrências: confirmação, silêncio, repetição, recorrência, recuperação, falhas e dados desatualizados: OK.",
);

const nodes = [];
const parameter = () => ({
  value: 0,
  calls: [],
  setValueAtTime(...args) {
    this.calls.push(["set", ...args]);
  },
  linearRampToValueAtTime(...args) {
    this.calls.push(["ramp", ...args]);
  },
  cancelScheduledValues(...args) {
    this.calls.push(["cancel", ...args]);
  },
});
const node = () => {
  const result = {
    frequency: parameter(),
    gain: parameter(),
    connections: [],
    starts: 0,
    stops: [],
    disconnected: false,
    connect(target) {
      this.connections.push(target);
    },
    disconnect() {
      this.disconnected = true;
    },
    start() {
      this.starts++;
    },
    stop(at) {
      this.stops.push(at);
    },
  };
  nodes.push(result);
  return result;
};
const context = {
  currentTime: 10,
  state: "running",
  destination: {},
  createOscillator: node,
  createGain: node,
};
const stopSiren = startAlarmSiren(context);
const [carrier, modulation, depth, volume] = nodes;
assert.equal(carrier.frequency.value - depth.gain.value, 650);
assert.equal(carrier.frequency.value + depth.gain.value, 1100);
assert.equal(modulation.frequency.value, 1 / 1.6);
assert.equal(carrier.starts, 1);
assert.equal(modulation.starts, 1);
assert.deepEqual(depth.connections, [carrier.frequency]);
assert.deepEqual(volume.gain.calls, [
  ["set", 0, 10],
  ["ramp", 0.12, 10.1],
]);
stopSiren();
stopSiren();
assert.deepEqual(carrier.stops, [10.1], "Stopping twice cannot stack stops");
assert.deepEqual(modulation.stops, [10.1]);
carrier.onended();
assert.ok(nodes.every((item) => item.disconnected));
const stopOnClose = startAlarmSiren(context);
context.state = "closed";
stopOnClose();
assert.ok(nodes.every((item) => item.disconnected));
console.log(
  "Sirene: modulação contínua, volume gradual, parada idempotente e liberação dos nós: OK.",
);
