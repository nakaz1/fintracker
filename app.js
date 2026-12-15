/* ФинТрекер — прототип PWA. Данные хранятся в localStorage. */
"use strict";

const CATEGORIES = [
  { id: "groceries",  name: "🛒 Продукты",     type: "needs" },
  { id: "housing",    name: "🏠 Жильё и ЖКХ",  type: "needs" },
  { id: "transport",  name: "🚌 Транспорт",    type: "needs" },
  { id: "health",     name: "💊 Здоровье",     type: "needs" },
  { id: "cafe",       name: "☕ Кафе и доставка", type: "wants" },
  { id: "fun",        name: "🎮 Развлечения",  type: "wants" },
  { id: "clothes",    name: "👕 Одежда",       type: "wants" },
  { id: "subs",       name: "📱 Подписки",     type: "wants" },
  { id: "other",      name: "📦 Другое",       type: "wants" },
];

const TIPS = [
  "Записывай каждую трату в день покупки — через неделю память искажает суммы до 30%.",
  "Правило 24 часов: перед необязательной покупкой дороже 3000 ₽ подожди сутки. Половина желаний исчезает.",
  "Сначала плати себе: отложи 10–20% в день зарплаты, а трать то, что осталось.",
  "Подушка безопасности (3–6 месяцев расходов) важнее инвестиций. Собери её первой.",
  "Гаси долги с самой высокой ставкой — метод «лавина» экономит больше всего денег.",
  "Считай стоимость в часах своей жизни: покупка за 5000 ₽ при ставке 500 ₽/час — это 10 часов работы.",
  "Проверь подписки: отмени всё, чем не пользовался последний месяц.",
  "Норма сбережений важнее дохода: человек с 20% от 60 тыс. богатеет быстрее, чем с 5% от 200 тыс.",
  "Кэшбэк и скидки — не повод тратить. «Сэкономил 500 ₽, потратив 2000 ₽» — это минус 2000 ₽.",
  "Ставь целям конкретные суммы и сроки: «отпуск в августе — 90 000 ₽» работает, «накопить денег» — нет.",
];

const fmt = n => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(n) + " ₽";
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- state ---------- */
const DEFAULT_STATE = { income: 0, expenses: [], goals: [], debts: [] };
let state = load();
function load() {
  try { return { ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem("fintracker") || "{}") }; }
  catch { return { ...DEFAULT_STATE }; }
}
function save() { localStorage.setItem("fintracker", JSON.stringify(state)); }

/* ---------- helpers ---------- */
const now = new Date();
const monthKey = d => d.slice(0, 7);
const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
const dayOfMonth = now.getDate();
const daysLeft = daysInMonth - dayOfMonth;

function monthExpenses() { return state.expenses.filter(e => monthKey(e.date) === thisMonth); }
function sum(arr, f) { return arr.reduce((s, x) => s + f(x), 0); }
function catById(id) { return CATEGORIES.find(c => c.id === id) || CATEGORIES.at(-1); }
function esc(s) { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

/* ---------- tabs ---------- */
document.querySelectorAll(".tabbtn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabbtn").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.id === "tab-" + btn.dataset.tab));
  });
});

