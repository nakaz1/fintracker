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

const INCOME_SOURCES = [
  { id: "salary",   name: "💼 Зарплата" },
  { id: "advance",  name: "💵 Аванс" },
  { id: "bonus",    name: "🏆 Премия" },
  { id: "side",     name: "🧑‍💻 Подработка" },
  { id: "gift",     name: "🎁 Подарок" },
  { id: "cashback", name: "💳 Кэшбэк и возвраты" },
  { id: "other",    name: "📦 Другой приход" },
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
attachMoneyMask($("incAmount"));
attachMoneyMask($("expAmount"), true);
attachMoneyMask($("goalTarget"));
attachMoneyMask($("goalSaved"));
attachMoneyMask($("goalMonthly"));
attachMoneyMask($("debtBalance"));
attachMoneyMask($("debtMinPayment"));

/* ---------- state ---------- */
const DEFAULT_STATE = { income: 0, incomes: [], expenses: [], goals: [], debts: [], habits: {} };
let state = load();
function load() {
  try {
    const s = { ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem("fintracker") || "{}") };
    s.incomes = Array.isArray(s.incomes) ? s.incomes : [];
    s.expenses = Array.isArray(s.expenses) ? s.expenses : [];
    s.goals = Array.isArray(s.goals) ? s.goals : [];
    s.debts = Array.isArray(s.debts) ? s.debts : [];
    s.habits = s.habits && typeof s.habits === "object" ? s.habits : {};
    return s;
  } catch { return { ...DEFAULT_STATE, incomes: [], expenses: [], goals: [], debts: [], habits: {} }; }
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
function monthIncomes() { return state.incomes.filter(i => monthKey(i.date) === thisMonth); }
function actualIncome() { return sum(monthIncomes(), i => i.amount); }
/* доход для расчётов: плановый, а если он не задан — фактически пришедший за месяц */
function monthlyIncome() { return state.income || actualIncome(); }
function sum(arr, f) { return arr.reduce((s, x) => s + f(x), 0); }
function catById(id) { return CATEGORIES.find(c => c.id === id) || CATEGORIES.at(-1); }
function incSrcById(id) { return INCOME_SOURCES.find(s => s.id === id) || INCOME_SOURCES.at(-1); }
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
function cnt(n, one, few, many) { return `${n} ${plural(n, one, few, many)}`; }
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

  const fact = actualIncome();
  const factCnt = monthIncomes().length;
  const factBox = $("incomeFact");
  if (state.income) {
    if (fact > 0) {
      const diff = state.income - fact;
      factBox.innerHTML = `В этом месяце пришло <b>${fmt(fact)}</b> (${factCnt} ${plural(factCnt, "приход", "прихода", "приходов")}) · ` +
        (diff > 0 ? `до плана осталось ${fmt(diff)}` : diff === 0 ? `<span style="color:var(--accent)">план выполнен 🎉</span>` : `<span style="color:var(--accent)">это на ${fmt(-diff)} больше плана 🎉</span>`);
    } else {
      factBox.textContent = "В этом месяце приходов пока нет — запиши первый ниже (зарплату, аванс…).";
    }
  } else if (fact > 0) {
    factBox.innerHTML = `План не задан — считаю доход по факту: <b>${fmt(fact)}</b> за этот месяц.`;
  } else {
    factBox.textContent = "Укажи план или добавь реальные приходы ниже — тогда заработают 50/30/20, советы и цели.";
  }

  const inc = monthlyIncome();
  const exp = monthExpenses();
  const spent = sum(exp, e => e.amount);
  const left = inc - spent;
  const perDay = spent / dayOfMonth;
  const forecast = perDay * daysInMonth;

  $("statSpent").textContent = fmt(spent);
  $("statSpentPct").textContent = inc ? Math.round(spent / inc * 100) + "% дохода" : "укажи доход ↑";
  $("statLeft").textContent = inc ? fmt(left) : "—";
  $("statLeft").style.color = left < 0 ? "var(--danger)" : "var(--accent)";
  $("statLeftSub").textContent = state.income && fact > 0 ? `по плану · пришло ${fmt(fact)}` : "доход − расходы";
  $("statPerDay").textContent = fmt(perDay);
  $("statDaysLeft").textContent = `осталось ${daysLeft} дн. в месяце`;
  $("statForecast").textContent = fmt(forecast);
  const hint = $("statForecastHint");
  if (inc && forecast > inc) {
    hint.textContent = "⚠️ выше дохода на " + fmt(forecast - inc);
    hint.style.color = "var(--danger)";
  } else {
    hint.textContent = "при текущем темпе трат";
    hint.style.color = "";
  }

  // savings rate
  const rate = inc ? Math.max(0, left / inc * 100) : 0;
  const bar = $("savingsRateBar");
  bar.style.width = Math.min(100, rate * 2.5) + "%"; // 40%+ = полная шкала
  bar.className = "progress-fill" + (rate >= 20 ? "" : rate >= 10 ? " warn" : " danger");
  $("savingsRateText").textContent = inc
    ? `Сейчас ты сохраняешь ${rate.toFixed(1)}% дохода. Цель — минимум 20%. ${rate >= 20 ? "Отлично! 🎉" : "Попробуй сократить категорию-лидер ниже."}`
    : "Укажи доход или добавь приход, чтобы видеть норму сбережений.";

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

/* ---------- приходы (зарплата, аванс и т.д.) ---------- */
$("incSource").innerHTML = INCOME_SOURCES.map(s => `<option value="${s.id}">${s.name}</option>`).join("");
$("incDate").value = now.toISOString().slice(0, 10);
let incomesExpanded = false;

$("incomeForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = parseMoney($("incAmount").value);
  if (!amount || amount <= 0) return;
  state.incomes.push({
    id: uid(), amount,
    source: $("incSource").value,
    date: $("incDate").value || now.toISOString().slice(0, 10),
    note: $("incNote").value.trim(),
  });
  state.incomes.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  save();
  $("incAmount").value = ""; $("incNote").value = "";
  incomesExpanded = false;
  renderAll();
});

