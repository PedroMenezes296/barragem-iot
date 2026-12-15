import assert from "node:assert/strict";
import { waitForResistiveCapture } from "../src/utils/resistive-calibration.ts";
import { parseAlarmDraft } from "../src/utils/alarm-form.ts";
import { toReading } from "../src/services/reading-adapter.ts";

const baseTime = Date.parse("2026-12-14T15:00:00Z");
const row = (id, time, raw, device = "arduino-mega-01") => ({
  idLeitura: id,
  recebidoEm: new Date(time).toISOString(),
  resistivoRaw: raw,
  idDispositivo: device,
});
async function captureSequence(sequence) {
  let time = baseTime;
  let calls = 0;
  return waitForResistiveCapture(
    "arduino-mega-01",
    async () => sequence[Math.min(calls++, sequence.length - 1)],
    () => time,
    async (ms) => {
      time += ms;
    },
  );
}
const before = row("before", baseTime - 1000, 483);
const fresh = row("after", baseTime + 2000, 0);
const capture = await captureSequence([
  [before],
  [before, row("other-device", baseTime + 1000, 800, "other")],
  [fresh, before],
]);
assert.deepEqual(capture, fresh); // Zero é uma leitura real válida.
await assert.rejects(() => captureSequence([[before]]), /15 segundos/);
await assert.rejects(
  () =>
    captureSequence([
      [before],
      [row("missing", baseTime + 1000, null), before],
    ]),
  /não contém/,
);
await assert.rejects(
  () => captureSequence([[before], [row("invalid", baseTime + 1000, 1024)]]),
  /não contém/,
);
await assert.rejects(
  () => captureSequence([[before], [row("older", baseTime - 2000, 700)]]),
  /15 segundos/,
);
await assert.rejects(
  () =>
    waitForResistiveCapture("", async () => {
      throw new Error("Não deve consultar");
    }),
  /dispositivo válido/,
);
await assert.rejects(
  () =>
    waitForResistiveCapture("arduino-mega-01", async () => {
      throw new Error("API indisponível");
    }),
  /API indisponível/,
);

const draft = {
  deviceId: "arduino-mega-01",
  enabled: false,
  reference: "15,70",
  full: "10",
  dry: "20",
  attention: "80",
  flood: "95",
  resistive: { enabled: true, top: "9,60", dry: 0, wet: 700 },
};
assert.equal(parseAlarmDraft(draft).resistivoTopoFundoCm, 9.6);
assert.equal(parseAlarmDraft(draft).resistivoRawSeco, 0);
for (const change of [
  { top: "3,99" },
  { dry: null },
  { wet: null },
  { dry: 700 },
  { wet: 1024 },
  { top: "" },
]) {
  assert.throws(() =>
    parseAlarmDraft({ ...draft, resistive: { ...draft.resistive, ...change } }),
  );
}
assert.throws(() => parseAlarmDraft({ ...draft, full: "" }));
assert.equal(
  parseAlarmDraft({
    ...draft,
    resistive: { ...draft.resistive, enabled: false },
  }).resistivoRawSeco,
  null,
);

const reading = {
  ...fresh,
  timestampRtc: fresh.recebidoEm,
  nivelResistivoCm: 7.6,
  estadoResistivo: "na_faixa",
  percentualResistivoPct: 76,
};
assert.equal(toReading(reading).resistiveLevelCm, 7.6);
assert.equal(toReading(reading).resistivePercentagePct, 76);
for (const state of [
  "seco",
  "faixa_coberta",
  "sem_calibracao",
  "sem_dados",
  null,
  undefined,
]) {
  assert.equal(
    toReading({ ...reading, estadoResistivo: state }).resistiveLevelCm,
    null,
  );
}
console.log(
  "Resistivo: calibração, captura de nova leitura, dispositivo, zero, timeout, falhas e referência histórica: OK.",
);