/* ---------- dashboard ---------- */
function renderDashboard() {
  $("monthLabel").textContent = now.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  $("incomeInput").value = state.income || "";

  const exp = monthExpenses();
  const spent = sum(exp, e => e.amount);
  const left = state.income - spent;
  const perDay = spent / dayOfMonth;
  const forecast = perDay * daysInMonth;

  $("statSpent").textContent = fmt(spent);
  $("statSpentPct").textContent = state.income ? Math.round(spent / state.income * 100) + "% дохода" : "укажи доход ↑";
  $("statLeft").textContent = state.income ? fmt(left) : "—";
  $("statLeft").style.color = left < 0 ? "var(--danger)" : "var(--accent)";
  $("statPerDay").textContent = fmt(perDay);
  $("statDaysLeft").textContent = `осталось ${daysLeft} дн. в месяце`;
  $("statForecast").textContent = fmt(forecast);
  const hint = $("statForecastHint");
  if (state.income && forecast > state.income) {
    hint.textContent = "⚠️ выше дохода на " + fmt(forecast - state.income);
    hint.style.color = "var(--danger)";
  } else {
    hint.textContent = "при текущем темпе трат";
    hint.style.color = "";
  }

  // savings rate
  const rate = state.income ? Math.max(0, left / state.income * 100) : 0;
  const bar = $("savingsRateBar");
  bar.style.width = Math.min(100, rate * 2.5) + "%"; // 40%+ = полная шкала
  bar.className = "progress-fill" + (rate >= 20 ? "" : rate >= 10 ? " warn" : " danger");
  $("savingsRateText").textContent = state.income
    ? `Сейчас ты сохраняешь ${rate.toFixed(1)}% дохода. Цель — минимум 20%. ${rate >= 20 ? "Отлично! 🎉" : "Попробуй сократить категорию-лидер ниже."}`
    : "Укажи доход, чтобы видеть норму сбережений.";

  // category bars
  const byCat = {};
  exp.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] || 1;
  $("categoryBars").innerHTML = rows.length ? rows.map(([id, amt]) => `
    <div class="cat-row">
      <div class="cat-head"><span>${catById(id).name}</span><span>${fmt(amt)} · ${Math.round(amt / spent * 100)}%</span></div>
      <div class="progress"><div class="progress-fill" style="width:${amt / max * 100}%;background:var(--accent2)"></div></div>
    </div>`).join("") : `<p class="empty">Пока нет трат в этом месяце — добавь первую на вкладке «Траты».</p>`;

  $("dailyTip").textContent = TIPS[now.getDate() % TIPS.length];
}

$("saveIncome").addEventListener("click", () => {
  state.income = Math.max(0, +$("incomeInput").value || 0);
  save(); renderAll();
});

/* ---------- expenses ---------- */
$("expCategory").innerHTML = CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
$("expDate").value = now.toISOString().slice(0, 10);

$("expenseForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = +$("expAmount").value;
  if (!amount || amount <= 0) return;
  state.expenses.push({
    id: uid(), amount,
    category: $("expCategory").value,
    date: $("expDate").value || now.toISOString().slice(0, 10),
    note: $("expNote").value.trim(),
  });
  state.expenses.sort((a, b) => b.date.localeCompare(a.date));
  save();
  $("expAmount").value = ""; $("expNote").value = "";
  renderAll();
});

function renderExpenses() {
  $("expCount").textContent = state.expenses.length;
  $("expenseList").innerHTML = state.expenses.length ? state.expenses.slice(0, 60).map(e => `
    <div class="list-item">
      <div class="li-main">
        <div class="li-title">${catById(e.category).name}${e.note ? " · " + esc(e.note) : ""}</div>
        <div class="li-sub">${new Date(e.date).toLocaleDateString("ru-RU")}</div>
      </div>
      <div class="li-amount">−${fmt(e.amount)}</div>
      <button class="li-del" data-del-exp="${e.id}" title="Удалить">✕</button>
    </div>`).join("") : `<p class="empty">Список пуст</p>`;
}

