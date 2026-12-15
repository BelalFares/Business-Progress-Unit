/* Finance engine for the "Fin Tracking" workbook.
   1) fromWorkbook(): maps the sheets (Transactions, Budget, Reference) into plain data.
   2) period / monthly / wealth: re-implement the workbook's formulas (Dashboard, Monthly, Wealth)
      exactly, so the app shows the same numbers as the sheet, for any budget month.
   Nothing is added on top: no scores, projections or interpretations the workbook doesn't have.
   Runs unchanged in the browser and in Google Apps Script (backend/FinEngine.gs is a copy of this file),
   so it avoids browser-only APIs and the ?. / ?? operators. */
(function (root) {
  'use strict';
  const VERSION = 6; // bump when the numbers change; the app warns if the backend copy is older

  /* ---------- date helpers (UTC, ISO strings) ---------- */
  const D = (iso) => new Date(iso + 'T00:00:00Z');
  const iso = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  function edate(s, n) {
    const d = D(s), day = d.getUTCDate();
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
    const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(day, last));
    return iso(t);
  }
  const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  const round2 = (v) => Math.round(v * 100) / 100;

  /** spreadsheet serial date → ISO 'YYYY-MM-DD' (Excel and Google Sheets share the 1899-12-30 epoch) */
  function serialToISO(serial, date1904) {
    if (typeof serial !== 'number' || !isFinite(serial)) return '';
    return new Date(Date.UTC(1899, 11, 30) + (Math.floor(serial) + (date1904 ? 1462 : 0)) * 864e5).toISOString().slice(0, 10);
  }
  const opt = (o, k, d) => (o && o[k] != null ? o[k] : d);

  /* ---------- workbook → data ---------- */
  function fromWorkbook(wb) {
    const { sheets, date1904 } = wb;
    const find = (re) => Object.values(sheets).find((s) => re.test(s.name.trim()));
    const toISO = (v) => {
      if (typeof v === 'number') return serialToISO(v, date1904);
      if (typeof v === 'string') { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v) || null; if (m) return m[0]; const m2 = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v.trim()); if (m2) return `${m2[3]}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}`; }
      return '';
    };
    const str = (v) => (v == null ? '' : String(v).trim());
    const num = (v) => (typeof v === 'number' ? v : (v != null && v !== '' && !isNaN(+v) ? +v : null));
    const warnings = [];

    /* Transactions */
    const ts = find(/^transactions?$/i);
    if (!ts) throw new Error('No "Transactions" sheet found. Is this the Fin Tracking workbook?');
    const head = {};
    for (let c = 1; c <= ts.maxCol; c++) { const h = str(ts.get(c, 1)).toLowerCase(); if (h) head[h] = c; }
    const col = (...names) => names.map((n) => head[n]).find(Boolean);
    const C = { date: col('date'), type: col('type'), source: col('source', 'account'), amount: col('amount'), category: col('category'), sub: col('subcategory', 'sub category'), note: col('note', 'notes', 'description'), to: col('to source', 'to', 'to account') };
    if (!C.date || !C.type || !C.amount) throw new Error('The Transactions sheet needs Date, Type and Amount columns.');
    const tx = [];
    for (let r = 2; r <= ts.maxRow; r++) {
      const amount = num(ts.get(C.amount, r));
      const date = toISO(ts.get(C.date, r));
      const typeRaw = str(ts.get(C.type, r));
      if (amount == null && !date && !typeRaw) continue;
      if (amount == null || !date || !typeRaw) { warnings.push(`Transactions row ${r} skipped (missing date, type or amount).`); continue; }
      const type = typeRaw[0].toUpperCase() + typeRaw.slice(1).toLowerCase();
      tx.push({
        id: 'r' + r, row: r, date, type, amount,
        source: str(C.source && ts.get(C.source, r)), category: str(C.category && ts.get(C.category, r)),
        sub: str(C.sub && ts.get(C.sub, r)), note: str(C.note && ts.get(C.note, r)), to: str(C.to && ts.get(C.to, r)),
      });
    }

    /* Budget: four tables side by side, located by their header labels in row 1 */
    const bs = find(/^budget/i);
    const categories = [], subcats = [], sources = [], planned = [];
    if (bs) {
      const hdr = {};
      for (let c = 1; c <= bs.maxCol; c++) { const h = str(bs.get(c, 1)).toLowerCase(); if (h) (hdr[h] = hdr[h] || []).push(c); }
      const at = (label, nextLabel) => (hdr[label] || []).find((c) => !nextLabel || str(bs.get(c + 1, 1)).toLowerCase() === nextLabel);
      const eachRow = (fn) => { for (let r = 2; r <= bs.maxRow; r++) fn(r); };
      const cb = at('category', 'monthly budget');
      if (cb) eachRow((r) => { const n = str(bs.get(cb, r)); if (n) categories.push({ name: n, budget: num(bs.get(cb + 1, r)) || 0 }); });
      const sc = at('subcategory', 'category');
      if (sc) eachRow((r) => { const n = str(bs.get(sc, r)); if (n) subcats.push({ name: n, category: str(bs.get(sc + 1, r)) }); });
      const so = at('source');
      if (so) eachRow((r) => { const n = str(bs.get(so, r)); if (n) sources.push(n); });
      const it = at('item', 'category');
      if (it) eachRow((r) => {
        const amt = num(bs.get(it + 2, r));
        if (amt == null) return; // skips the "How to use" note row
        planned.push({ item: str(bs.get(it, r)), category: str(bs.get(it + 1, r)), amount: amt, from: toISO(bs.get(it + 3, r)), to: toISO(bs.get(it + 4, r)) });
      });
    } else warnings.push('No "Budget" sheet: budgets are empty.');
    // sources/categories also discovered from transactions so nothing is ever dropped
    tx.forEach((t) => {
      [t.source, t.type === 'Transfer' ? t.to : ''].forEach((s) => { if (s && !sources.includes(s)) sources.push(s); });
      if (t.type === 'Expense' && t.category && !categories.some((c) => c.name === t.category)) categories.push({ name: t.category, budget: 0, discovered: true });
      if (t.sub && !subcats.some((s) => s.name === t.sub)) subcats.push({ name: t.sub, category: t.category, discovered: true });
    });

    /* Reference: label in A, value in B, note in C; section headers have no value */
    const rs = find(/^reference|^settings/i);
    const refRows = [];
    if (rs) for (let r = 1; r <= rs.maxRow; r++) { const label = str(rs.get('A', r)); if (label) refRows.push({ label, value: rs.get('B', r), note: str(rs.get('C', r)) }); }
    const pick = (re) => refRows.find((x) => re.test(x.label));
    // the Reference sheet as it is: sections (rows with a label and no value) and their rows
    const reference = [];
    let sec = null;
    refRows.forEach((x) => {
      if (/^item$/i.test(x.label) && /^value$/i.test(str(x.value))) return; // table header
      if (x.value == null || x.value === '') { sec = { title: x.label, rows: [] }; reference.push(sec); return; }
      if (!sec) { sec = { title: '', rows: [] }; reference.push(sec); }
      const isDate = typeof x.value === 'number' && /date|gregorian|starts/i.test(x.label);
      const isPct = typeof x.value === 'number' && /%/.test(x.label);
      sec.rows.push({ label: x.label, value: isDate ? toISO(x.value) : x.value, kind: isDate ? 'date' : isPct ? 'pct' : typeof x.value === 'number' ? 'number' : 'text', note: x.note });
    });
    const val = (re, d = 0) => { const x = pick(re); const n = x ? num(x.value) : null; return n == null ? d : n; };
    const date = (re) => { const x = pick(re); return x ? toISO(x.value) : ''; };
    const owed = [];
    let section = '';
    refRows.forEach((x) => {
      if (x.value == null || x.value === '') { section = x.label; return; }
      if (/owed/i.test(section) && num(x.value) != null) {
        const m = /^(.*?)\s*\((EGP|SAR|USD)\)\s*$/i.exec(x.label);
        owed.push({ name: m ? m[1] : x.label, currency: m ? m[2].toUpperCase() : 'SAR', amount: num(x.value), note: x.note });
      }
    });
    const ref = {
      sarEgp: val(/SAR\s*(→|->|to)\s*EGP/i, 0), usdSar: val(/USD\s*(→|->|to)\s*SAR/i, 3.75),
      gold18: val(/gold\s*18k.*\/\s*gram/i), gold21: val(/gold\s*21k.*\/\s*gram/i), gold24: val(/gold\s*24k.*\/\s*gram/i),
      silver: val(/silver.*\/\s*gram/i), nisabGrams: val(/nisab.*silver\s*grams/i, 595), goldLoss: val(/gold\s*sale\s*deduction/i),
      egpCash: val(/^egp\s*cash/i), usdCash: val(/^usd\s*cash/i),
      g18: val(/gold\s*18k\s*owned/i), g21: val(/gold\s*21k\s*owned/i), g24: val(/gold\s*24k\s*owned/i),
      hawlStart: date(/nisab\s*reached.*gregorian/i), hawlHijri: str(opt(pick(/nisab\s*reached.*hijri/i), 'value', '')), hawlDays: val(/hawl\s*length/i, 354),
      salary: val(/^monthly\s*salary/i), planEnd: date(/plan\s*end\s*date/i), settlement: date(/settlement\s*date/i),
      fullSalary: val(/full\s*salary\s*after/i), fullSalaryStart: date(/full\s*salary\s*starts/i),
      bonus: val(/^bonus(?!\s*date)/i), bonusDate: date(/^bonus\s*date/i), // Monthly!B: + bonus in the period holding the bonus date
      monthStartDay: Math.min(28, Math.max(1, Math.round(val(/month\s*start\s*day/i, 1)))),
      ratesNote: opt(pick(/SAR\s*(→|->|to)\s*EGP/i), 'note', ''), goldNote: opt(pick(/gold\s*21k.*\/\s*gram/i), 'note', ''),
      planNote: opt(pick(/plan\s*end\s*date/i), 'note', ''),
    };
    if (!ref.sarEgp) warnings.push('SAR → EGP rate not found in Reference.');
    return { version: VERSION, tx, categories, subcats, sources, planned, ref, owed, reference, warnings };
  }

  /* ---------- periods (budget months, e.g. 27 Nov – 26 Dec) ---------- */
  function periodStartOf(fin, day) {
    const d = D(day), sd = fin.ref.monthStartDay || 1;
    let y = d.getUTCFullYear(), m = d.getUTCMonth();
    if (d.getUTCDate() < sd) m -= 1;
    return iso(new Date(Date.UTC(y, m, sd)));
  }
  function periodOf(fin, start) {
    const end = edate(start, 1); // exclusive
    return { start, end, last: addDays(end, -1), days: diffDays(start, end) };
  }
  const incomeFloor = (fin, p) => { const s = fin.ref.settlement ? addDays(fin.ref.settlement, 1) : ''; return s && s > p.start ? s : p.start; };
  const inP = (t, from, p) => t.date >= from && t.date < p.end;

  function plannedFor(fin, p, cat) {
    return sum(fin.planned.filter((x) => (cat == null || x.category === cat) && x.from && x.from <= p.last && (!x.to || x.to >= p.start)), (x) => x.amount);
  }
  function budgetFor(fin, p, cat) { return opt(fin.categories.find((c) => c.name === cat), 'budget', 0) + plannedFor(fin, p, cat); }
  function totalBudget(fin, p) { return sum(fin.categories, (c) => c.budget) + plannedFor(fin, p, null); }

  function statusOf(budget, spent) {
    const pct = budget ? spent / budget : 0;
    if (budget === 0 && spent > 0) return 'over';
    if (pct > 1) return 'over';
    if (pct >= 0.85) return 'near';
    return 'ok';
  }

  // The sheet's spending formulas are SUMIFS(…"Expense"…) − SUMIFS(…"Refund"…) with the same filters,
  // so a Refund row counts as negative spending; Income sums never include it.
  const isSpend = (t) => t.type === 'Expense' || t.type === 'Refund';
  const spendOf = (t) => (t.type === 'Expense' ? t.amount : t.type === 'Refund' ? -t.amount : 0);

  /** Everything the Dashboard sheet shows, for one budget month. */
  function period(fin, start, today) {
    const p = periodOf(fin, start);
    const floor = incomeFloor(fin, p);
    const txP = fin.tx.filter((t) => t.date >= p.start && t.date < p.end);
    const exp = txP.filter(isSpend);
    const income = sum(fin.tx.filter((t) => t.type === 'Income' && inP(t, floor, p)), (t) => t.amount);
    const spent = sum(exp, spendOf);
    const budget = totalBudget(fin, p);

    const categories = fin.categories.map((c) => {
      const b = budgetFor(fin, p, c.name), s = sum(exp.filter((t) => t.category === c.name), spendOf);
      return { name: c.name, base: c.budget, planned: b - c.budget, budget: b, spent: s, remaining: b - s, pct: b ? s / b : 0, status: statusOf(b, s), count: exp.filter((t) => t.category === c.name && t.type === 'Expense').length };
    });
    const uncategorized = sum(exp.filter((t) => !t.category), spendOf);

    const balanceOf = (src) => sum(fin.tx, (t) => (t.type === 'Income' && t.source === src ? t.amount : 0) - (t.source === src ? spendOf(t) : 0) + (t.type === 'Transfer' && t.to === src ? t.amount : 0) - (t.type === 'Transfer' && t.source === src ? t.amount : 0));
    const sources = fin.sources.map((s) => {
      const inc = sum(fin.tx.filter((t) => t.type === 'Income' && t.source === s && inP(t, floor, p)), (t) => t.amount);
      const out = sum(exp.filter((t) => t.source === s), spendOf);
      const tin = sum(txP.filter((t) => t.type === 'Transfer' && t.to === s), (t) => t.amount);
      const tout = sum(txP.filter((t) => t.type === 'Transfer' && t.source === s), (t) => t.amount);
      return { name: s, income: inc, spent: out, transfers: tin - tout, balance: balanceOf(s), share: income ? inc / income : 0 };
    });

    const subs = fin.subcats.map((s) => ({ name: s.name, category: s.category, spent: sum(exp.filter((t) => t.sub === s.name), spendOf), count: exp.filter((t) => t.sub === s.name && t.type === 'Expense').length }))
      .map((s) => ({ ...s, share: spent ? s.spent / spent : 0 }));

    const state = today < p.start ? 'future' : today >= p.end ? 'closed' : 'current';
    return {
      ...p, state,
      income, budget, spent, net: income - spent, remaining: budget - spent, used: budget ? spent / budget : 0,
      categories, uncategorized, sources, subs,
      balanceTotal: sum(sources, (s) => s.balance), tx: txP,
      transfersIn: sum(txP.filter((t) => t.type === 'Transfer'), (t) => t.amount),
    };
  }

  /** The Monthly sheet: plan vs actual savings per budget month until the plan end date. */
  function monthly(fin, today) {
    const r = fin.ref;
    const settleNext = r.settlement ? addDays(r.settlement, 1) : '';
    const opening = settleNext ? sum(fin.tx.filter((t) => t.type === 'Income' && t.date < settleNext), (t) => t.amount) : 0;
    let start = periodStartOf(fin, settleNext || (fin.tx.map((t) => t.date).sort()[0] || today));
    const end = r.planEnd || edate(start, 11);
    const rows = [];
    let planCum = opening, actualCum = opening;
    // one row per budget month up to the plan end date (the sheet has 66); 600 only guards against a bad date
    for (let i = 0; i < 600 && start <= end; i++) {
      const p = periodOf(fin, start);
      // Monthly!B: IF(start >= full salary start, full salary, salary) + IF(start <= bonus date < next start, bonus, 0)
      const expected = (r.fullSalaryStart && start >= r.fullSalaryStart ? r.fullSalary : r.salary)
        + (r.bonusDate && r.bonusDate >= start && r.bonusDate < p.end ? r.bonus : 0);
      const floor = incomeFloor(fin, p);
      const income = sum(fin.tx.filter((t) => t.type === 'Income' && inP(t, floor, p)), (t) => t.amount);
      const budget = totalBudget(fin, p);
      const spent = sum(fin.tx.filter((t) => isSpend(t) && inP(t, p.start, p)), spendOf);
      const started = start <= today;
      const plannedSaving = expected - budget;
      planCum += plannedSaving;
      if (started) actualCum += income - spent;
      rows.push({
        start, last: p.last, expected, income, budget, spent, started,
        variance: started ? budget - spent : null, saved: started ? income - spent : null,
        status: started ? (budget - spent >= 0 ? 'Under budget' : 'Over budget') : '',
        plannedSaving, planCum, actualCum: started ? actualCum : null,
        current: today >= p.start && today < p.end,
      });
      start = edate(start, 1);
    }
    const lastStarted = (limit) => rows.filter((x) => x.start <= limit).pop();
    return {
      opening, rows,
      planAtEnd: opt(lastStarted(end), 'planCum', opening),
      planToDate: opt(lastStarted(today), 'planCum', opening),
      totals: { expected: sum(rows, (x) => x.expected), income: sum(rows, (x) => x.income), budget: sum(rows, (x) => x.budget), spent: sum(rows, (x) => x.spent), variance: sum(rows, (x) => x.variance), saved: sum(rows, (x) => x.saved), plannedSaving: sum(rows, (x) => x.plannedSaving) },
    };
  }

  /** The Wealth sheet: net worth, zakat and the savings plan check. */
  function wealth(fin, today, mon) {
    const r = fin.ref;
    const sar = sum(fin.tx.filter((t) => t.type === 'Income'), (t) => t.amount) - sum(fin.tx, spendOf);
    const keep = 1 - (r.goldLoss || 0);
    const items = [
      { key: 'sar', label: 'SAR accounts', amount: sar, unit: 'SAR', value: sar },
      { key: 'egp', label: 'EGP cash', amount: r.egpCash, unit: 'EGP', value: r.sarEgp ? r.egpCash / r.sarEgp : 0 },
      { key: 'usd', label: 'USD cash', amount: r.usdCash, unit: 'USD', value: r.usdCash * r.usdSar },
      { key: 'g18', label: 'Gold 18K', amount: r.g18, unit: 'g', value: r.g18 * r.gold18 * keep, gold: true },
      { key: 'g21', label: 'Gold 21K', amount: r.g21, unit: 'g', value: r.g21 * r.gold21 * keep, gold: true },
      { key: 'g24', label: 'Gold 24K', amount: r.g24, unit: 'g', value: r.g24 * r.gold24 * keep, gold: true },
    ];
    const gold = sum(items.filter((x) => x.gold), (x) => x.value);
    const total = items.find((x) => x.key === 'sar').value + items.find((x) => x.key === 'egp').value + items.find((x) => x.key === 'usd').value + gold;
    const owed = fin.owed.map((o) => ({ ...o, value: o.currency === 'EGP' ? (r.sarEgp ? o.amount / r.sarEgp : 0) : o.currency === 'USD' ? o.amount * r.usdSar : o.amount }));
    const owedTotal = sum(owed, (o) => o.value);
    const nisabSAR = r.nisabGrams * r.silver;
    const reached = total >= nisabSAR;
    const due = r.hawlStart ? addDays(r.hawlStart, Math.round(r.hawlDays)) : '';
    const daysLeft = due ? diffDays(today, due) : null;
    const zakat = reached ? total * 0.025 : 0;
    const perMonth = daysLeft != null && daysLeft > 0 ? zakat / Math.max(1, Math.ceil(daysLeft / 30)) : zakat;
    const hawlProgress = r.hawlStart ? Math.min(1, Math.max(0, diffDays(r.hawlStart, today) / r.hawlDays)) : 0;
    return {
      items, sar, gold, total, owed, owedTotal, totalWithOwed: total + owedTotal,
      zakat: { nisabGrams: r.nisabGrams, nisabSAR, nisabEGP: nisabSAR * r.sarEgp, reached, start: r.hawlStart, hijri: r.hawlHijri, due, daysLeft, amount: zakat, perMonth, progress: hawlProgress },
      plan: { atEnd: mon.planAtEnd, toDate: mon.planToDate, actual: sar, gap: sar - mon.planToDate, gold, actualPlusGold: sar + gold },
    };
  }

  const STATUS = { ok: 'On Track', near: 'Near Limit', over: 'Over Budget' }; // the Dashboard's own labels

  /** The workbook's figures for the current budget month: what the backend returns as "stats". */
  function stats(fin, today) {
    const per = period(fin, periodStartOf(fin, today), today), mon = monthly(fin, today), wl = wealth(fin, today, mon);
    const r2 = (v) => (typeof v === 'number' ? round2(v) : v);
    return {
      asOf: today, engine: VERSION, transactions: fin.tx.length,
      dashboard: { periodStart: per.start, periodEnd: per.last, totalIncome: r2(per.income), totalBudget: r2(per.budget), totalSpent: r2(per.spent), netBalance: r2(per.net), budgetRemaining: r2(per.remaining), overallUsed: r2(per.used) },
      categories: per.categories.map((c) => ({ category: c.name, monthlyBudget: r2(c.budget), spent: r2(c.spent), remaining: r2(c.remaining), used: r2(c.pct), status: STATUS[c.status] })),
      sources: per.sources.map((s) => ({ source: s.name, totalIncome: r2(s.income), totalSpent: r2(s.spent), transfersNet: r2(s.transfers), currentBalance: r2(s.balance), shareOfIncome: r2(s.share) })),
      subcategories: per.subs.filter((s) => s.spent).map((s) => ({ subcategory: s.name, category: s.category, spent: r2(s.spent), shareOfSpend: r2(s.share) })),
      monthly: { openingBalance: r2(mon.opening), rows: mon.rows.map((x) => ({ periodStart: x.start, expectedSalary: x.expected, incomeReceived: r2(x.income), budget: r2(x.budget), spent: r2(x.spent), variance: r2(x.variance), saved: r2(x.saved), status: x.status, plannedSaving: r2(x.plannedSaving), planCumulative: r2(x.planCum), actualCumulative: r2(x.actualCum) })) },
      wealth: { sarAccounts: r2(wl.sar), goldIfSold: r2(wl.gold), totalWealth: r2(wl.total), owedToMe: r2(wl.owedTotal), totalIncludingOwed: r2(wl.totalWithOwed) },
      zakat: { nisabSAR: r2(wl.zakat.nisabSAR), nisabEGP: r2(wl.zakat.nisabEGP), nisabReached: wl.zakat.reached, hawlStart: wl.zakat.start, dueDate: wl.zakat.due, daysRemaining: wl.zakat.daysLeft, amount: r2(wl.zakat.amount), perMonth: r2(wl.zakat.perMonth) },
      savingsPlan: { planAtEnd: r2(wl.plan.atEnd), planToDate: r2(wl.plan.toDate), actual: r2(wl.plan.actual), gap: r2(wl.plan.gap), goldIfSold: r2(wl.plan.gold), actualPlusGold: r2(wl.plan.actualPlusGold) },
    };
  }

  root.FinEngine = { VERSION, STATUS, stats, serialToISO, fromWorkbook, periodStartOf, periodOf, period, monthly, wealth, edate, addDays, diffDays, round2 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
