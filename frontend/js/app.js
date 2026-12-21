// Представление. Данные читаются один раз: /api/order (бекенд) или data/order.json (фолбэк).
// Демо-состояния — клиентские маски над реальным заказом; повторных запросов на переключение нет.
import { DEMO_STATES, PROCESSING_STEPS } from "./statuses.js";
import { buildView, formatMoney, checkData, specCsv, processLog } from "./model.js";
import { API_KEY, API_KEY_HEADER } from "./config.js";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

const ICONS = {
  check: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  download: '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 2v8m0 0 3-3M8 10 5 7M3 13h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 3v5a3 3 0 0 0 3 3h7m0 0-3-3m3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  doc: '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M4 1.5h5.5L13 5v9.5H4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.5 1.5V5H13M6 8h4M6 10.5h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  id: '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="1.5" y="3" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="7" r="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 10.5c.4-1 1.2-1.5 2-1.5s1.6.5 2 1.5M9 6.5h3.5M9 9h3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  copy: '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  csv: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 1.5h5.5L13 5v9.5H4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.5 1.5V5H13M6 8h4M6 10.5h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  print: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6V2h8v4M4 12H2.5V6h11v6H12M4 9.5h8V14H4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  clock: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.3 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  box: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M5 8.5 12 4.5l7 4v7l-7 4-7-4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 8.5l7 4 7-4M12 12.5v7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
};

let order = null;
let view = null;
let itemFilter = "all";
let refocusSwitch = false;
let toastTimer = null;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