function renderIncomes() {
  const mi = monthIncomes();
  const monthSum = sum(mi, i => i.amount);
  $("incMonthBadge").textContent = monthSum ? `за месяц +${fmt(monthSum)}` : "за месяц 0 ₽";

  // расшифровка приходов месяца по источникам
  const bySrc = {};
  mi.forEach(i => { bySrc[i.source] = (bySrc[i.source] || 0) + i.amount; });
  const srcRows = Object.entries(bySrc).sort((a, b) => b[1] - a[1]);
  $("incBreakdown").innerHTML = srcRows.length
    ? `За этот месяц: ` + srcRows.map(([id, amt]) => `${incSrcById(id).name} — <b>${fmt(amt)}</b>`).join(" · ")
    : "";

  const all = state.incomes;
  const LIMIT = 5;
  const shown = incomesExpanded ? all : all.slice(0, LIMIT);
  let html = shown.length ? shown.map(i => `
    <div class="list-item">
      <div class="li-main">
        <div class="li-title">${incSrcById(i.source).name}${i.note ? " · " + esc(i.note) : ""}</div>
        <div class="li-sub">${new Date(i.date).toLocaleDateString("ru-RU")}</div>
      </div>
      <div class="li-amount plus">+${fmt(i.amount)}</div>
      <button class="li-del" data-del-inc="${i.id}" title="Удалить">✕</button>
    </div>`).join("") : `<p class="empty">Приходов пока нет — добавь зарплату, аванс или другой приход 🙂</p>`;
  if (all.length > LIMIT) {
    html += `<button class="btn small" id="incToggle" style="align-self:center">${incomesExpanded ? "Свернуть" : `Показать все (${all.length})`}</button>`;
  }
  $("incomeList").innerHTML = html;
}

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
  const inc = monthlyIncome();
  $("mCategory").innerHTML = `Выбрано: <b>${cat.name}</b> — за месяц ${fmt(catSum)} (${catCount} трат)` +
    (inc && catSum ? ` · ${(catSum / inc * 100).toFixed(1)}% дохода` : "") +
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
  const inc = monthlyIncome();
  let extra = "";
  if (inc && cat.type === "wants") {
    const pct = catAfter / inc * 100;
    if (pct > 10) extra = `<br><span class="warn">⚠️ ${pct.toFixed(0)}% дохода на «${cat.name}» — многовато для желаний</span>`;
  }
  const hours = inc ? amt / (inc / 160) : null; // ~160 рабочих часов в месяце
  box.innerHTML = `После этой траты:<br>
    Сегодня: <b>${fmt(todayAfter)}</b> · ${cat.name} за месяц: <b>${fmt(catAfter)}</b>
    ${hours ? `<br><span class="muted">Это ≈ ${hours.toFixed(1)} ч твоей работы</span>` : ""}${extra}`;
  box.hidden = false;
}
$("expAmount").addEventListener("input", updatePreview);
$("expCategory").addEventListener("change", () => { renderExpenseMetrics(); updatePreview(); });

