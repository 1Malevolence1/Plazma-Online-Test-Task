// Запуск: node --test frontend/tests/  (Node.js 18+)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildView, formatMoney, checkData, getState, specCsv, processLog } from "../js/model.js";
import { DEMO_STATES } from "../js/statuses.js";

const order = JSON.parse(readFileSync(new URL("../data/order.json", import.meta.url), "utf8"));

test("учебные данные консистентны (строки, итог, счётчики)", () => {
  assert.deepEqual(checkData(order), []);
});

test("фактическое состояние: 9/10, итог 131 786,00 ₽ = totalKopecks", () => {
  const v = buildView(order, "offer");
  assert.equal(v.matchedCount, 9);
  assert.equal(v.pendingCount, 1);
  assert.equal(v.subtotalKop, 13178600);
  assert.equal(v.subtotalKop, order.totalKopecks);
});

test("форматирование денег без float", () => {
  assert.equal(formatMoney(13178600), "131\u202F786,00\u00A0₽");
  assert.equal(formatMoney(862100), "8\u202F621,00\u00A0₽");
  assert.equal(formatMoney(0), "0,00\u00A0₽");
});

test("во всех состояниях: pending без цен, счётчики сходятся", () => {
  for (const s of DEMO_STATES) {
    const v = buildView(order, s.id);
    for (const it of v.items) if (it.displayStatus === "pending") assert.equal(it.offer, null);
    assert.equal(v.matchedCount + v.pendingCount, 10);
    assert.equal(typeof s.now(v), "string");
    assert.equal(typeof s.next(v), "string");
  }
});

test("счёт доступен только начиная с «Предложение готово»", () => {
  const withInvoice = ["offer", "clarification", "paid", "shipped"];
  for (const s of DEMO_STATES)
    assert.equal(buildView(order, s.id).invoiceAvailable, withInvoice.includes(s.id));
});

test("неизвестный хэш → фактическое состояние (offer)", () => {
  assert.equal(getState("???").id, "offer");
  assert.equal(buildView(order, null).state.id, "offer");
});

test("демо «Идёт подбор»: 5/10, предварительная сумма 60 614,00 ₽", () => {
  const v = buildView(order, "matching");
  assert.equal(v.matchedCount, 5);
  assert.equal(v.subtotalKop, 6061400);
  assert.equal(v.invoiceAvailable, false);
});

test("оплата отделена от обработки: «Оплачено» = подготовка, но подбор 9/10", () => {
  const v = buildView(order, "paid");
  assert.equal(v.payment.id, "paid");
  assert.equal(v.state.step, "preparing");
  assert.equal(v.pendingCount, 1);
});

test("спецификация CSV: BOM, 9 позиций + итог, сумма совпадает со счётом", () => {
  const csv = specCsv(order);
  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines.length, 11);
  assert.ok(csv.includes("131786,00"));
  assert.ok(csv.includes("Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм"));
  assert.ok(!csv.includes("Тройник DN160/110"));
});

test("журнал обработки: только достигнутые этапы, текущий отмечен, пауза видна", () => {
  const paid = processLog(buildView(order, "paid"));
  assert.equal(paid.rows.length, 4);
  assert.equal(paid.rows[3].current, true);
  assert.equal(paid.ahead, "Заявка отгружена");
  const received = processLog(buildView(order, "received"));
  assert.equal(received.rows.length, 1);
  assert.equal(received.rows[0].current, true);
  const clar = processLog(buildView(order, "clarification"));
  assert.equal(clar.paused, true);
  const shipped = processLog(buildView(order, "shipped"));
  assert.equal(shipped.ahead, null);
});

test("фактическое состояние уважает paymentStatus из БД", () => {
  const paidOrder = Object.assign({}, order, { paymentStatus: "paid" });
  assert.equal(buildView(paidOrder, "offer").payment.id, "paid");
  assert.equal(buildView(order, "offer").payment.id, "issued");
});