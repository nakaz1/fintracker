/* ФинТрекер — прототип PWA. Данные хранятся в localStorage. */
"use strict";

const CATEGORIES = [
  { id: "groceries",  name: "🛒 Продукты",     type: "needs" },
  { id: "housing",    name: "🏠 Жильё и ЖКХ",  type: "needs" },
  { id: "transport",  name: "🚌 Транспорт",    type: "needs" },
  { id: "health",     name: "💊 Здоровье",     type: "needs" },
  { id: "credit",     name: "💳 Кредиты и кредитки", type: "needs" },
  { id: "cafe",       name: "☕ Кафе и доставка", type: "wants" },
  { id: "fun",        name: "🎮 Развлечения",  type: "wants" },
  { id: "clothes",    name: "👕 Одежда",       type: "wants" },
  { id: "market",     name: "🛍️ Маркетплейсы", type: "wants" },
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
const fmtInt = n => new Intl.NumberFormat("ru-RU").format(n);
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- деньги: маска ввода «12 500» и парсинг ---------- */
function parseMoney(v) {
  const n = parseFloat(String(v).replace(/[\s  ]/g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
}
function attachMoneyMask(el, allowDecimals = false) {
  el.addEventListener("input", () => {
    const raw = el.value;
    const caret = el.selectionStart ?? raw.length;
    const digitsAfter = raw.slice(caret).replace(/\D/g, "").length;
    const cleaned = raw.replace(/[\s  ]/g, "").replace(",", ".");
    const parts = cleaned.split(".");
    const int = parts[0].replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    let out = int ? fmtInt(+int) : (cleaned.startsWith(".") ? "" : "");
    if (allowDecimals && parts.length > 1) out += "," + parts.slice(1).join("").replace(/\D/g, "").slice(0, 2);
    el.value = out;
    if (document.activeElement === el) {
      let pos = out.length, seen = 0;
      while (pos > 0 && seen < digitsAfter) { if (/\d/.test(out[pos - 1])) seen++; pos--; }
      try { el.setSelectionRange(pos, pos); } catch {}
    }
  });
}
attachMoneyMask($("incomeInput"));
attachMoneyMask($("expAmount"), true);
attachMoneyMask($("goalTarget"));
attachMoneyMask($("goalSaved"));
attachMoneyMask($("goalMonthly"));
attachMoneyMask($("debtBalance"));
attachMoneyMask($("debtMinPayment"));

/* ---------- state ---------- */
const DEFAULT_STATE = { income: 0, expenses: [], goals: [], debts: [], habits: {} };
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
  $("incomeInput").value = state.income ? fmtInt(state.income) : "";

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
  state.income = Math.max(0, parseMoney($("incomeInput").value));
  save(); renderAll();
});

/* ---------- expenses ---------- */
$("expCategory").innerHTML = CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
$("expDate").value = now.toISOString().slice(0, 10);

$("expenseForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = parseMoney($("expAmount").value);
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
  renderExpenseMetrics();
}

/* ---------- метрики «сколько и куда» ---------- */
function categoryMonthSum(catId) {
  return sum(monthExpenses().filter(e => e.category === catId), e => e.amount);
}

function renderExpenseMetrics() {
  const todayStr = now.toISOString().slice(0, 10);
  const weekAgo = new Date(now); weekAgo.setDate(weekAgo.getDate() - 6);
  const weekStr = weekAgo.toISOString().slice(0, 10);
  const today = sum(state.expenses.filter(e => e.date === todayStr), e => e.amount);
  const week = sum(state.expenses.filter(e => e.date >= weekStr), e => e.amount);
  const month = sum(monthExpenses(), e => e.amount);

  $("mToday").textContent = fmt(today);
  $("mWeek").textContent = fmt(week);
  $("mMonth").textContent = fmt(month);

  const catId = $("expCategory").value;
  const cat = catById(catId);
  const catSum = categoryMonthSum(catId);
  const catCount = monthExpenses().filter(e => e.category === catId).length;
  $("mCategory").innerHTML = `Выбрано: <b>${cat.name}</b> — за месяц ${fmt(catSum)} (${catCount} трат)` +
    (state.income && catSum ? ` · ${(catSum / state.income * 100).toFixed(1)}% дохода` : "") +
    (cat.type === "wants" ? " · это «желания», тут проще всего сэкономить" : " · обязательная категория");

  // топ-3 категории месяца
  const byCat = {};
  monthExpenses().forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $("mTopCats").innerHTML = top.length
    ? `<p class="hint" style="margin-top:8px">Куда уходит больше всего:</p>` +
      top.map(([id, amt], i) => `<div class="m-cat-line"><span>${i + 1}. ${catById(id).name}</span><b>${fmt(amt)}</b></div>`).join("")
    : "";
}

/* живой превью при вводе суммы */
function updatePreview() {
  const amt = parseMoney($("expAmount").value);
  const box = $("expPreview");
  if (!amt) { box.hidden = true; return; }
  const catId = $("expCategory").value;
  const cat = catById(catId);
  const todayStr = now.toISOString().slice(0, 10);
  const today = sum(state.expenses.filter(e => e.date === todayStr), e => e.amount);
  const catAfter = categoryMonthSum(catId) + amt;
  const todayAfter = today + amt;
  let extra = "";
  if (state.income && cat.type === "wants") {
    const pct = catAfter / state.income * 100;
    if (pct > 10) extra = `<br><span class="warn">⚠️ ${pct.toFixed(0)}% дохода на «${cat.name}» — многовато для желаний</span>`;
  }
  const hours = state.income ? amt / (state.income / 160) : null; // ~160 рабочих часов в месяце
  box.innerHTML = `После этой траты:<br>
    Сегодня: <b>${fmt(todayAfter)}</b> · ${cat.name} за месяц: <b>${fmt(catAfter)}</b>
    ${hours ? `<br><span class="muted">Это ≈ ${hours.toFixed(1)} ч твоей работы</span>` : ""}${extra}`;
  box.hidden = false;
}
$("expAmount").addEventListener("input", updatePreview);
$("expCategory").addEventListener("change", () => { renderExpenseMetrics(); updatePreview(); });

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
  renderAdvice();
  renderHabits();
}