/* ---------- итоги месяца: сводка, куда ушло, советы на экономию ---------- */
let reportMonth = null;

function prevMonthOf(ym) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function ymLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  return s[0].toUpperCase() + s.slice(1);
}
function reportMonths() {
  const set = new Set([thisMonth]);
  state.expenses.forEach(e => set.add(monthKey(e.date)));
  state.incomes.forEach(i => set.add(monthKey(i.date)));
  return [...set].sort().reverse();
}

function renderReport() {
  const months = reportMonths();
  // по умолчанию — последний завершённый месяц (если в нём есть данные), иначе текущий
  if (!reportMonth || !months.includes(reportMonth)) {
    const prev = prevMonthOf(thisMonth);
    reportMonth = months.includes(prev) ? prev : thisMonth;
  }
  $("reportMonth").innerHTML = months.map(m =>
    `<option value="${m}"${m === reportMonth ? " selected" : ""}>${ymLabel(m)}${m === thisMonth ? " · идёт" : ""}</option>`
  ).join("");
  $("reportStatus").textContent = reportMonth === thisMonth ? "месяц идёт" : "месяц завершён ✓";

  const ym = reportMonth;
  const exp = state.expenses.filter(e => monthKey(e.date) === ym);
  const incs = state.incomes.filter(i => monthKey(i.date) === ym);
  const spent = sum(exp, e => e.amount);
  const received = sum(incs, i => i.amount);

  if (!exp.length && !incs.length) {
    $("reportBody").innerHTML = `<div class="card"><p class="empty">За этот месяц нет записей. Добавь траты и приходы — здесь появятся итоги: куда ушли деньги, крупнейшие траты и советы на экономию.</p></div>`;
    return;
  }

  const baseIncome = received || state.income;
  const left = baseIncome - spent;
  const rate = baseIncome ? left / baseIncome * 100 : null;
  const prevYm = prevMonthOf(ym);
  const prevSpent = sum(state.expenses.filter(e => monthKey(e.date) === prevYm), e => e.amount);

  let html = `<div class="grid2">
    <div class="card stat">
      <div class="stat-label">Потрачено</div>
      <div class="stat-value">${fmt(spent)}</div>
      <div class="stat-sub">${cnt(exp.length, "трата", "траты", "трат")}</div>
    </div>
    <div class="card stat">
      <div class="stat-label">Пришло</div>
      <div class="stat-value">${received ? fmt(received) : "—"}</div>
      <div class="stat-sub">${received ? cnt(incs.length, "приход", "прихода", "приходов") : (state.income ? "приходы не записаны · беру план" : "приходы не записаны")}</div>
    </div>
    <div class="card stat">
      <div class="stat-label">Осталось</div>
      <div class="stat-value" style="color:${baseIncome ? (left < 0 ? "var(--danger)" : "var(--accent)") : "inherit"}">${baseIncome ? fmt(left) : "—"}</div>
      <div class="stat-sub">${baseIncome ? (received ? "приходы − траты" : "план − траты") : "нет данных о доходе"}</div>
    </div>
    <div class="card stat">
      <div class="stat-label">Норма сбережений</div>
      <div class="stat-value">${rate === null ? "—" : rate.toFixed(0) + "%"}</div>
      <div class="stat-sub">${rate === null ? "цель — 20%" : rate >= 20 ? "✓ цель 20% выполнена" : "цель — 20%"}</div>
    </div>
  </div>`;

  // разбивка по категориям
  const byCat = {};
  exp.forEach(e => {
    if (!byCat[e.category]) byCat[e.category] = { amt: 0, cnt: 0 };
    byCat[e.category].amt += e.amount;
    byCat[e.category].cnt++;
  });
  const cats = Object.entries(byCat).sort((a, b) => b[1].amt - a[1].amt);

  let compareHtml = "";
  if (prevSpent > 0 && spent > 0) {
    const diff = spent - prevSpent;
    const pct = Math.abs(diff) / prevSpent * 100;
    compareHtml = diff > 0
      ? `<span class="rep-up">▲ +${fmt(diff)} (+${pct.toFixed(0)}%) к прошлому месяцу</span>`
      : diff < 0
        ? `<span class="rep-down">▼ −${fmt(-diff)} (−${pct.toFixed(0)}%) к прошлому месяцу</span>`
        : `Столько же, сколько в прошлом месяце`;
  }

  if (cats.length) {
    const max = cats[0][1].amt || 1;
    html += `<div class="card">
      <h3>Куда ушло <span class="badge">${fmt(spent)}</span></h3>
      ${compareHtml ? `<p class="hint">${compareHtml}</p>` : ""}
      ${cats.map(([id, c]) => `
        <div class="cat-row">
          <div class="cat-head">
            <span>${catById(id).name}</span>
            <span>${fmt(c.amt)} · ${Math.round(c.amt / spent * 100)}% · ${cnt(c.cnt, "трата", "траты", "трат")}</span>
          </div>
          <div class="progress"><div class="progress-fill" style="width:${c.amt / max * 100}%;background:${catById(id).type === "wants" ? "var(--warn)" : "var(--accent2)"}"></div></div>
        </div>`).join("")}
      <p class="hint"><span style="color:var(--accent2)">■</span> обязательные · <span style="color:var(--warn)">■</span> желания</p>
    </div>`;
  } else {
    html += `<div class="card"><h3>Куда ушло</h3><p class="empty">В этом месяце трат не было 🎉</p></div>`;
  }

  // крупнейшие траты месяца
  const topExp = [...exp].sort((a, b) => b.amount - a.amount).slice(0, 3);
  if (topExp.length) {
    html += `<div class="card">
      <h3>Крупнейшие траты</h3>
      <div class="list">${topExp.map(e => `
        <div class="list-item">
          <div class="li-main">
            <div class="li-title">${catById(e.category).name}${e.note ? " · " + esc(e.note) : ""}</div>
            <div class="li-sub">${new Date(e.date).toLocaleDateString("ru-RU")}</div>
          </div>
          <div class="li-amount">−${fmt(e.amount)}</div>
        </div>`).join("")}
      </div>
    </div>`;
  }

  // советы на экономию
  const tips = [];
  if (baseIncome) {
    if (spent > baseIncome) {
      tips.push(`🚨 Потрачено на <b>${fmt(spent - baseIncome)}</b> больше, чем ${received ? "пришло" : "в плане"}. В следующем месяце сначала обязательные платежи, а на желания — жёсткий лимит.`);
    } else if (rate < 20) {
      const need = Math.max(0, baseIncome * 0.2 - left);
      tips.push(`📉 Норма сбережений ${rate.toFixed(0)}% при цели 20%. Откладывай <b>${fmt(baseIncome * 0.2)}</b> сразу в день прихода, а траты урежь ещё на <b>${fmt(need)}</b>.`);
    } else {
      tips.push(`✅ Ты сохранил <b>${fmt(left)}</b> (${rate.toFixed(0)}% дохода) — цель 20% выполнена. Сразу переведи эти деньги в цель или подушку, пока они не растворились в тратах.`);
    }
  }

  const wantsRows = cats.filter(([id]) => catById(id).type === "wants");
  const topWants = wantsRows[0];
  if (topWants && spent) {
    const [id, c] = topWants;
    if (id === "subs") {
      tips.push(`📱 Подписки: <b>${fmt(c.amt)}</b> за месяц (${cnt(c.cnt, "списание", "списания", "списаний")}). Отмени то, чем не пользовался: возврат до ${fmt(c.amt)}/мес и ${fmt(c.amt * 12)} за год.`);
    } else {
      const cut = Math.round(c.amt * 0.2);
      tips.push(`✂️ Больше всего из желаний ушло на «${catById(id).name}» — <b>${fmt(c.amt)}</b> (${Math.round(c.amt / spent * 100)}% трат, ${cnt(c.cnt, "трата", "траты", "трат")}). Урежь на 20%: это <b>+${fmt(cut)}/мес</b> и ${fmt(cut * 12)} за год в накопления.`);
    }
  }

  const subs = byCat.subs;
  if (subs && topWants?.[0] !== "subs") {
    tips.push(`📱 Подписки за месяц: <b>${fmt(subs.amt)}</b> (${cnt(subs.cnt, "списание", "списания", "списаний")}) — это ${fmt(subs.amt * 12)} в год. Проверь, чем реально пользовался, и отмени остальное.`);
  }

  const topCat = cats[0];
  if (topCat && catById(topCat[0]).type === "needs" && spent && topCat[1].amt / spent >= 0.5) {
    const cut10 = Math.round(topCat[1].amt * 0.1);
    tips.push(`🏠 Главная статья — «${catById(topCat[0]).name}»: <b>${fmt(topCat[1].amt)}</b> (${Math.round(topCat[1].amt / spent * 100)}% всех трат). Пересмотри тарифы, ЖКХ или условия: снижение на 10% даст ${fmt(cut10)}/мес.`);
  }

  const freq = [...wantsRows].sort((a, b) => b[1].cnt - a[1].cnt)[0];
  if (freq && freq[1].cnt >= 3 && freq[0] !== topWants?.[0]) {
    const [id, c] = freq;
    const avg = Math.round(c.amt / c.cnt);
    tips.push(`🔁 «${catById(id).name}»: ${cnt(c.cnt, "трата", "траты", "трат")} за месяц на ${fmt(c.amt)} — в среднем ${fmt(avg)} за раз. Замени две из них — минус ${fmt(avg * 2)}/мес, ${fmt(avg * 24)} за год.`);
  }

  if (prevSpent > 0 && spent > 0) {
    const diff = spent - prevSpent;
    const pct = Math.abs(diff) / prevSpent * 100;
    if (diff > prevSpent * 0.1) {
      tips.push(`📈 Траты выросли на <b>${fmt(diff)}</b> (+${pct.toFixed(0)}%) к прошлому месяцу. Посмотри, что было разовым, а что тянет деньги каждый месяц.`);
    } else if (diff < -prevSpent * 0.1) {
      tips.push(`📉 Траты снизились на <b>${fmt(-diff)}</b> (−${pct.toFixed(0)}%) к прошлому месяцу. Эту разницу можно сразу направить в накопления.`);
    }
  }

  if (!state.goals.some(g => g.emergency) && baseIncome && left > 0) {
    tips.push(`🛟 Подушка безопасности пока не создана. Начни с ${fmt(left)} — это уже первый шаг к 3–6 месяцам расходов.`);
  }

  if (!tips.length) tips.push("🎉 Месяц прошёл спокойно: перерасхода нет. Зафиксируй результат и поставь цель на следующий месяц.");

  html += `<div class="card tip-card">
    <h3>💡 Советы на экономию</h3>
    <div>${tips.slice(0, 5).map(t => `<div class="advice-item">${t}</div>`).join("")}</div>
  </div>`;

  $("reportBody").innerHTML = html;
}
$("reportMonth").addEventListener("change", e => { reportMonth = e.target.value; renderReport(); });

