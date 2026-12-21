// Модель статусов: обработка и оплата — раздельные треки.
// Тексты короткие: одно предложение «что происходит», одно «что дальше».

export const PROCESSING_STEPS = [
  { id: "received",  short: "Получена",       title: "Заявка получена",   desc: "Заявка зарегистрирована в учётной системе." },
  { id: "matching",  short: "Подбор товаров", title: "Подбираем товары",  desc: "Менеджер подбирает товары поставщиков под позиции заявки." },
  { id: "offer",     short: "Предложение",    title: "Предложение готово", desc: "По подобранным позициям сформировано предложение и выставлен счёт." },
  { id: "preparing", short: "Сборка",         title: "Готовим отгрузку",  desc: "Счёт оплачен, заказ комплектуется на складе." },
  { id: "shipped",   short: "Отгружено",      title: "Заявка отгружена",  desc: "Товары переданы в доставку." },
];

export const PAYMENT_STEPS = [
  { id: "none",   title: "Счёт не выставлен" },
  { id: "issued", title: "Ожидает оплаты" },
  { id: "paid",   title: "Оплачен" },
];

// Демо-состояния — маски над реальными данными: matchedVisible задаёт, сколько
// реально подобранных позиций показывать с предложением. Ничего не выдумывается.
export const DEMO_STATES = [
  {
    id: "received", chip: "Заявка получена", step: "received", paused: false,
    payment: "none", matchedVisible: 0, invoice: false, tone: "info", real: false,
    title: "Заявка получена",
    now: (v) => `Заявка №${v.number} зарегистрирована. Менеджер начинает подбор товаров у поставщиков.`,
    next: () => "Дальше: цены и предложение. От вас пока ничего не нужно.",
  },
  {
    id: "matching", chip: "Идёт подбор", step: "matching", paused: false,
    payment: "none", matchedVisible: 5, invoice: false, tone: "info", real: false,
    title: "Подбираем товары",
    now: (v) => `Подобрано ${v.matchedCount} из ${v.totalCount} — предложения появляются в таблице по мере готовности.`,
    next: () => "Когда предложения будут готовы, выставим счёт.",
  },
  {
    id: "offer", chip: "Счёт выставлен", step: "offer", paused: false,
    payment: "issued", matchedVisible: 9, invoice: true, tone: "action", real: true,
    title: "Предложение готово",
    now: (v) => `Подобрано ${v.matchedCount} из ${v.totalCount} позиций. Счёт на ${v.subtotalText} готов — проверьте и оплатите его.`,
    next: () => "После оплаты соберём и отгрузим. Оставшуюся позицию предложим отдельно.",
  },
  {
    id: "clarification", chip: "Нужно уточнение", step: "offer", paused: true,
    payment: "issued", matchedVisible: 9, invoice: true, tone: "warning", real: false,
    title: "Нужно ваше уточнение",
    now: (v) => `По оставшейся позиции нужно решение: ждать подбор или отгрузить ${v.matchedCount} готовых.`,
    next: () => "Ответьте менеджеру — после этого продолжим. Счёт не меняется.",
  },
  {
    id: "paid", chip: "Оплачено", step: "preparing", paused: false,
    payment: "paid", matchedVisible: 9, invoice: true, tone: "success", real: false,
    title: "Оплата получена",
    now: (v) => `Счёт оплачен. Готовим отгрузку ${v.matchedCount} позиций.`,
    next: () => "Сроки отгрузки — в таблице, от даты оплаты. Оставшаяся позиция ещё в подборе.",
  },
  {
    id: "shipped", chip: "Отгружено", step: "shipped", paused: false,
    payment: "paid", matchedVisible: 9, invoice: true, tone: "success", real: false,
    title: "Отгружено",
    now: (v) => `Подобранные позиции (${v.matchedCount} из ${v.totalCount}) переданы в доставку.`,
    next: (v) => `Документы придут на ${v.payerEmail}. Оставшуюся позицию предложим отдельно.`,
  },
];