/* ---------- plan: 50/30/20 ---------- */
function renderPlan() {
  const exp = monthExpenses();
  const needs = sum(exp.filter(e => catById(e.category).type === "needs"), e => e.amount);
  const wants = sum(exp.filter(e => catById(e.category).type === "wants"), e => e.amount);
  const savings = Math.max(0, state.income - needs - wants);

  const parts = [
    { name: "Обязательное (норма ≤50%)", val: needs, limit: .5 },
    { name: "Желания (норма ≤30%)", val: wants, limit: .3 },
    { name: "Накопления (норма ≥20%)", val: savings, limit: .2, invert: true },
  ];
  $("rule503020").innerHTML = state.income ? parts.map(p => {
    const pct = p.val / state.income * 100;
    const ok = p.invert ? pct >= p.limit * 100 : pct <= p.limit * 100;
    return `<div class="rule-row">
      <div class="rule-head"><span>${p.name}</span>
        <span class="${ok ? "ok" : "over"}">${fmt(p.val)} · ${pct.toFixed(0)}% ${ok ? "✓" : "✗"}</span></div>
      <div class="progress"><div class="progress-fill ${ok ? "" : "danger"}" style="width:${Math.min(100, pct)}%"></div></div>
    </div>`;
  }).join("") : `<p class="empty">Укажи доход на вкладке «Обзор».</p>`;

  // emergency fund: 6 месяцев обязательных расходов (или средних трат, если needs пуст)
  const base = needs || sum(exp, e => e.amount) || 0;
  const fundGoal = state.goals.find(g => g.emergency);
  const target = base * 6;
  $("emergencyFund").innerHTML = base ? `
    <div class="rule-head"><span>Цель: ${fmt(target)} (6 мес. расходов)</span>
      <span>${fundGoal ? fmt(fundGoal.saved) + " отложено" : ""}</span></div>
    <div class="progress"><div class="progress-fill" style="width:${fundGoal ? Math.min(100, fundGoal.saved / target * 100) : 0}%"></div></div>
    ${fundGoal ? "" : `<button class="btn small" id="createFund">Создать цель «Подушка»</button>`}
  ` : `<p class="empty">Добавь траты, чтобы рассчитать размер подушки.</p>`;
  const cf = $("createFund");
  if (cf) cf.addEventListener("click", () => {
    state.goals.push({ id: uid(), name: "🛟 Подушка безопасности", target: Math.round(target), saved: 0, deadline: "", emergency: true });
    save(); renderAll();
  });

  renderGoals();
}

/* ---------- goals ---------- */
$("goalForm").addEventListener("submit", e => {
  e.preventDefault();
  state.goals.push({
    id: uid(),
    name: $("goalName").value.trim(),
    target: +$("goalTarget").value,
    saved: +$("goalSaved").value || 0,
    deadline: $("goalDeadline").value,
  });
  save();
  e.target.reset(); $("goalSaved").value = 0;
  renderAll();
});

function monthsUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth() + 1);
}

function renderGoals() {
  $("goalList").innerHTML = state.goals.length ? state.goals.map(g => {
    const pct = Math.min(100, g.saved / g.target * 100);
    const m = monthsUntil(g.deadline);
    const perMonth = m ? Math.ceil(Math.max(0, g.target - g.saved) / m) : null;
    return `<div class="list-item" style="display:block">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div class="li-main">
          <div class="li-title">${esc(g.name)}</div>
          <div class="li-sub">${fmt(g.saved)} из ${fmt(g.target)}${perMonth !== null ? ` · откладывай ${fmt(perMonth)}/мес` : ""}</div>
        </div>
        <div class="goal-actions">
          <button class="btn tiny" data-add-goal="${g.id}">＋ взнос</button>
          <button class="li-del" data-del-goal="${g.id}">✕</button>
        </div>
      </div>
      <div class="progress"><div class="progress-fill ${pct >= 100 ? "" : "warn"}" style="width:${pct}%"></div></div>
    </div>`;
  }).join("") : `<p class="empty">Целей пока нет. Начни с подушки безопасности.</p>`;
}

/* ---------- debts ---------- */
let strategy = "avalanche";
$("btnAvalanche").addEventListener("click", () => { strategy = "avalanche"; renderDebts(); });
$("btnSnowball").addEventListener("click", () => { strategy = "snowball"; renderDebts(); });

$("debtForm").addEventListener("submit", e => {
  e.preventDefault();
  state.debts.push({
    id: uid(),
    name: $("debtName").value.trim(),
    balance: +$("debtBalance").value,
    rate: +$("debtRate").value || 0,
    minPayment: +$("debtMinPayment").value || 0,
  });
  save();
  e.target.reset(); $("debtRate").value = 0;
  renderAll();
});