/* ---------- plan: 50/30/20 ---------- */
function renderPlan() {
  const inc = monthlyIncome();
  const exp = monthExpenses();
  const needs = sum(exp.filter(e => catById(e.category).type === "needs"), e => e.amount);
  const wants = sum(exp.filter(e => catById(e.category).type === "wants"), e => e.amount);
  const savings = Math.max(0, inc - needs - wants);

  const parts = [
    { name: "Обязательное (норма ≤50%)", val: needs, limit: .5 },
    { name: "Желания (норма ≤30%)", val: wants, limit: .3 },
    { name: "Накопления (норма ≥20%)", val: savings, limit: .2, invert: true },
  ];
  $("rule503020").innerHTML = inc ? parts.map(p => {
    const pct = p.val / inc * 100;
    const ok = p.invert ? pct >= p.limit * 100 : pct <= p.limit * 100;
    return `<div class="rule-row">
      <div class="rule-head"><span>${p.name}</span>
        <span class="${ok ? "ok" : "over"}">${fmt(p.val)} · ${pct.toFixed(0)}% ${ok ? "✓" : "✗"}</span></div>
      <div class="progress"><div class="progress-fill ${ok ? "" : "danger"}" style="width:${Math.min(100, pct)}%"></div></div>
    </div>`;
  }).join("") : `<p class="empty">Укажи плановый доход или добавь приход на вкладке «Обзор».</p>`;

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
  const inc = monthlyIncome();
  const exp = monthExpenses();
  const spent = sum(exp, e => e.amount);

  if (!actualIncome() && (state.income || spent)) {
    tips.push(`💸 В этом месяце ещё не записано ни одного прихода. Отмечай зарплату, аванс и другие поступления на вкладке «Обзор» — так видно, сколько денег реально пришло.`);
  }

  if (inc) {
    const rate = (inc - spent) / inc * 100;
    if (rate < 20) tips.push(`📉 Норма сбережений ${rate.toFixed(0)}% при цели 20%. Отложи сразу после зарплаты ${fmt(inc * 0.2)} — и трать остаток, а не наоборот.`);

    const wantsByCat = {};
    exp.filter(e => catById(e.category).type === "wants").forEach(e => { wantsByCat[e.category] = (wantsByCat[e.category] || 0) + e.amount; });
    const top = Object.entries(wantsByCat).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] > inc * 0.05) {
      const cut = Math.round(top[1] * 0.2);
      tips.push(`✂️ «${catById(top[0]).name}» — уже ${fmt(top[1])} (${Math.round(top[1] / inc * 100)}% дохода). Сократи на 20%: это +${fmt(cut)}/мес в накопления, за год ${fmt(cut * 12)}.`);
    }
  }

  if (state.debts.length) {
    const minTotal = sum(state.debts, d => d.minPayment);
    if (inc && minTotal / inc > 0.3) {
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
  const inc = monthlyIncome();
  const free = inc ? inc - monthSpent : null;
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
  const inc = monthlyIncome();
  const loadPct = inc ? minTotal / inc * 100 : null;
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
  const incTotal = sum(state.incomes, i => i.amount);
  const monthInc = monthIncomes();
  const habitsOn = Object.values(state.habits || {}).filter(Boolean).length;
  const rows = [
    { key: "income",       show: state.income > 0,            label: "Плановый доход",        sub: fmt(state.income), btn: "Сбросить план" },
    { key: "incomes",      show: state.incomes.length > 0,    label: "Все приходы",           sub: `${cnt(state.incomes.length, "приход", "прихода", "приходов")} · ${fmt(incTotal)}`, btn: "Удалить все приходы" },
    { key: "incomesMonth", show: monthInc.length > 0,         label: "Приходы за этот месяц", sub: `${cnt(monthInc.length, "приход", "прихода", "приходов")} · ${fmt(sum(monthInc, i => i.amount))}`, btn: "Удалить за месяц" },
    { key: "expenses",     show: state.expenses.length > 0,   label: "Все траты",             sub: `${cnt(state.expenses.length, "запись", "записи", "записей")} · ${fmt(expTotal)}`, btn: "Удалить все траты" },
    { key: "month",        show: monthExp.length > 0,         label: "Траты за этот месяц",   sub: `${cnt(monthExp.length, "запись", "записи", "записей")} · ${fmt(sum(monthExp, e => e.amount))}`, btn: "Удалить за месяц" },
    { key: "goals",        show: state.goals.length > 0,      label: "Цели накопления",       sub: `${cnt(state.goals.length, "цель", "цели", "целей")} · накоплено ${fmt(sum(state.goals, g => g.saved))}`, btn: "Удалить цели" },
    { key: "debts",        show: state.debts.length > 0,      label: "Долги",                 sub: `${cnt(state.debts.length, "долг", "долга", "долгов")} · ${fmt(sum(state.debts, d => d.balance))}`, btn: "Удалить долги" },
    { key: "habits",       show: habitsOn > 0,                label: "Отмеченные правила",    sub: `${habitsOn} из ${HABITS.length}`, btn: "Сбросить правила" },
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
  income:       "Сбросить плановый доход? Приходы, траты, цели и долги останутся.",
  incomes:      "Удалить ВСЕ приходы? Это действие нельзя отменить.",
  incomesMonth: "Удалить приходы только за этот месяц? Прошлые месяцы останутся.",
  expenses:     "Удалить ВСЕ траты? Это действие нельзя отменить.",
  month:        "Удалить траты только за этот месяц? Прошлые месяцы останутся.",
  goals:        "Удалить все цели накопления?",
  debts:        "Удалить все долги из списка?",
  habits:       "Снять все галочки с правил?",
};
function wipeData(key) {
  if (!confirm(WIPE_CONFIRM[key])) return;
  if (key === "income") state.income = 0;
  if (key === "incomes") state.incomes = [];
  if (key === "incomesMonth") state.incomes = state.incomes.filter(i => monthKey(i.date) !== thisMonth);
  if (key === "expenses") state.expenses = [];
  if (key === "month") state.expenses = state.expenses.filter(e => monthKey(e.date) !== thisMonth);
  if (key === "goals") state.goals = [];
  if (key === "debts") state.debts = [];
  if (key === "habits") state.habits = {};
  save(); renderAll();
}
$("wipeAll").addEventListener("click", () => {
  if (!confirm("Стереть ВСЕ данные без возможности восстановления?")) return;
  if (!confirm("Точно? Плановый доход, приходы, траты, цели, долги и правила будут удалены.")) return;
  state = { income: 0, incomes: [], expenses: [], goals: [], debts: [], habits: {} };
  save(); renderAll();
});

/* ---------- delegated actions ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.wipe) wipeData(t.dataset.wipe);
  if (t.id === "incToggle") { incomesExpanded = !incomesExpanded; renderIncomes(); }
  if (t.dataset.delInc) { state.incomes = state.incomes.filter(x => x.id !== t.dataset.delInc); save(); renderAll(); }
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
function renderAll() { renderDashboard(); renderIncomes(); renderExpenses(); renderReport(); renderPlan(); renderDebts(); renderData(); }
renderAll();

/* ---------- PWA ---------- */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js");
}