/* ---------- персональные советы по данным ---------- */
function renderAdvice() {
  const tips = [];
  const exp = monthExpenses();
  const spent = sum(exp, e => e.amount);

  if (state.income) {
    const rate = (state.income - spent) / state.income * 100;
    if (rate < 20) tips.push(`📉 Норма сбережений ${rate.toFixed(0)}% при цели 20%. Отложи сразу после зарплаты ${fmt(state.income * 0.2)} — и трать остаток, а не наоборот.`);

    const wantsByCat = {};
    exp.filter(e => catById(e.category).type === "wants").forEach(e => { wantsByCat[e.category] = (wantsByCat[e.category] || 0) + e.amount; });
    const top = Object.entries(wantsByCat).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] > state.income * 0.05) {
      const cut = Math.round(top[1] * 0.2);
      tips.push(`✂️ «${catById(top[0]).name}» — уже ${fmt(top[1])} (${Math.round(top[1] / state.income * 100)}% дохода). Сократи на 20%: это +${fmt(cut)}/мес в накопления, за год ${fmt(cut * 12)}.`);
    }
  }

  if (state.debts.length) {
    const minTotal = sum(state.debts, d => d.minPayment);
    if (state.income && minTotal / state.income > 0.3) {
      tips.push(`🚨 Платежи по долгам ${fmt(minTotal)}/мес — больше 30% дохода. Это опасная зона: никаких новых кредитов, все свободные деньги — на гашение.`);
    }
    const hot = [...state.debts].sort((a, b) => b.rate - a.rate)[0];
    if (hot && hot.rate > 0) tips.push(`🔥 Самый дорогой долг — «${esc(hot.name)}» (${hot.rate}%). Гаси его первым (метод лавины), по остальным — минимальные платежи.`);
  }

  if (!state.goals.some(g => g.emergency)) {
    tips.push(`🛟 Нет подушки безопасности. Первая цель — ${spent ? fmt(spent * 6) + " (6 мес. твоих расходов)" : "3–6 месяцев расходов"}. Она важнее любых других накоплений.`);
  }
  const noMonthly = state.goals.filter(g => !g.monthly && g.saved < g.target);
  if (noMonthly.length) tips.push(`🎯 У цели «${esc(noMonthly[0].name)}» не задан ежемесячный взнос — без него срок достижения не посчитать. Добавь сумму при создании новой цели.`);

  if (!tips.length) tips.push("🎉 Всё под контролем: норма сбережений в норме, долги управляемы. Продолжай записывать траты каждый день!");
  $("adviceList").innerHTML = tips.slice(0, 4).map(t => `<div class="advice-item">${t}</div>`).join("");
}