async function loadOrder() {
  try {
    const r = await fetch("api/order", { headers: { [API_KEY_HEADER]: API_KEY } });
    if (r.ok) return await r.json();
    // Иначе 401 из-за ключа неотличим от «бекенда нет»: страница молча покажет статику.
    console.warn(`GET api/order -> ${r.status}, показаны статические данные из data/order.json`);
  } catch (e) { /* бекенда нет — статический фолбэк */ }
  const r = await fetch("data/order.json");
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

function stateSwitcher(v) {
  return `
    <span class="status-switch">
      <label class="switch-label" for="stateSelect">Состояние заявки</label>
      <select id="stateSelect" title="Переключить состояние заявки">
        ${DEMO_STATES.map((s) => `<option value="${s.id}"${s.id === v.state.id ? " selected" : ""}>${esc(s.chip)}${s.real ? " (фактическое)" : ""}</option>`).join("")}
      </select>
    </span>`;
}

function invoiceBar(v) {
  const reqBtn = `<button class="btn btn-ghost" id="reqBtn">${ICONS.id}<span>Реквизиты</span></button>`;
  if (!v.invoiceAvailable) {
    return `
      <div class="invoice-bar invoice-bar--empty">
        <span class="invoice-empty-text">${ICONS.doc}<span>Счёт появится после подбора предложений.</span></span>
        ${reqBtn}
      </div>`;
  }
  const payBadge = v.payment.id === "paid"
    ? '<span class="badge b-ok">Оплачен</span>'
    : '<span class="badge b-warn">Ожидает оплаты</span>';
  return `
    <div class="invoice-bar">
      <div class="invoice-main">
        ${ICONS.doc}
        <div class="invoice-text">
          <span class="invoice-num">Счёт ${esc(v.invoiceNumber)}
            <button class="copy-btn" id="copyInv" title="Скопировать номер счёта" aria-label="Скопировать номер счёта">${ICONS.copy}</button>
          </span>
          <span class="invoice-sum">${v.subtotalText} <small>· ${v.matchedCount} позиций</small></span>
        </div>
        ${payBadge}
        <a class="btn btn-primary" href="${v.invoiceFile}" download="Счёт-${esc(v.invoiceNumber)}.pdf" title="Учебный счёт — не для реальных платежей">${ICONS.download}<span>Скачать PDF</span></a>
      </div>
      ${reqBtn}
    </div>`;
}

function processJournal(v) {
  const log = processLog(v);
  const rows = log.rows.map((r) => `
    <li class="log-row${r.current ? " log-current" : ""}">
      <span class="log-dot">${r.current ? "" : ICONS.check}</span>
      <div><strong>${esc(r.title)}</strong><span>${esc(r.desc)}</span></div>
    </li>`).join("");
  const paused = log.paused ? '<p class="log-paused">Обработка приостановлена до ответа покупателя.</p>' : "";
  const ahead = log.ahead ? `<p class="log-ahead">Впереди: ${esc(log.ahead)}.</p>` : "";
  return `
    <details class="log">
      <summary>История обработки</summary>
      <ol class="log-list">${rows}</ol>
      ${paused}${ahead}
    </details>`;
}

function renderStatus(v) {
  const s = v.state;
  const toneClass = s.tone === "warning" ? " status--warning" : s.tone === "success" ? " status--success" : "";
  const steps = PROCESSING_STEPS.map((st, i) => {
    const isDone = i < v.stepIndex;
    const isCur = i === v.stepIndex;
    const cls = isDone ? "done" : isCur ? "current" + (s.paused ? " warn" : "") : "todo";
    const dot = isDone ? ICONS.check : isCur ? '<span class="dot-core"></span>' : String(i + 1);
    return `<li class="step ${cls}"${isCur ? ' aria-current="step"' : ""} title="${esc(st.title)}">
      <span class="step-dot">${dot}</span><span class="step-label">${esc(st.short)}</span></li>`;
  }).join("");
  const el = $("#status");
  el.className = "card status" + toneClass;
  el.innerHTML = `
    <div class="status-top">
      <span class="overline">Текущий статус</span>
      ${stateSwitcher(v)}
    </div>
    <h1>${esc(s.title)}</h1>
    <p class="lead">${esc(s.now(v))}</p>
    <ol class="stepper">${steps}</ol>
    <div class="progress-row"><span>Подбор позиций</span><span class="progress-value">${v.matchedCount} из ${v.totalCount}</span></div>
    <div class="bar" role="progressbar" aria-label="Подбор позиций" aria-valuemin="0" aria-valuemax="${v.totalCount}" aria-valuenow="${v.matchedCount}">
      <span style="width:${v.progressPct}%"></span>
    </div>
    ${invoiceBar(v)}
    <p class="next">${esc(s.next(v))}</p>
    ${processJournal(v)}`;
  $("#stateSelect").addEventListener("change", (e) => {
    refocusSwitch = true;
    location.hash = "state=" + e.target.value;
  });
  $("#printHead").textContent = `Заявка №${v.number} · ${esc(v.payer.name)} · Статус: ${esc(s.title)}`;
}

function rowHidden(it) {
  if (itemFilter === "matched") return it.displayStatus !== "matched";
  if (itemFilter === "pending") return it.displayStatus !== "pending";
  return false;
}

function itemRow(it) {
  const pending = it.displayStatus === "pending";
  const offer = pending
    ? '<div class="offer offer-pending"><span class="badge b-warn">В подборе</span><span>Предложение поставщика ещё готовится</span></div>'
    : `<div class="offer">${ICONS.arrow}<span><span class="offer-prefix">Предложено:</span> ${esc(it.offer.name)} <span class="sku">${esc(it.offer.sku)}</span></span></div>`;
  return `<tr class="${pending ? "row-pending" : ""}${rowHidden(it) ? " row-hide" : ""}">
    <td class="col-num" data-th="№">${it.id}</td>
    <td class="col-name"><div class="client">${esc(it.clientName)}</div>${offer}</td>
    <td class="col-qty" data-th="Количество">${it.quantity} ${esc(it.unit)}</td>
    <td class="col-money" data-th="Цена за ед.">${pending ? "—" : formatMoney(it.offer.priceKop)}</td>
    <td class="col-money strong" data-th="Сумма">${pending ? "—" : formatMoney(it.offer.totalKop)}</td>
    <td class="col-eta" data-th="Отгрузка">${pending ? '<span class="muted">—</span>' : esc(it.offer.etaShort)}</td>
  </tr>`;
}

function renderItems(v) {
  const chip = (id, label, count) =>
    `<button class="fchip" data-filter="${id}" aria-pressed="${itemFilter === id}">${label} <span>${count}</span></button>`;
  const visible = v.items.filter((it) => !rowHidden(it));
  const emptyTitle = itemFilter === "matched" ? "Пока нет подобранных позиций" : "Нет позиций с таким статусом";
  const emptyText = itemFilter === "matched" ? "Предложения появятся по мере подбора товаров." : "Попробуйте другой фильтр.";
  const emptyRow = visible.length === 0
    ? `<tr class="empty-row screen-only"><td colspan="6"><div class="empty-state">${ICONS.box}<strong>${emptyTitle}</strong><span>${emptyText}</span></div></td></tr>`
    : "";
  const shown = itemFilter !== "all" ? `<p class="shown-count">Показано ${visible.length} из ${v.totalCount}</p>` : "";
  $("#items").innerHTML = `
    <div class="status-top">
      <h2>Позиции заявки</h2>
      <span class="badge ${v.pendingCount ? "b-info" : "b-ok"}">${v.matchedCount} из ${v.totalCount} подобрано</span>
    </div>
    <div class="items-toolbar">
      <div class="filter-chips" role="group" aria-label="Фильтр позиций">
        ${chip("all", "Все", v.totalCount)}
        ${chip("matched", "Подобрано", v.matchedCount)}
        ${chip("pending", "В подборе", v.pendingCount)}
      </div>
      <div class="items-actions">
        <button class="btn btn-ghost btn-sm" id="csvBtn" title="Скачать спецификацию подобранных позиций (CSV)">${ICONS.csv}<span>Спецификация CSV</span></button>
        <button class="btn btn-ghost btn-sm" id="printBtn" title="Распечатать сводку заявки">${ICONS.print}<span>Печать</span></button>
      </div>
    </div>
    ${shown}
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th scope="col">№</th><th scope="col">Ваша позиция → предложение поставщика</th>
          <th scope="col">Кол-во</th><th scope="col" class="col-money">Цена за ед.</th>
          <th scope="col" class="col-money">Сумма</th><th scope="col">Отгрузка</th>
        </tr></thead>
        <tbody>${v.items.map(itemRow).join("")}${emptyRow}</tbody>
      </table>
    </div>
    <div class="table-legend" aria-label="Пояснения к таблице">
      <div class="legend-row"><span class="legend-mark mark-warn"></span><span><strong>«В подборе»</strong> — цена и срок появятся позже; позиция пока не входит в итог.</span></div>
      <div class="legend-row"><span class="legend-mark">${ICONS.clock}</span><span>Отгрузка — рабочие дни после оплаты.</span></div>
    </div>
    <div class="totals">
      <div>
        <div class="totals-label">${esc(v.totalsLabel)}</div>
        <p class="fine">${esc(v.totalsNote)}</p>
      </div>
      <div class="totals-sum">${v.subtotalText || "—"}</div>
    </div>`;
}

function fillRequisites() {
  const p = order.payer;
  const dl = `
    <dl class="payer">
      <dt>Покупатель</dt><dd>${esc(p.name)}</dd>
      <dt>ИНН / КПП</dt><dd>${esc(p.inn)} / ${esc(p.kpp)}</dd>
      <dt>Адрес</dt><dd>${esc(p.address)}</dd>
      <dt>E-mail</dt><dd><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></dd>
    </dl>
    <p class="fine">${esc(p.note)}</p>`;
  $("#reqBody").innerHTML = dl;
  $("#printReq").innerHTML = `<h2>Реквизиты покупателя</h2>${dl}`;
}

function openDialog(d) {
  if (typeof d.showModal === "function") d.showModal();
  else { d.classList.add("req-dialog--fallback"); d.setAttribute("open", ""); }
}
function closeDialog(d) {
  if (typeof d.close === "function" && d.open) d.close();
  else d.removeAttribute("open");
  d.classList.remove("req-dialog--fallback");
}

function downloadSpec() {
  const blob = new Blob([specCsv(order)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Спецификация-${order.number}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Спецификация сохранена (CSV)");
}

function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); done(); } catch (e) { /* нет доступа к буферу */ }
  document.body.removeChild(ta);
}
function copyText(text, msg) {
  if (!text) return;
  const done = () => toast(msg);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}