function renderDebts() {
  const total = sum(state.debts, d => d.balance);
  const minTotal = sum(state.debts, d => d.minPayment);
  $("debtTotal").textContent = fmt(total);
  const loadPct = state.income ? minTotal / state.income * 100 : null;
  $("debtLoad").textContent = state.debts.length
    ? `мин. платежи ${fmt(minTotal)}/мес` + (loadPct !== null ? ` · ${loadPct.toFixed(0)}% дохода ${loadPct > 30 ? "⚠️ опасно (>30%)" : "✓"}` : "")
    : "долгов нет — отлично! 🎉";

  $("debtList").innerHTML = state.debts.length ? state.debts.map(d => `
    <div class="list-item">
      <div class="li-main">
        <div class="li-title">${esc(d.name)}</div>
        <div class="li-sub">${d.rate ? d.rate + "% годовых · " : ""}${d.minPayment ? "мин. " + fmt(d.minPayment) + "/мес" : "платёж не задан"}</div>
      </div>
      <div class="li-amount" style="color:var(--danger)">${fmt(d.balance)}</div>
      <button class="btn tiny" data-pay-debt="${d.id}">− платёж</button>
      <button class="li-del" data-del-debt="${d.id}">✕</button>
    </div>`).join("") : `<p class="empty">Список пуст</p>`;

  $("btnAvalanche").classList.toggle("active", strategy === "avalanche");
  $("btnSnowball").classList.toggle("active", strategy === "snowball");
  $("strategyHint").textContent = strategy === "avalanche"
    ? "«Лавина»: все свободные деньги — на долг с самой высокой ставкой, по остальным минимальные платежи. Математически самый выгодный вариант."
    : "«Снежный ком»: сначала закрываем самый маленький долг — быстрые победы мотивируют. Переплата чуть выше, чем у лавины.";

  const ordered = [...state.debts].sort(strategy === "avalanche"
    ? (a, b) => b.rate - a.rate
    : (a, b) => a.balance - b.balance);
  $("strategyOrder").innerHTML = ordered.map((d, i) => `
    <div class="list-item">
      <div class="li-main"><div class="li-title">${i + 1}. ${esc(d.name)}</div>
      <div class="li-sub">${strategy === "avalanche" ? d.rate + "% годовых" : "остаток " + fmt(d.balance)}</div></div>
      ${i === 0 ? '<span class="badge">🔥 гаси первым</span>' : ""}
    </div>`).join("");
}

/* ---------- delegated actions ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.delExp) { state.expenses = state.expenses.filter(x => x.id !== t.dataset.delExp); save(); renderAll(); }
  if (t.dataset.delGoal) { state.goals = state.goals.filter(x => x.id !== t.dataset.delGoal); save(); renderAll(); }
  if (t.dataset.delDebt) { state.debts = state.debts.filter(x => x.id !== t.dataset.delDebt); save(); renderAll(); }
  if (t.dataset.addGoal) {
    const g = state.goals.find(x => x.id === t.dataset.addGoal);
    const v = +prompt(`Взнос в цель «${g.name}», ₽:`);
    if (v > 0) { g.saved += v; save(); renderAll(); }
  }
  if (t.dataset.payDebt) {
    const d = state.debts.find(x => x.id === t.dataset.payDebt);
    const v = +prompt(`Платёж по «${d.name}», ₽:`);
    if (v > 0) {
      d.balance = Math.max(0, d.balance - v);
      if (d.balance === 0 && confirm(`Долг «${d.name}» закрыт! 🎉 Удалить из списка?`)) {
        state.debts = state.debts.filter(x => x.id !== d.id);
      }
      save(); renderAll();
    }
  }
});

/* ---------- render ---------- */
function renderAll() { renderDashboard(); renderExpenses(); renderPlan(); renderDebts(); }
renderAll();

/* ---------- PWA ---------- */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js");
}
