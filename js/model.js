// Чистая логика: без DOM. Деньги — целые копейки, форматирование без float.
import { DEMO_STATES, PROCESSING_STEPS, PAYMENT_STEPS } from "./statuses.js";

// 13178600 коп -> "131 786,00 ₽"
export function formatMoney(kop) {
  const neg = kop < 0;
  const a = Math.abs(Math.trunc(kop));
  const rub = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202F");
  const kk = String(a % 100).padStart(2, "0");
  return `${neg ? "\u2212" : ""}${rub},${kk}\u00A0₽`;
}

// "2-3 рабочих дня после оплаты" -> "2–3 дня"; уточнение выносится в одну сноску под таблицей.
export function shortEta(eta) {
  if (!eta) return null;
  const m = String(eta).match(/^(\d+)(?:-(\d+))?\s*рабоч/);
  if (!m) return eta;
  const range = m[2] ? `${m[1]}–${m[2]}` : m[1];
  const n = parseInt(m[2] || m[1], 10);
  const d10 = n % 10, d100 = n % 100;
  const word = (d10 === 1 && d100 !== 11) ? "день"
    : (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) ? "дня" : "дней";
  return `${range} ${word}`;
}

export function getState(id) {
  return DEMO_STATES.find((s) => s.id === id) || DEMO_STATES.find((s) => s.real);
}

export function checkData(order) {
  const problems = [];
  let sum = 0, matched = 0;
  for (const it of order.items) {
    if (it.status === "matched") {
      matched += 1;
      if (it.quantity * it.unitPriceKopecks !== it.lineTotalKopecks)
        problems.push(`Позиция ${it.id}: количество × цена ≠ сумма строки`);
      sum += it.lineTotalKopecks;
    } else if (it.unitPriceKopecks != null || it.lineTotalKopecks != null || it.supplierName != null) {
      problems.push(`Позиция ${it.id}: у неподобранной позиции не должно быть цены/предложения`);
    }
  }
  if (sum !== order.totalKopecks) problems.push("Сумма строк ≠ totalKopecks");
  if (matched !== order.processedCount) problems.push("Число подобранных ≠ processedCount");
  if (order.items.length !== order.totalCount) problems.push("Число строк ≠ totalCount");
  return problems;
}

// Маска состояния: сколько реально подобранных позиций показываем с предложением.
// Цены и сроки не выдумываются — только скрываются, как в исходных данных.
export function buildView(order, stateId) {
  const state = getState(stateId);
  const items = order.items.map((it) => {
    const shown = it.status === "matched" && it.id <= state.matchedVisible;
    return Object.assign({}, it, {
      displayStatus: shown ? "matched" : "pending",
      offer: shown
        ? { name: it.supplierName, sku: it.supplierSku, priceKop: it.unitPriceKopecks,
            totalKop: it.lineTotalKopecks, eta: it.shippingEta, etaShort: shortEta(it.shippingEta) }
        : null,
    });
  });
  const matchedCount = items.filter((i) => i.displayStatus === "matched").length;
  const totalCount = items.length;
  const pendingCount = totalCount - matchedCount;
  const subtotalKop = items.reduce((s, i) => s + (i.offer ? i.offer.totalKop : 0), 0);
  const invoiceAvailable = Boolean(state.invoice && order.invoice);
  // Фактическое состояние берёт оплату из данных (БД), демо-маски — из своей модели.
  const paymentId = state.real && order.paymentStatus === "paid" ? "paid" : state.payment;
  const payMeta = {
    none:   { tone: "muted", text: "Счёт не выставлен" },
    issued: { tone: "warn",  text: "Ожидает оплаты" },
    paid:   { tone: "ok",    text: "Оплачен" },
  }[paymentId];

  const v = {
    state, items, matchedCount, pendingCount, totalCount,
    number: order.number,
    payer: order.payer,
    payerEmail: order.payer.email,
    pendingNames: items.filter((i) => i.displayStatus === "pending")
      .map((i) => `«${i.clientName}»`).join(", "),
    subtotalKop,
    subtotalText: matchedCount ? formatMoney(subtotalKop) : null,
    invoiceAvailable,
    invoiceNumber: order.invoice ? order.invoice.number : null,
    invoiceFile: order.invoice ? "assets/" + order.invoice.filename : null,
    invoiceNote: order.invoice ? order.invoice.note : "",
    payment: Object.assign({ id: paymentId, title: PAYMENT_STEPS.find((p) => p.id === paymentId).title }, payMeta),
    stepIndex: PROCESSING_STEPS.findIndex((s) => s.id === state.step),
    progressPct: Math.round((matchedCount / totalCount) * 100),
    isReal: Boolean(state.real),
  };

  v.totalsLabel = !matchedCount
    ? "Итог"
    : invoiceAvailable
      ? `Итого · ${matchedCount} из ${totalCount} позиций`
      : `Предварительно · ${matchedCount} из ${totalCount} позиций`;
  v.totalsNote = !matchedCount
    ? "Цены появятся после подбора товаров."
    : !invoiceAvailable
      ? "Не все позиции оценены — итог изменится."
      : paymentId === "paid"
        ? "Оставшаяся позиция в подборе — её счёт придёт отдельно."
        : "Оставшаяся позиция ещё в подборе — её стоимость добавится позже.";
  return v;
}

// Журнал обработки: только достигнутые этапы, текущий отмечен; без выдуманных дат.
export function processLog(v) {
  const rows = [];
  for (let i = 0; i <= v.stepIndex; i++) {
    const st = PROCESSING_STEPS[i];
    rows.push({ title: st.title, desc: st.desc, current: i === v.stepIndex });
  }
  const next = PROCESSING_STEPS[v.stepIndex + 1];
  return { rows, paused: Boolean(v.state.paused), ahead: next ? next.title : null };
}

// Спецификация к счёту (CSV, разделитель «;», BOM для Excel). Только реальные подобранные позиции.
function csvMoney(kop) {
  return `${Math.floor(kop / 100)},${String(kop % 100).padStart(2, "0")}`;
}
function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function specCsv(order) {
  const rows = [["№", "Позиция клиента", "Предложение поставщика", "Артикул", "Кол-во", "Ед.", "Цена, руб.", "Сумма, руб.", "Срок отгрузки"]];
  const matched = order.items.filter((i) => i.status === "matched");
  for (const it of matched) {
    rows.push([String(it.id), it.clientName, it.supplierName, it.supplierSku, String(it.quantity), it.unit, csvMoney(it.unitPriceKopecks), csvMoney(it.lineTotalKopecks), it.shippingEta]);
  }
  const total = matched.reduce((s, i) => s + i.lineTotalKopecks, 0);
  rows.push(["", "Итого по подобранным позициям", "", "", "", "", "", csvMoney(total), ""]);
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}