function stateFromHash() {
  return new URLSearchParams(location.hash.slice(1)).get("state");
}

async function init() {
  try {
    order = await loadOrder();
  } catch (e) {
    $("#status").className = "card status status--warning";
    $("#status").innerHTML = `
      <h1>Не удалось загрузить данные заявки</h1>
      <p class="lead">Откройте сайт через локальный веб-сервер (см. README: <code>python3 -m http.server 8000</code> или Docker),
      а не как файл с диска: браузер блокирует загрузку данных по протоколу file://.</p>`;
    return;
  }
  const problems = checkData(order);
  if (problems.length) console.warn("Проверка учебных данных:", problems);

  fillRequisites();
  document.querySelectorAll(".req-dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d) closeDialog(d); });
  });

  const render = () => {
    view = buildView(order, stateFromHash());
    document.title = `Заявка №${view.number} — кабинет покупателя`;
    $("#orderChip").textContent = `Заявка №${view.number}`;
    renderStatus(view);
    renderItems(view);
    if (refocusSwitch) {
      const sel = $("#stateSelect");
      if (sel) sel.focus({ preventScroll: true });
      refocusSwitch = false;
    }
    const main = document.querySelector("main");
    main.style.animation = "none";
    void main.offsetWidth;
    main.style.animation = "";
  };
  window.addEventListener("hashchange", render);
  render();
}

document.addEventListener("click", (e) => {
  const f = e.target.closest("[data-filter]");
  if (f) { itemFilter = f.dataset.filter; if (view) renderItems(view); return; }
  if (e.target.closest("#csvBtn")) { downloadSpec(); return; }
  if (e.target.closest("#printBtn")) { window.print(); return; }
  if (e.target.closest("#copyInv")) { copyText(view && view.invoiceNumber, "Номер счёта скопирован"); return; }
  if (e.target.closest("#shareBtn")) { copyText(location.href, "Ссылка на заявку скопирована"); return; }
  if (e.target.closest("#helpBtn")) { openDialog($("#helpDialog")); return; }
  if (e.target.closest("#reqBtn")) { openDialog($("#reqDialog")); return; }
  const closer = e.target.closest("[data-close]");
  if (closer) closeDialog(document.getElementById(closer.dataset.close));
});

init();