/* ---------- правила на каждый день ---------- */
const HABITS = [
  { id: "h1", text: "Записываю каждую трату в день покупки" },
  { id: "h2", text: "Сначала плачу себе: 20% дохода — в накопления сразу после зарплаты" },
  { id: "h3", text: "Правило 24 часов: необязательная покупка дороже 3 000 ₽ ждёт сутки" },
  { id: "h4", text: "Плачу по долгам вовремя, минимум обязательный платёж" },
  { id: "h5", text: "Раз в месяц проверяю подписки и отменяю неиспользуемые" },
  { id: "h6", text: "Не беру новые кредиты, пока не погашены текущие" },
];
function renderHabits() {
  $("habitList").innerHTML = HABITS.map(h => `
    <label class="habit ${state.habits[h.id] ? "done" : ""}">
      <input type="checkbox" data-habit="${h.id}" ${state.habits[h.id] ? "checked" : ""}>
      <span>${h.text}</span>
    </label>`).join("");
}
document.addEventListener("change", e => {
  if (e.target.dataset.habit) {
    state.habits[e.target.dataset.habit] = e.target.checked;
    save();
    e.target.closest(".habit").classList.toggle("done", e.target.checked);
  }
});

/* ---------- goals ---------- */
$("goalForm").addEventListener("submit", e => {
  e.preventDefault();
  state.goals.push({
    id: uid(),
    name: $("goalName").value.trim(),
    target: parseMoney($("goalTarget").value),
    saved: parseMoney($("goalSaved").value),
    monthly: parseMoney($("goalMonthly").value),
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
  // сводка по всем планам накопления
  const totalMonthly = sum(state.goals, g => g.monthly || 0);
  const monthSpent = sum(monthExpenses(), e => e.amount);
  const free = state.income ? state.income - monthSpent : null;
  $("goalSummary").innerHTML = state.goals.length
    ? `На все цели: <b>${fmt(totalMonthly)}/мес</b>` +
      (free !== null ? ` · свободно ${fmt(free)}/мес ` + (totalMonthly > free ? `<span style="color:var(--warn)">⚠️ цели больше свободных денег</span>` : `<span style="color:var(--accent)">✓ по силам</span>`) : "")
    : "Создай несколько целей с разными сроками — для каждой посчитаем дату достижения.";

  $("goalList").innerHTML = state.goals.length ? state.goals.map(g => {
    const pct = Math.min(100, g.saved / g.target * 100);
    return `<div class="list-item" style="display:block">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div class="li-main">
          <div class="li-title">${esc(g.name)}</div>
          <div class="li-sub">${fmt(g.saved)} из ${fmt(g.target)}</div>
        </div>
        <div class="goal-actions">
          <button class="btn tiny" data-add-goal="${g.id}">＋ взнос</button>
          <button class="li-del" data-del-goal="${g.id}">✕</button>
        </div>
      </div>
      <div class="progress"><div class="progress-fill ${pct >= 100 ? "" : "warn"}" style="width:${pct}%"></div></div>
      <div class="goal-timeline">${goalTimeline(g)}</div>
    </div>`;
  }).join("") : `<p class="empty">Целей пока нет. Начни с подушки безопасности.</p>`;
}

/* сроки достижения цели: по ежемесячному взносу и по дедлайну */
function goalTimeline(g) {
  const left = Math.max(0, g.target - g.saved);
  if (left === 0) return `<span class="ok">✅ Цель достигнута!</span>`;
  const parts = [];

  if (g.monthly > 0) {
    const m = Math.ceil(left / g.monthly);
    const fin = new Date(now.getFullYear(), now.getMonth() + m, 1);
    parts.push(`⏳ ${m} мес. по ${fmt(g.monthly)}/мес → <b>готово к ${fin.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}</b>`);
  } else {
    parts.push(`Осталось ${fmt(left)} · задай взнос в месяц, чтобы увидеть срок`);
  }

  const m = monthsUntil(g.deadline);
  if (g.deadline && m) {
    const need = Math.ceil(left / m);
    const dl = new Date(g.deadline).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    const behind = g.monthly > 0 && g.monthly < need;
    parts.push(`📅 Дедлайн ${dl}: нужно ${fmt(need)}/мес ` +
      (behind ? `<span class="warn">⚠️ не успеваешь — увеличь взнос на ${fmt(need - g.monthly)}</span>`
              : g.monthly > 0 ? `<span class="ok">✓ успеваешь</span>` : ""));
  }
  return parts.join("<br>");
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
    balance: parseMoney($("debtBalance").value),
    rate: +$("debtRate").value || 0,
    minPayment: parseMoney($("debtMinPayment").value),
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

/* ---------- экран «Ещё»: удаление данных ---------- */
function renderData() {
  const expTotal = sum(state.expenses, e => e.amount);
  const monthExp = monthExpenses();
  const habitsOn = Object.values(state.habits || {}).filter(Boolean).length;
  const rows = [
    { key: "income",   show: state.income > 0,   label: "Доход",                sub: fmt(state.income), btn: "Сбросить доход" },
    { key: "expenses", show: state.expenses.length > 0, label: "Все траты",      sub: `${state.expenses.length} записей · ${fmt(expTotal)}`, btn: "Удалить все траты" },
    { key: "month",    show: monthExp.length > 0, label: "Траты за этот месяц", sub: `${monthExp.length} записей · ${fmt(sum(monthExp, e => e.amount))}`, btn: "Удалить за месяц" },
    { key: "goals",    show: state.goals.length > 0, label: "Цели накопления",  sub: `${state.goals.length} шт. · накоплено ${fmt(sum(state.goals, g => g.saved))}`, btn: "Удалить цели" },
    { key: "debts",    show: state.debts.length > 0, label: "Долги",             sub: `${state.debts.length} шт. · ${fmt(sum(state.debts, d => d.balance))}`, btn: "Удалить долги" },
    { key: "habits",   show: habitsOn > 0,       label: "Отмеченные правила",   sub: `${habitsOn} из ${HABITS.length}`, btn: "Сбросить правила" },
  ].filter(r => r.show);

  $("dataList").innerHTML = rows.length ? rows.map(r => `
    <div class="list-item data-row">
      <div class="li-main">
        <div class="li-title">${r.label}</div>
        <div class="li-sub">${r.sub}</div>
      </div>
      <button class="btn small danger" data-wipe="${r.key}">${r.btn}</button>
    </div>`).join("") : `<p class="empty">Данных пока нет — удалять нечего 🙂</p>`;
  $("wipeAll").style.display = rows.length ? "" : "none";
}

const WIPE_CONFIRM = {
  income:   "Сбросить доход? Расходы, цели и долги останутся.",
  expenses: "Удалить ВСЕ траты? Это действие нельзя отменить.",
  month:    "Удалить траты только за этот месяц? Прошлые месяцы останутся.",
  goals:    "Удалить все цели накопления?",
  debts:    "Удалить все долги из списка?",
  habits:   "Снять все галочки с правил?",
};
function wipeData(key) {
  if (!confirm(WIPE_CONFIRM[key])) return;
  if (key === "income") state.income = 0;
  if (key === "expenses") state.expenses = [];
  if (key === "month") state.expenses = state.expenses.filter(e => monthKey(e.date) !== thisMonth);
  if (key === "goals") state.goals = [];
  if (key === "debts") state.debts = [];
  if (key === "habits") state.habits = {};
  save(); renderAll();
}
$("wipeAll").addEventListener("click", () => {
  if (!confirm("Стереть ВСЕ данные без возможности восстановления?")) return;
  if (!confirm("Точно? Доход, траты, цели, долги и правила будут удалены.")) return;
  state = { income: 0, expenses: [], goals: [], debts: [], habits: {} };
  save(); renderAll();
});

/* ---------- delegated actions ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.wipe) wipeData(t.dataset.wipe);
  if (t.dataset.delExp) { state.expenses = state.expenses.filter(x => x.id !== t.dataset.delExp); save(); renderAll(); }
  if (t.dataset.delGoal) { state.goals = state.goals.filter(x => x.id !== t.dataset.delGoal); save(); renderAll(); }
  if (t.dataset.delDebt) { state.debts = state.debts.filter(x => x.id !== t.dataset.delDebt); save(); renderAll(); }
  if (t.dataset.addGoal) {
    const g = state.goals.find(x => x.id === t.dataset.addGoal);
    const v = parseMoney(prompt(`Взнос в цель «${g.name}», ₽:`));
    if (v > 0) { g.saved += v; save(); renderAll(); }
  }
  if (t.dataset.payDebt) {
    const d = state.debts.find(x => x.id === t.dataset.payDebt);
    const v = parseMoney(prompt(`Платёж по «${d.name}», ₽:`));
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
function renderAll() { renderDashboard(); renderExpenses(); renderPlan(); renderDebts(); renderData(); }
renderAll();

/* ---------- PWA ---------- */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js");
}
