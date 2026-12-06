/* Belal T. Fares: business command center, a single-page monitoring app (no dependencies).
   Cloud mode (config.js filled in): Google sign-in, business data saved to the "Command Center Data"
   sheet and finance read from the Fin Tracking sheet, both through the Apps Script connector.
   Local mode (config.js empty): data stays in this browser; finance comes from an .xlsx file.
   Either way localStorage keeps a copy so the app opens instantly. Export/Import gives a JSON backup. */
(function () {
  'use strict';

  const KEY = 'bpu.v2';
  const CFG = window.BPU_CONFIG || {};
  const CLOUD = !!(CFG.API_URL && CFG.GOOGLE_CLIENT_ID);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const todayISO = () => isoOf(new Date());
  function isoOf(dt) { const t = new Date(dt); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); return t.toISOString().slice(0, 10); }
  const addDays = (iso, n) => { const t = new Date(iso + 'T12:00:00'); t.setDate(t.getDate() + n); return isoOf(t); };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const fmtDate = (iso) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—';
  const fmtMin = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? ' ' + r + 'm' : ''}` : `${r}m`; };
  const initials = (s) => String(s || '?').replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- icons ---------------- */
  const ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
    up: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chevron: '<path d="M15 6l-6 6 6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    cloud: '<path d="M7 18a5 5 0 0 1-.7-9.95A6 6 0 0 1 17.7 9 4.5 4.5 0 0 1 17.5 18z"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  /* ---------------- state ---------------- */
  // an empty workspace: business plans are not in the public code, they come from Drive
  const EMPTY = () => ({
    version: 1,
    settings: { theme: 'light', dayHours: 8, baseCurrency: 'EGP', fx: { EGP: 1, SAR: 13.2, USD: 49.5 } },
    businesses: [], milestones: [], actions: [], decisions: [], logs: [], deps: [], risks: [], people: [], txns: [], audit: [],
    timer: { running: false, biz: '', start: 0 },
  });
  const Cloud = {
    session: localStorage.getItem(KEY + '.session') || '', me: readJSON(KEY + '.me'), rev: +(localStorage.getItem(KEY + '.rev') || 0),
    finRev: '', finError: '', status: 'idle', ready: false, dirty: false, pushing: false, syncing: false, lastSync: 0, timer: 0,
  };
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  let S = load();
  const UI = { collapsed: localStorage.getItem(KEY + '.sb') === '1', tab: localStorage.getItem(KEY + '.tab') || 'job', sub: {}, filter: { owner: '', milestone: '' }, fin: { biz: '', type: '', month: '' },
    finSub: localStorage.getItem(KEY + '.finSub') || 'overview', finPeriod: '', ftx: { q: '', scope: '', type: '', source: '', category: '', sub: '' }, subsAll: false };

  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { console.error(e); }
    return EMPTY();
  }
  function migrate(s) {
    const base = EMPTY();
    for (const k of Object.keys(base)) if (s[k] == null) s[k] = base[k];
    s.settings = Object.assign({}, base.settings, s.settings);
    s.settings.fx = Object.assign({}, base.settings.fx, s.settings.fx);
    return s;
  }
  function save() { saveLocal(); if (CLOUD) queuePush(); }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Local copy not saved', e); } }

  /* ---------------- cloud: sign-in and the Apps Script connector ---------------- */
  async function api(action, payload) {
    let res, body;
    try {
      res = await fetch(CFG.API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // a "simple" request: no CORS preflight
        body: JSON.stringify(Object.assign({ action, session: Cloud.session }, payload || {})),
      });
    } catch (e) { throw new Error('Cannot reach the server. Check your connection.'); }
    try { body = await res.json(); } catch (e) { throw new Error(`The server sent an unexpected reply (${res.status}).`); }
    if (!body.ok) {
      const err = new Error(body.error || 'Server error'); err.auth = !!body.auth;
      if (err.auth && action !== 'signin') signOut(body.error);
      throw err;
    }
    return body.data;
  }

  function setSync(status) {
    Cloud.status = status;
    const el = $('#sync'); if (el) el.outerHTML = syncBadge();
  }
  function syncBadge() {
    if (!CLOUD) return '';
    const [cls, label] = { ok: ['good', 'Saved to Drive'], saving: ['info', 'Saving…'], loading: ['info', 'Loading…'], error: ['bad', 'Not saved yet, retrying'] }[Cloud.status] || ['', 'Google Drive'];
    const who = Cloud.me ? `Signed in as ${esc(Cloud.me.email)}` : '';
    return `<span id="sync" class="sync ${cls}" role="status" aria-label="${label}" data-tt="${esc(`<div class='tt-title'>${label}</div>${who}`)}">${ic('cloud')}<span class="lbl">${label}</span></span>`;
  }

  function queuePush() {
    if (!Cloud.ready) return;
    Cloud.dirty = true;
    clearTimeout(Cloud.timer); Cloud.timer = setTimeout(push, 800);
    if (Cloud.status !== 'saving') setSync('saving');
  }
  async function push() {
    if (!Cloud.dirty || Cloud.pushing || !Cloud.session) return;
    Cloud.pushing = true; Cloud.dirty = false;
    const state = Object.assign({}, S); delete state.fin;
    try {
      const r = await api('save', { rev: Cloud.rev, state });
      if (r.conflict) { adoptState(r.state, r.rev); toast('Changed on another device: showing the newest version. Your last change here was not kept.', true); }
      else setRev(r.rev);
      setSync(Cloud.dirty ? 'saving' : 'ok');
    } catch (e) {
      if (!e.auth) { Cloud.dirty = true; setSync('error'); clearTimeout(Cloud.timer); Cloud.timer = setTimeout(push, 15000); }
    } finally {
      Cloud.pushing = false;
      if (Cloud.dirty && Cloud.status !== 'error') { clearTimeout(Cloud.timer); Cloud.timer = setTimeout(push, 300); }
    }
  }
  function setRev(rev) { Cloud.rev = rev; localStorage.setItem(KEY + '.rev', rev); }

  function adoptState(state, rev) {
    const fin = S.fin;
    S = migrate(state || EMPTY());
    if (fin) S.fin = fin;
    setRev(rev); saveLocal(); render();
  }
  function adoptFin(f, quiet) {
    if (!f) return;
    if (f.error) { Cloud.finError = f.error; if (UI.tab === 'finance') renderContent(); return; }
    Cloud.finError = '';
    if (f.unchanged) { if (S.fin && S.fin.source) S.fin.source.importedAt = Date.now(); return; }
    const changed = !!(S.fin && Cloud.finRev && Cloud.finRev !== f.rev);
    const fin = f.data;
    fin.source = { kind: 'drive', name: f.name || 'Fin Tracking', url: f.url, modified: f.readAt, importedAt: f.readAt };
    S.fin = fin; Cloud.finRev = f.rev; Cloud.finStats = f.stats;
    const r = fin.ref;
    if (r.sarEgp && (S.settings.fx.SAR !== r.sarEgp || S.settings.fx.USD !== +(r.sarEgp * r.usdSar).toFixed(2))) {
      S.settings.fx.SAR = r.sarEgp; S.settings.fx.USD = +(r.sarEgp * r.usdSar).toFixed(2); save();
    } else saveLocal();
    if (changed && !quiet) toast(`Fin Tracking changed: updated (${fin.tx.length} transactions)`);
    render();
  }

  async function bootstrap() {
    setSync('loading');
    try {
      const d = await api('bootstrap');
      Cloud.me = d.me; localStorage.setItem(KEY + '.me', JSON.stringify(d.me));
      Cloud.ready = true; Cloud.lastSync = Date.now();
      if (d.state) adoptState(d.state, d.rev); else { setRev(d.rev); render(); }
      adoptFin(d.fin, true);
      setSync('ok');
      if (d.engine !== FE.VERSION) toast(`The server's finance engine (v${d.engine}) differs from the app's (v${FE.VERSION}). Paste the latest FinEngine.gs into Apps Script and deploy a new version.`, true);
    } catch (e) {
      if (!e.auth) { setSync('error'); toast(e.message, true); setTimeout(() => { if (!Cloud.ready && Cloud.session) bootstrap(); }, 20000); }
    }
  }

  /** light poll: business data if another device changed it, finance if the sheet changed */
  async function syncNow(force) {
    if (!CLOUD || !Cloud.ready || Cloud.pushing || Cloud.dirty || Cloud.syncing) return;
    Cloud.syncing = true; Cloud.lastSync = Date.now();
    try {
      const d = await api('sync', { rev: Cloud.rev, finRev: force ? '' : Cloud.finRev });
      if (d.state && !Cloud.dirty && !Cloud.pushing) adoptState(d.state, d.rev);
      adoptFin(d.fin, !!force);
      if (Cloud.status === 'error') setSync('ok');
      return d;
    } catch (e) { if (force) toast(e.message, true); } finally { Cloud.syncing = false; }
  }

  function showSignIn(msg) {
    document.body.classList.add('signed-out');
    let el = $('#signin');
    if (!el) { el = document.createElement('div'); el.id = 'signin'; el.className = 'signin'; document.body.appendChild(el); }
    el.innerHTML = `<div class="card signin-card">
        <div class="brand-mark">BF</div>
        <div><h1>Belal T. Fares</h1><div class="muted">Command center</div></div>
        <div id="gsi-btn" class="gsi-btn"></div>
        <p class="signin-error" role="alert">${esc(msg || '')}</p>
        <div class="small muted signin-note">${ic('lock')} Approved Google accounts only. Your data stays in your Google Drive.</div>
      </div>`;
    loadGsi(() => {
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: false, callback: (r) => signIn(r.credential) });
      google.accounts.id.renderButton($('#gsi-btn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 260 });
      google.accounts.id.prompt();
    });
  }
  function loadGsi(cb) {
    if (window.google && google.accounts && google.accounts.id) { cb(); return; }
    let s = $('#gsi-script');
    if (!s) { s = document.createElement('script'); s.id = 'gsi-script'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; document.head.appendChild(s); }
    s.addEventListener('load', () => cb(), { once: true });
    s.addEventListener('error', () => { const e = $('.signin-error'); if (e) e.textContent = 'Could not load Google sign-in. Check your connection and reload.'; }, { once: true });
  }
  async function signIn(idToken) {
    const e = $('.signin-error'); if (e) e.textContent = 'Signing in…';
    try {
      const d = await api('signin', { idToken });
      Cloud.session = d.session; Cloud.me = d.me;
      localStorage.setItem(KEY + '.session', d.session); localStorage.setItem(KEY + '.me', JSON.stringify(d.me));
      document.body.classList.remove('signed-out'); const el = $('#signin'); if (el) el.remove();
      render();
      await bootstrap();
    } catch (err) { const el = $('.signin-error'); if (el) el.textContent = err.message; }
  }
  function signOut(msg) {
    if (Cloud.session && !msg) api('signout').catch(() => {});
    clearTimeout(Cloud.timer);
    Object.assign(Cloud, { session: '', me: null, ready: false, rev: 0, finRev: '', finError: '', dirty: false, status: 'idle' });
    [KEY, KEY + '.session', KEY + '.me', KEY + '.rev'].forEach((k) => localStorage.removeItem(k));
    S = EMPTY();
    if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
    showSignIn(msg);
  }
  function audit(biz, text) {
    S.audit.unshift({ id: uid('au'), ts: Date.now(), biz, text });
    if (S.audit.length > 1500) S.audit.length = 1500;
  }
  function commit(biz, text) { if (text) audit(biz, text); save(); render(); }

  const BIZ = (id) => S.businesses.find((b) => b.id === id);
  const bizColor = (b) => `var(--${(typeof b === 'string' ? BIZ(b) : b)?.color || 's6'})`;
  const of = (coll, biz) => S[coll].filter((x) => x.biz === biz);

  /* ---------------- metrics ---------------- */
  const isDone = (a) => a.status === 'done';
  const unmetDeps = (a) => (a.deps || []).map((id) => S.actions.find((x) => x.id === id)).filter((x) => x && !isDone(x));
  const isBlocked = (a) => !isDone(a) && (a.status === 'blocked' || unmetDeps(a).length > 0);
  const isOverdue = (a) => !isDone(a) && a.due && a.due < todayISO();
  function msProgress(m) {
    const acts = S.actions.filter((a) => a.milestoneId === m.id);
    if (m.status === 'done') return 100;
    if (!acts.length) return 0;
    return Math.round(100 * acts.filter(isDone).length / acts.length);
  }
  function minutesOn(biz, date) { return S.logs.filter((l) => l.biz === biz && l.date === date).reduce((s, l) => s + (+l.minutes || 0), 0); }
  function metrics(biz) {
    const acts = of('actions', biz), ms = of('milestones', biz);
    const done = acts.filter(isDone).length;
    const t = todayISO();
    const weekMin = of('logs', biz).filter((l) => l.date > addDays(t, -7)).reduce((s, l) => s + (+l.minutes || 0), 0);
    const lastLog = of('logs', biz).map((l) => l.date).sort().pop();
    const ref = lastLog || BIZ(biz)?.startDate || t;
    const stale = Math.max(0, daysBetween(ref, t));
    const overdue = acts.filter(isOverdue).length;
    const blocked = acts.filter(isBlocked).length;
    const msOver = ms.filter((m) => m.status !== 'done' && m.due && m.due < t).length;
    const health = clamp(100 - overdue * 10 - msOver * 12 - blocked * 4 - Math.max(0, stale - 2) * 4 - of('risks', biz).filter((r) => r.status === 'open' && r.likelihood * r.impact >= 16).length * 5, 0, 100);
    const nextMs = ms.filter((m) => m.status !== 'done').sort((a, b) => (a.due || '9').localeCompare(b.due || '9'))[0];
    return {
      total: acts.length, done, open: acts.length - done, overdue, blocked, msOver,
      progress: acts.length ? Math.round(100 * done / acts.length) : 0,
      pendingDecisions: of('decisions', biz).filter((d) => d.status === 'pending').length,
      waiting: of('deps', biz).filter((d) => d.status !== 'resolved').length,
      weekMin, todayMin: minutesOn(biz, t), stale, health, nextMs,
    };
  }
  const healthLabel = (h) => h >= 75 ? ['good', 'On track'] : h >= 50 ? ['warn', 'Needs attention'] : ['bad', 'At risk'];

  /* ---------------- money ---------------- */
  const toBase = (amt, cur) => (+amt || 0) * (S.settings.fx[cur] || 1) / (S.settings.fx[S.settings.baseCurrency] || 1);
  const money = (v, cur = S.settings.baseCurrency, compact) => {
    const n = Math.abs(v) >= 1e6 && compact ? (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : Math.abs(v) >= 1e4 && compact ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : Math.round(v).toLocaleString('en-US');
    return `${n} ${cur}`;
  };
  function spentOn(biz) { return S.txns.filter((t) => t.biz === biz && t.type !== 'income').reduce((s, t) => s + toBase(t.amount, t.currency), 0); }

  /* ---------------- schemas (forms) ---------------- */
  const opt = (arr) => arr.map((x) => Array.isArray(x) ? x : [x, x]);
  const owners = (biz) => { const b = BIZ(biz); const set = new Set(['Me']); if (b?.partner) set.add(b.partner); of('people', biz).forEach((p) => set.add(p.name)); return opt([...set]); };
  const msOptions = (biz) => [['', '— No milestone —'], ...of('milestones', biz).map((m) => [m.id, m.title])];
  const bizOptions = () => S.businesses.map((b) => [b.id, b.name]);
  const CATS = ['Capital injection', 'Rent & lease', 'Legal & licensing', 'Salaries', 'Inventory / stock', 'Equipment & fit-out', 'Branding & design', 'Marketing', 'Software & cloud', 'Research', 'Logistics', 'Salary', 'Sales revenue', 'Other'];

  const SCHEMA = {
    milestone: { coll: 'milestones', label: 'Milestone', fields: (b) => [
      { k: 'title', label: 'Milestone', req: 1, full: 1 },
      { k: 'desc', label: 'Definition of done', type: 'textarea', full: 1 },
      { k: 'due', label: 'Target date', type: 'date' },
      { k: 'status', label: 'Status', type: 'select', options: opt([['planned', 'Planned'], ['active', 'Active'], ['at-risk', 'At risk'], ['done', 'Done']]) },
      { k: 'owner', label: 'Owner', type: 'select', options: owners(b) },
    ] },
    action: { coll: 'actions', label: 'Action', fields: (b, item) => [
      { k: 'title', label: 'Action / next step', req: 1, full: 1 },
      { k: 'milestoneId', label: 'Milestone', type: 'select', options: msOptions(b) },
      { k: 'owner', label: 'Owner', type: 'select', options: owners(b) },
      { k: 'priority', label: 'Priority', type: 'select', options: opt([['P1', 'P1 — Critical'], ['P2', 'P2 — Important'], ['P3', 'P3 — Nice to have']]) },
      { k: 'status', label: 'Status', type: 'select', options: opt([['todo', 'To do'], ['doing', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done']]) },
      { k: 'due', label: 'Due date', type: 'date' },
      { k: 'estimate', label: 'Estimate (minutes)', type: 'number' },
      { k: 'deps', label: 'Depends on (must finish first)', type: 'multi', full: 1, options: of('actions', b).filter((a) => !item || a.id !== item.id).map((a) => [a.id, a.title + (isDone(a) ? ' ✓' : '')]) },
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
    ] },
    decision: { coll: 'decisions', label: 'Decision', fields: (b) => [
      { k: 'title', label: 'Decision to make', req: 1, full: 1 },
      { k: 'context', label: 'Context / why it matters', type: 'textarea', full: 1 },
      { k: 'options', label: 'Options considered', type: 'textarea', full: 1 },
      { k: 'decision', label: 'Decision taken', type: 'textarea', full: 1 },
      { k: 'rationale', label: 'Rationale', type: 'textarea', full: 1 },
      { k: 'status', label: 'Status', type: 'select', options: opt([['pending', 'Pending'], ['decided', 'Decided'], ['revisit', 'Revisit']]) },
      { k: 'impact', label: 'Impact', type: 'select', options: opt([['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]) },
      { k: 'date', label: 'Date', type: 'date' },
      { k: 'owner', label: 'Decision owner', type: 'select', options: owners(b) },
    ] },
    log: { coll: 'logs', label: 'Log entry', fields: () => [
      { k: 'date', label: 'Date', type: 'date' },
      { k: 'minutes', label: 'Time spent (minutes)', type: 'number' },
      { k: 'text', label: 'What did you do?', type: 'textarea', req: 1, full: 1 },
      { k: 'wins', label: 'Wins / progress', full: 1 },
      { k: 'blockers', label: 'Blockers', full: 1 },
    ] },
    dep: { coll: 'deps', label: 'Dependency', fields: () => [
      { k: 'title', label: 'Waiting on…', req: 1, full: 1 },
      { k: 'party', label: 'From whom (person, authority, supplier)' },
      { k: 'type', label: 'Type', type: 'select', options: opt([['external', 'External party'], ['internal', 'Internal / partner'], ['cross', 'Cross-business']]) },
      { k: 'status', label: 'Status', type: 'select', options: opt([['waiting', 'Waiting'], ['progress', 'In progress'], ['resolved', 'Resolved']]) },
      { k: 'expected', label: 'Expected by', type: 'date' },
      { k: 'linkedBiz', label: 'Linked business (cross-business)', type: 'select', options: [['', '—'], ...bizOptions()] },
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
    ] },
    risk: { coll: 'risks', label: 'Risk', fields: (b) => [
      { k: 'title', label: 'Risk', req: 1, full: 1 },
      { k: 'likelihood', label: 'Likelihood (1–5)', type: 'select', options: opt(['1', '2', '3', '4', '5']) },
      { k: 'impact', label: 'Impact (1–5)', type: 'select', options: opt(['1', '2', '3', '4', '5']) },
      { k: 'status', label: 'Status', type: 'select', options: opt([['open', 'Open'], ['mitigated', 'Mitigated'], ['closed', 'Closed']]) },
      { k: 'owner', label: 'Owner', type: 'select', options: owners(b) },
      { k: 'mitigation', label: 'Mitigation plan', type: 'textarea', full: 1 },
    ] },
    person: { coll: 'people', label: 'Person', fields: () => [
      { k: 'name', label: 'Name', req: 1 },
      { k: 'role', label: 'Role / responsibility' },
      { k: 'contact', label: 'Contact (phone / email)', full: 1 },
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
    ] },
    txn: { coll: 'txns', label: 'Transaction', fields: () => [
      { k: 'date', label: 'Date', type: 'date' },
      { k: 'biz', label: 'Business', type: 'select', options: bizOptions() },
      { k: 'type', label: 'Type', type: 'select', options: opt([['expense', 'Expense'], ['investment', 'Investment / capex'], ['income', 'Income']]) },
      { k: 'category', label: 'Category', list: CATS },
      { k: 'amount', label: 'Amount', type: 'number', req: 1 },
      { k: 'currency', label: 'Currency', type: 'select', options: opt(Object.keys(S.settings.fx)) },
      { k: 'note', label: 'Note', full: 1 },
    ] },
    biz: { coll: 'businesses', label: 'Business', fields: () => [
      { k: 'name', label: 'Name', req: 1 },
      { k: 'short', label: 'Short name (sidebar)' },
      { k: 'tagline', label: 'One-line description', full: 1 },
      { k: 'status', label: 'Stage', type: 'select', options: opt(['Idea', 'Planning', 'Setup', 'Launched', 'Operating', 'Paused']) },
      { k: 'startDate', label: 'Start date', type: 'date' },
      { k: 'partner', label: 'Partner (if any)' },
      { k: 'share', label: 'My ownership %', type: 'number' },
      { k: 'budget', label: `Budget (${S.settings.baseCurrency})`, type: 'number', help: 'Planned total spend to compare against in Financial Manager.' },
    ] },
    settings: { label: 'Settings', fields: () => [
      { k: 'dayHours', label: 'Daily work budget (hours)', type: 'number' },
      { k: 'baseCurrency', label: 'Reporting currency', type: 'select', options: opt(Object.keys(S.settings.fx)) },
      { k: 'fxSAR', label: 'EGP per 1 SAR', type: 'number', help: 'Used to convert SAR amounts.' },
      { k: 'fxUSD', label: 'EGP per 1 USD', type: 'number' },
    ] },
  };

  /* ---------------- render: shell ---------------- */
  function render() {
    document.documentElement.dataset.theme = S.settings.theme;
    $('.app').classList.toggle('sb-collapsed', UI.collapsed);
    renderSidebar(); renderTopbar(); renderContent();
  }

  function renderSidebar() {
    const nav = S.businesses.map((b) => {
      const m = metrics(b.id);
      const alert = m.overdue + m.msOver;
      return `<button class="nav-item ${UI.tab === b.id ? 'active' : ''}" data-act="tab" data-id="${b.id}" title="${esc(b.name)}">
        <span class="chip" style="background:${bizColor(b)}">${esc(initials(b.short || b.name).slice(0, 1))}</span>
        <span class="lbl">${esc(b.short || b.name)}</span>
        ${alert ? `<span class="badge-count" title="${alert} overdue">${alert}</span>` : `<span class="nav-meta num">${m.progress}%</span>`}
      </button>`;
    }).join('');
    $('#sidebar').innerHTML = `
      <div class="brand"><div class="brand-mark">BF</div><div class="brand-text"><h1>Belal T. Fares</h1><small>Command center</small></div></div>
      <div class="nav-label">Businesses</div>${nav}
      <div class="nav-label">Money</div>
      <button class="nav-item ${UI.tab === 'finance' ? 'active' : ''}" data-act="tab" data-id="finance" title="Financial Manager">
        <span class="chip" style="background:var(--s6)">${ic('wallet')}</span><span class="lbl">Financial Manager</span>${finAlerts() ? `<span class="badge-count" title="${finAlerts()} categories over budget">${finAlerts()}</span>` : ''}</button>
      <div class="sidebar-foot">
        <button class="nav-item" data-act="settings" title="Settings"><span class="chip plain">${ic('gear')}</span><span class="lbl">Settings</span></button>
        <button class="nav-item" data-act="export" title="Export backup"><span class="chip plain">${ic('down')}</span><span class="lbl">Export backup</span></button>
        <button class="nav-item" data-act="import" title="Import backup"><span class="chip plain">${ic('up')}</span><span class="lbl">Import backup</span></button>
        ${CLOUD && Cloud.me ? `<button class="nav-item" data-act="signout" title="Sign out (${esc(Cloud.me.email)})"><span class="chip plain">${ic('logout')}</span><span class="lbl">Sign out</span></button>` : ''}
        <button class="nav-item collapse-btn" data-act="collapse" title="${UI.collapsed ? 'Expand' : 'Collapse'} sidebar"><span class="chip plain">${ic('chevron')}</span><span class="lbl">Collapse</span></button>
      </div>`;
  }

  function finAlerts() {
    if (!S.fin) return 0;
    try { const t = todayISO(); return window.FinEngine.period(S.fin, window.FinEngine.periodStartOf(S.fin, t), t).categories.filter((c) => c.status === 'over' && c.spent > 0).length; } catch (e) { return 0; }
  }

  function renderTopbar() {
    const t = todayISO(), budget = (S.settings.dayHours || 8) * 60;
    const segs = S.businesses.map((b) => ({ b, m: minutesOn(b.id, t) })).filter((x) => x.m > 0);
    const used = segs.reduce((s, x) => s + x.m, 0);
    const scale = Math.max(budget, used);
    const track = segs.map((x) => `<div style="width:${100 * x.m / scale}%;background:${bizColor(x.b)}" data-tt="${esc(`<div class='tt-title'>${esc(x.b.name)}</div>${fmtMin(x.m)} today`)}"></div>`).join('');
    const left = budget - used;
    const tm = S.timer;
    $('#topbar').innerHTML = `
      <button class="btn round ghost menu-btn" data-act="menu" aria-label="Open menu">${ic('menu')}</button>
      <div class="today"><strong>${new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</strong><span>Daily time budget</span></div>
      <div class="daybar">
        <div class="daybar-head"><span class="num"><b style="color:var(--text-primary)">${fmtMin(used)}</b> of ${S.settings.dayHours}h logged today</span>
          <span class="num" style="color:${left < 0 ? 'var(--bad)' : 'inherit'}">${left >= 0 ? fmtMin(left) + ' left' : fmtMin(-left) + ' over budget'}</span></div>
        <div class="daybar-track" aria-label="Time logged today by business">${track}</div>
      </div>
      <div class="timer ${tm.running ? 'running' : ''}" title="Focus timer — logs a session when you stop it">
        <select id="timer-biz" ${tm.running ? 'disabled' : ''} aria-label="Timer business">${S.businesses.map((b) => `<option value="${b.id}" ${tm.biz === b.id ? 'selected' : ''}>${esc(b.short || b.name)}</option>`).join('')}</select>
        <span class="clock" id="clock">${tm.running ? clockText() : '00:00'}</span>
        <button class="btn round ${tm.running ? '' : 'primary'}" data-act="timer" aria-label="${tm.running ? 'Stop' : 'Start'} timer">${ic(tm.running ? 'stop' : 'play')}</button>
      </div>
      ${syncBadge()}
      <button class="btn round ghost" data-act="theme" aria-label="Toggle theme">${ic(S.settings.theme === 'dark' ? 'sun' : 'moon')}</button>`;
  }
  function clockText() {
    const s = Math.floor((Date.now() - S.timer.start) / 1000);
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }
  setInterval(() => { if (S.timer.running) { const c = $('#clock'); if (c) c.textContent = clockText(); } }, 1000);

  function renderContent() {
    const el = $('#content');
    if (UI.tab !== 'finance' && !BIZ(UI.tab)) UI.tab = S.businesses.length ? S.businesses[0].id : 'finance';
    if (CLOUD && !Cloud.ready && !S.fin && !S.businesses.length) el.innerHTML = `<div class="page"><div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Loading your workspace from Drive…</h3><p class="muted">This takes a few seconds the first time on a device.</p></div></div>`;
    else if (UI.tab === 'finance') el.innerHTML = `<div class="page">${financeView()}</div>`;
    else el.innerHTML = `<div class="page">${bizView(BIZ(UI.tab))}</div>`;
    el.style.setProperty('--biz', UI.tab === 'finance' ? 'var(--s6)' : bizColor(UI.tab));
    bindDnD();
  }

  /* ---------------- business view ---------------- */
  const SUBS = [['overview', 'Overview'], ['milestones', 'Milestones'], ['actions', 'Actions'], ['decisions', 'Decisions'], ['log', 'Daily log'], ['deps', 'Dependencies & risks'], ['team', 'Team']];

  function ring(pct, size = 60, stroke = 6, label = 'done', unit = '%', color = 'var(--biz)') {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = clamp(pct, 0, 100);
    return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}"/></svg>
      <div class="ring-label"><div>${pct}${unit}<small>${label}</small></div></div></div>`;
  }

  function bizView(b) {
    const sub = UI.sub[b.id] || 'overview';
    const m = metrics(b.id);
    const [hc, hl] = healthLabel(m.health);
    const counts = { milestones: of('milestones', b.id).length, actions: m.open, decisions: m.pendingDecisions, deps: m.waiting };
    const spent = spentOn(b.id);
    const nextMsTxt = m.nextMs ? `${esc(m.nextMs.title)} · ${dueText(m.nextMs.due)}` : 'No open milestone';
    return `
      <section class="card hero">
        ${ring(m.progress)}
        <div style="min-width:0">
          <h2>${esc(b.name)}</h2>
          <div class="tagline">${esc(b.tagline)}</div>
          <div class="hero-meta">
            <span class="pill ${hc}" title="Health score ${m.health}/100">${ic(hc === 'good' ? 'check' : 'alert')} ${hl} · ${m.health}</span>
            <span class="pill">${esc(b.status)}</span>
            ${b.partner ? `<span class="pill">${ic('users')} ${esc(b.partner)} · my share ${b.share}%</span>` : ''}
            <span class="pill">${ic('flag')} Next: ${nextMsTxt}</span>
            ${b.budget ? `<span class="pill ${spent > b.budget ? 'bad' : ''}">${ic('wallet')} ${money(spent, undefined, 1)} / ${money(b.budget, undefined, 1)}</span>` : ''}
          </div>
        </div>
        <div class="hero-actions">
          <button class="btn" data-act="add" data-type="log">${ic('clock')} Log</button>
          <button class="btn primary" data-act="add" data-type="action">${ic('plus')} Action</button>
          <button class="icon-btn" data-act="edit-biz" title="Edit business">${ic('edit')}</button>
        </div>
      </section>
      <nav class="subtabs">${SUBS.map(([k, l]) => `<button class="subtab ${sub === k ? 'active' : ''}" data-act="sub" data-id="${k}">${l}${counts[k] ? `<span class="c">${counts[k]}</span>` : ''}</button>`).join('')}</nav>
      ${({ overview: overviewView, milestones: milestonesView, actions: actionsView, decisions: decisionsView, log: logView, deps: depsView, team: teamView })[sub](b, m)}`;
  }

  function dueText(due, done) {
    if (!due) return '<span class="muted">no date</span>';
    if (done) return fmtDate(due);
    const n = daysBetween(todayISO(), due);
    if (n < 0) return `<span class="due over">${-n}d overdue</span>`;
    if (n === 0) return '<span class="due soon">today</span>';
    if (n <= 3) return `<span class="due soon">in ${n}d</span>`;
    return `${fmtDate(due)} <span class="muted">· ${n}d</span>`;
  }

  const kpi = (label, value, hint, cls = '') => `<div class="card kpi ${cls}"><div class="label">${label}</div><div class="value num">${value}</div><div class="hint">${hint}</div></div>`;

  function actionRow(a, opts = {}) {
    const ms = S.actions && S.milestones.find((m) => m.id === a.milestoneId);
    const blockers = unmetDeps(a);
    return `<div class="row">
      <button class="check ${isDone(a) ? 'on' : ''}" data-act="toggle" data-id="${a.id}" aria-label="Mark done">${isDone(a) ? ic('check') : ''}</button>
      <div class="grow">
        <div class="title" style="${isDone(a) ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${esc(a.title)}</div>
        <div class="meta"><span class="prio ${a.priority}">${a.priority}</span><span>${dueText(a.due, isDone(a))}</span>
          ${opts.showMs !== false && ms ? `<span>${ic('flag').replace('<svg', '<svg style="width:11px;height:11px;vertical-align:-1px"')} ${esc(ms.title)}</span>` : ''}
          <span>${esc(a.owner)}</span>${a.estimate ? `<span>~${fmtMin(a.estimate)}</span>` : ''}
          ${blockers.length ? `<span class="lock">${ic('lock')} waits on: ${esc(blockers.map((x) => x.title).join(', '))}</span>` : ''}
        </div>
      </div>
      <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="action" data-id="${a.id}" aria-label="Edit">${ic('edit')}</button></div>
    </div>`;
  }

  function nextActions(biz, n = 6) {
    const pr = { P1: 0, P2: 1, P3: 2 };
    return of('actions', biz).filter((a) => !isDone(a) && !isBlocked(a))
      .sort((a, b) => (isOverdue(b) - isOverdue(a)) || (pr[a.priority] - pr[b.priority]) || (a.due || '9').localeCompare(b.due || '9') || (b.status === 'doing') - (a.status === 'doing'))
      .slice(0, n);
  }

  function overviewView(b, m) {
    const ms = of('milestones', b.id).sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
    const waiting = of('deps', b.id).filter((d) => d.status !== 'resolved');
    const blocked = of('actions', b.id).filter(isBlocked);
    const recent = of('logs', b.id).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 4);
    const next = nextActions(b.id);
    return `
      <div class="grid kpis">
        ${kpi('Progress', m.progress + '%', `${m.done} of ${m.total} actions done`)}
        ${kpi('Open actions', m.open, `${of('actions', b.id).filter((a) => a.status === 'doing').length} in progress`)}
        ${kpi('Overdue', m.overdue + m.msOver, `${m.msOver} milestone${m.msOver === 1 ? '' : 's'} late`, m.overdue + m.msOver ? 'alert' : '')}
        ${kpi('Blocked', m.blocked, `${m.waiting} external waits`, m.blocked ? 'warnv' : '')}
        ${kpi('Pending decisions', m.pendingDecisions, 'awaiting a call', m.pendingDecisions ? 'warnv' : '')}
        ${kpi('Time this week', fmtMin(m.weekMin), of('logs', b.id).length ? `today ${fmtMin(m.todayMin)} · last log ${m.stale === 0 ? 'today' : m.stale + 'd ago'}` : 'no logs yet')}
      </div>
      <div class="grid two-col mt">
        <div class="stack">
          <div class="card">
            <div class="card-head"><h3>Next best actions</h3><span class="sub">unblocked · by urgency & priority</span></div>
            <div class="list">${next.length ? next.map((a) => actionRow(a)).join('') : '<div class="empty"><strong>Nothing actionable</strong>Add an action or unblock one.</div>'}</div>
            <form class="quick mt" data-form="quick-action"><input class="input" name="title" placeholder="Quick add a next step and press Enter…" autocomplete="off"><button class="btn primary">${ic('plus')}</button></form>
          </div>
          <div class="card">
            <div class="card-head"><h3>Time invested — last 14 days</h3><span class="sub num">${fmtMin(of('logs', b.id).filter((l) => l.date > addDays(todayISO(), -14)).reduce((s, l) => s + (+l.minutes || 0), 0))} total</span></div>
            ${activityChart(b)}
          </div>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-head"><h3>Milestone roadmap</h3><button class="btn sm ghost" data-act="sub" data-id="milestones">View all</button></div>
            ${ms.length ? `<div class="timeline">${ms.map((x) => {
              const late = x.status !== 'done' && x.due && x.due < todayISO();
              return `<div class="tl-item ${x.status === 'done' ? 'done' : x.status === 'active' ? 'active' : ''} ${late || x.status === 'at-risk' ? 'risk' : ''}">
                <div class="flex"><span class="t">${esc(x.title)}</span><span class="spacer"></span><span class="small num muted">${msProgress(x)}%</span></div>
                <div class="m">${dueText(x.due, x.status === 'done')}</div></div>`;
            }).join('')}</div>` : '<div class="empty">No milestones yet</div>'}
          </div>
          <div class="card">
            <div class="card-head"><h3>Waiting on</h3><span class="sub">${waiting.length + blocked.length} item(s)</span></div>
            <div class="list">
              ${waiting.map((d) => `<div class="row"><span class="pill warn">${d.type === 'cross' ? 'Cross' : d.type === 'external' ? 'External' : 'Internal'}</span><div class="grow"><div class="title">${esc(d.title)}</div><div class="meta"><span>${esc(d.party)}</span><span>${dueText(d.expected)}</span></div></div></div>`).join('')}
              ${blocked.map((a) => `<div class="row"><span class="lock">${ic('lock')}</span><div class="grow"><div class="title">${esc(a.title)}</div><div class="meta">${unmetDeps(a).length ? 'waits on ' + esc(unmetDeps(a).map((x) => x.title).join(', ')) : 'marked blocked'}</div></div></div>`).join('')}
              ${!waiting.length && !blocked.length ? '<div class="muted small">Nothing blocking — clear runway.</div>' : ''}
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Recent log</h3><button class="btn sm ghost" data-act="sub" data-id="log">Open log</button></div>
            <div class="list">${recent.length ? recent.map((l) => `<div class="row"><span class="small num muted" style="width:52px">${fmtDate(l.date)}</span><div class="grow"><div class="title" style="white-space:nowrap">${esc(l.text)}</div></div><span class="small num muted">${fmtMin(l.minutes)}</span></div>`).join('') : '<div class="muted small">No entries yet.</div>'}</div>
          </div>
        </div>
      </div>`;
  }

  function milestonesView(b) {
    const ms = of('milestones', b.id).sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
    const st = { planned: ['', 'Planned'], active: ['info', 'Active'], 'at-risk': ['bad', 'At risk'], done: ['good', 'Done'] };
    return `<div class="section-head"><h3>Milestones</h3><div class="tools"><button class="btn primary" data-act="add" data-type="milestone">${ic('plus')} Milestone</button></div></div>
      ${ms.length ? `<div class="cgrid">${ms.map((m) => {
        const acts = S.actions.filter((a) => a.milestoneId === m.id);
        const p = msProgress(m); const late = m.status !== 'done' && m.due && m.due < todayISO();
        const [c, l] = late ? ['bad', 'Late'] : st[m.status] || st.planned;
        return `<div class="card mcard">
          <div class="flex"><span class="pill ${c}">${l}</span><span class="spacer"></span>
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="milestone" data-id="${m.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="milestone" data-id="${m.id}" aria-label="Delete">${ic('trash')}</button></div></div>
          <div class="mtitle">${esc(m.title)}</div>
          ${m.desc ? `<div class="mdesc">${esc(m.desc)}</div>` : ''}
          <div class="flex small"><div class="bar" style="flex:1"><i style="width:${p}%"></i></div><span class="num">${p}%</span></div>
          <div class="list">${acts.slice(0, 5).map((a) => actionRow(a, { showMs: false })).join('')}${acts.length > 5 ? `<div class="small muted" style="padding-top:6px">+${acts.length - 5} more in Actions</div>` : ''}</div>
          <div class="mfoot"><span>${dueText(m.due, m.status === 'done')}</span><span>${acts.filter(isDone).length}/${acts.length} actions · ${esc(m.owner)}</span></div>
          <button class="btn sm ghost" data-act="add" data-type="action" data-ms="${m.id}">${ic('plus')} Add action to milestone</button>
        </div>`;
      }).join('')}</div>` : '<div class="empty"><strong>No milestones yet</strong>Break the business into 3–6 big outcomes with target dates.</div>'}`;
  }

  const COLS = [['todo', 'To do'], ['doing', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done']];
  function actionsView(b) {
    const f = UI.filter;
    let acts = of('actions', b.id);
    if (f.owner) acts = acts.filter((a) => a.owner === f.owner);
    if (f.milestone) acts = acts.filter((a) => a.milestoneId === f.milestone);
    const col = (a) => isDone(a) ? 'done' : isBlocked(a) ? 'blocked' : a.status;
    const pr = { P1: 0, P2: 1, P3: 2 };
    return `<div class="section-head"><h3>Actions board</h3><div class="tools">
        <select class="input" data-filter="milestone"><option value="">All milestones</option>${of('milestones', b.id).map((m) => `<option value="${m.id}" ${f.milestone === m.id ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select>
        <select class="input" data-filter="owner"><option value="">All owners</option>${owners(b.id).map(([v]) => `<option ${f.owner === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <button class="btn primary" data-act="add" data-type="action">${ic('plus')} Action</button></div></div>
      <div class="kanban">${COLS.map(([k, l]) => {
        const list = acts.filter((a) => col(a) === k).sort((x, y) => pr[x.priority] - pr[y.priority] || (x.due || '9').localeCompare(y.due || '9'));
        return `<div class="kcol" data-col="${k}"><div class="kcol-head"><span>${l}</span><span class="c">${list.length}</span></div>
          ${list.map((a) => {
            const ms = S.milestones.find((m) => m.id === a.milestoneId); const bl = unmetDeps(a);
            return `<div class="card kcard" draggable="true" data-id="${a.id}">
              <div class="ktop"><span class="ktitle" data-act="edit" data-type="action" data-id="${a.id}">${esc(a.title)}</span><div class="row-actions"><button class="icon-btn" data-act="edit" data-type="action" data-id="${a.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="action" data-id="${a.id}" aria-label="Delete">${ic('trash')}</button></div></div>
              ${ms ? `<div class="small muted">${esc(ms.title)}</div>` : ''}
              ${bl.length ? `<div class="lock">${ic('lock')} waits on ${esc(bl.map((x) => x.title).join(', '))}</div>` : ''}
              <div class="kmeta"><span class="prio ${a.priority}">${a.priority}</span><span>${dueText(a.due, isDone(a))}</span><span class="spacer"></span><span class="avatar" title="${esc(a.owner)}">${initials(a.owner)}</span></div>
            </div>`;
          }).join('')}</div>`;
      }).join('')}</div>
      <p class="small muted mt">Drag cards between columns, or tap a card to change its status. Actions with unfinished dependencies stay in <b>Blocked</b> automatically until those are done.</p>`;
  }

  function decisionsView(b) {
    const ds = of('decisions', b.id).sort((x, y) => (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1) || (y.date || '').localeCompare(x.date || ''));
    const st = { pending: 'warn', decided: 'good', revisit: 'info' };
    return `<div class="section-head"><h3>Decision log</h3><div class="tools"><button class="btn primary" data-act="add" data-type="decision">${ic('plus')} Decision</button></div></div>
      ${ds.length ? `<div class="dlist">${ds.map((d) => `<div class="card dcard">
        <div class="dhead"><div class="flex"><span class="pill ${st[d.status]}">${d.status[0].toUpperCase() + d.status.slice(1)}</span><span class="dtitle">${esc(d.title)}</span></div>
          <div class="flex"><span class="pill ${d.impact === 'high' ? 'bad' : ''}">${esc(d.impact)} impact</span><span class="small muted num">${fmtDate(d.date)} · ${esc(d.owner)}</span>
          <span class="row-actions"><button class="icon-btn" data-act="edit" data-type="decision" data-id="${d.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="decision" data-id="${d.id}" aria-label="Delete">${ic('trash')}</button></span></div></div>
        <dl class="dbody">
          ${d.context ? `<dt>Context</dt><dd>${esc(d.context)}</dd>` : ''}
          ${d.options ? `<dt>Options</dt><dd>${esc(d.options)}</dd>` : ''}
          ${d.decision ? `<dt>Decision</dt><dd><b>${esc(d.decision)}</b></dd>` : ''}
          ${d.rationale ? `<dt>Rationale</dt><dd>${esc(d.rationale)}</dd>` : ''}
        </dl></div>`).join('')}</div>` : '<div class="empty"><strong>No decisions logged</strong>Record every important call with its context and reasoning.</div>'}`;
  }

  function logView(b) {
    const logs = of('logs', b.id).sort((x, y) => y.date.localeCompare(x.date));
    const days = {};
    logs.forEach((l) => (days[l.date] = days[l.date] || []).push(l));
    const au = S.audit.filter((a) => a.biz === b.id).slice(0, 30);
    return `<div class="grid two-col">
      <div>
        <div class="section-head"><h3>Daily progress log</h3><div class="tools"><button class="btn primary" data-act="add" data-type="log">${ic('plus')} Entry</button></div></div>
        <form class="quick" data-form="quick-log" style="margin-bottom:16px">
          <input class="input" name="text" placeholder="What did you move forward today?" autocomplete="off">
          <input class="input" name="minutes" type="number" min="0" placeholder="min" style="max-width:80px">
          <button class="btn primary">Log</button></form>
        ${Object.keys(days).length ? Object.entries(days).map(([date, ls]) => `<div class="log-day"><h4>${new Date(date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}<span class="pill num">${fmtMin(ls.reduce((s, l) => s + (+l.minutes || 0), 0))}</span></h4>
          ${ls.map((l) => `<div class="card log-entry"><div class="lm">${fmtMin(l.minutes)}${l.kind === 'session' ? '<br><span class="muted">timer</span>' : ''}</div>
            <div><div class="lt">${esc(l.text)}</div>${l.wins ? `<div class="lx">✓ ${esc(l.wins)}</div>` : ''}${l.blockers ? `<div class="lx" style="color:var(--warn)">⚠ ${esc(l.blockers)}</div>` : ''}</div>
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="log" data-id="${l.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="log" data-id="${l.id}" aria-label="Delete">${ic('trash')}</button></div></div>`).join('')}</div>`).join('') : '<div class="empty"><strong>No log entries</strong>Log even 10 minutes — consistency beats intensity.</div>'}
      </div>
      <div class="card" style="align-self:start"><div class="card-head"><h3>Change history</h3><span class="sub">automatic audit trail</span></div>
        <div class="list audit">${au.length ? au.map((a) => `<div class="row"><span class="num muted" style="width:96px;flex:none">${new Date(a.ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span><span class="grow">${esc(a.text)}</span></div>`).join('') : '<div class="muted">No changes yet.</div>'}</div></div>
    </div>`;
  }

  function depsView(b) {
    const ds = of('deps', b.id).sort((x, y) => (x.status === 'resolved') - (y.status === 'resolved') || (x.expected || '9').localeCompare(y.expected || '9'));
    const rs = of('risks', b.id).sort((x, y) => y.likelihood * y.impact - x.likelihood * x.impact);
    const chains = of('actions', b.id).filter((a) => (a.deps || []).length);
    const sev = (s) => s >= 15 ? 'bad' : s >= 8 ? 'warn' : '';
    const typeL = { external: 'External', internal: 'Internal', cross: 'Cross-business' };
    // risk matrix counts (open only)
    const cnt = {}; rs.filter((r) => r.status === 'open').forEach((r) => { const k = r.impact + '-' + r.likelihood; cnt[k] = (cnt[k] || 0) + 1; });
    let matrix = '';
    for (let imp = 5; imp >= 1; imp--) {
      matrix += `<div class="ax">${imp}</div>`;
      for (let lik = 1; lik <= 5; lik++) {
        const s = imp * lik, c = cnt[imp + '-' + lik] || 0;
        const bg = s >= 15 ? 'var(--bad-soft)' : s >= 8 ? 'var(--warn-soft)' : 'var(--surface-3)';
        matrix += `<div class="cell" style="background:${bg}" title="Impact ${imp} × Likelihood ${lik}">${c || ''}</div>`;
      }
    }
    matrix += `<div></div>${[1, 2, 3, 4, 5].map((n) => `<div class="ax">${n}</div>`).join('')}`;
    return `<div class="grid two-col">
      <div class="stack">
        <div class="card"><div class="card-head"><h3>Dependencies — what you're waiting on</h3><button class="btn sm primary" data-act="add" data-type="dep">${ic('plus')} Dependency</button></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Item</th><th>Type</th><th>From</th><th>Expected</th><th>Status</th><th></th></tr></thead><tbody>
          ${ds.length ? ds.map((d) => `<tr style="${d.status === 'resolved' ? 'opacity:.55' : ''}"><td><b>${esc(d.title)}</b>${d.notes ? `<div class="small muted">${esc(d.notes)}</div>` : ''}</td>
            <td>${d.type === 'cross' && d.linkedBiz ? `<span class="chip-biz"><i style="background:${bizColor(d.linkedBiz)}"></i>${esc(BIZ(d.linkedBiz)?.short || '')}</span>` : typeL[d.type] || ''}</td>
            <td>${esc(d.party)}</td><td class="num">${d.status === 'resolved' ? fmtDate(d.expected) : dueText(d.expected)}</td>
            <td><span class="pill ${d.status === 'resolved' ? 'good' : d.status === 'progress' ? 'info' : 'warn'}">${{ waiting: 'Waiting', progress: 'In progress', resolved: 'Resolved' }[d.status]}</span></td>
            <td class="r" style="white-space:nowrap"><span class="row-actions"><button class="icon-btn" data-act="edit" data-type="dep" data-id="${d.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="dep" data-id="${d.id}" aria-label="Delete">${ic('trash')}</button></span></td></tr>`).join('') : '<tr><td colspan="6" class="muted">No dependencies.</td></tr>'}
          </tbody></table></div></div>
        <div class="card"><div class="card-head"><h3>Action dependency chains</h3><span class="sub">set in each action's "Depends on"</span></div>
          <div class="list">${chains.length ? chains.map((a) => `<div class="row"><div class="grow"><div class="title">${isDone(a) ? '✓ ' : isBlocked(a) ? '🔒 ' : ''}${esc(a.title)}</div>
            <div class="meta">needs: ${a.deps.map((id) => { const x = S.actions.find((y) => y.id === id); return x ? `<span style="color:${isDone(x) ? 'var(--good)' : 'var(--warn)'}">${isDone(x) ? '✓' : '○'} ${esc(x.title)}</span>` : ''; }).join(' ')}</div></div></div>`).join('') : '<div class="muted small">No linked actions yet.</div>'}</div></div>
      </div>
      <div class="stack">
        <div class="card"><div class="card-head"><h3>Risk heat map</h3><span class="sub">impact ↑ · likelihood →</span></div><div class="matrix">${matrix}</div></div>
        <div class="card"><div class="card-head"><h3>Risk register</h3><button class="btn sm primary" data-act="add" data-type="risk">${ic('plus')} Risk</button></div>
          <div class="list">${rs.length ? rs.map((r) => `<div class="row" style="${r.status !== 'open' ? 'opacity:.55' : ''}"><span class="pill ${sev(r.likelihood * r.impact)} num" title="Likelihood × impact">${r.likelihood * r.impact}</span>
            <div class="grow"><div class="title">${esc(r.title)}</div><div class="meta"><span>${esc(r.status)}</span><span>${esc(r.owner)}</span></div>${r.mitigation ? `<div class="small muted" style="margin-top:3px">↳ ${esc(r.mitigation)}</div>` : ''}</div>
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="risk" data-id="${r.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="risk" data-id="${r.id}" aria-label="Delete">${ic('trash')}</button></div></div>`).join('') : '<div class="muted small">No risks recorded.</div>'}</div></div>
      </div></div>`;
  }

  function teamView(b) {
    const ps = of('people', b.id);
    return `<div class="section-head"><h3>People you rely on</h3><div class="tools"><button class="btn primary" data-act="add" data-type="person">${ic('plus')} Person</button></div></div>
      ${ps.length ? `<div class="cgrid">${ps.map((p) => {
        const acts = S.actions.filter((a) => a.biz === b.id && a.owner === p.name);
        const open = acts.filter((a) => !isDone(a)), late = open.filter(isOverdue);
        return `<div class="card mcard"><div class="flex"><span class="avatar" style="width:36px;height:36px;font-size:13px">${initials(p.name)}</span><div class="grow"><div class="mtitle">${esc(p.name)}</div><div class="small muted">${esc(p.role)}</div></div>
          <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="person" data-id="${p.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="person" data-id="${p.id}" aria-label="Delete">${ic('trash')}</button></div></div>
          ${p.contact ? `<div class="small">${esc(p.contact)}</div>` : ''}${p.notes ? `<div class="mdesc">${esc(p.notes)}</div>` : ''}
          <div class="flex small"><span class="pill">${open.length} open</span>${late.length ? `<span class="pill bad">${late.length} overdue</span>` : ''}<span class="pill good">${acts.length - open.length} done</span></div>
          <div class="list">${open.slice(0, 4).map((a) => actionRow(a)).join('')}</div></div>`;
      }).join('')}</div>` : '<div class="empty"><strong>No people yet</strong>Add partners and trusted individuals, then assign them actions to track their delivery.</div>'}`;
  }

  /* ---------------- charts ---------------- */
  // Bar with 4px rounded data-end, square at the baseline.
  function barPath(x, y, w, h, r = 4) {
    if (h <= 0) return '';
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  /** Real pixel width a chart will get, so SVG text stays at its CSS size on every screen. */
  function chartW(kind) {
    const content = $('#content');
    const mobile = innerWidth <= 720;
    const inner = (content ? content.clientWidth : 900) - (mobile ? 24 : 40);
    const pageW = Math.min(inner, 1480);
    const card = mobile ? 26 : 30;
    const w = kind === 'half' && innerWidth > 1080 ? (pageW - 12) * 0.6 - card : pageW - card;
    return Math.max(280, Math.round(w));
  }
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p; return 10 * p; }

  function activityChart(b) {
    const t = todayISO(), days = [];
    for (let i = 13; i >= 0; i--) { const d = addDays(t, -i); days.push({ d, m: minutesOn(b.id, d) }); }
    const W = chartW('half'), H = 150, L = 34, B = 22, T = 8, max = niceMax(Math.max(60, ...days.map((x) => x.m)));
    const bw = (W - L) / days.length, y = (v) => T + (H - T - B) * (1 - v / max);
    const ticks = [0, max / 2, max];
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes logged per day for ${esc(b.name)}">
      ${ticks.map((v) => `<line class="gridline" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmtMin(v)}</text>`).join('')}
      ${days.map((x, i) => {
        const bx = L + i * bw + bw * 0.2, w = bw * 0.6, h = (H - T - B) * x.m / max;
        const label = new Date(x.d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
        return `<rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent" data-tt="${esc(`<div class='tt-title'>${label}</div>${fmtMin(x.m)}`)}"/>
          <path d="${barPath(bx, y(x.m), w, h)}" fill="var(--biz)" pointer-events="none"/>
          ${i % 2 === 1 || i === 13 ? `<text class="axis-text" x="${bx + w / 2}" y="${H - 6}" text-anchor="middle">${x.d === t ? 'Today' : new Date(x.d + 'T12:00:00').getDate()}</text>` : ''}`;
      }).join('')}</svg></div>`;
  }

  function cashflowChart(months) {
    if (!months.some((m) => m.inc || m.out)) return '<div class="empty"><strong>No transactions yet</strong>Add income, expenses or investments and the monthly cash flow appears here.</div>';
    const W = chartW('half'), H = 220, L = 54, B = 24, T = 10;
    const max = niceMax(Math.max(1000, ...months.flatMap((m) => [m.inc, m.out])));
    const gw = (W - L) / months.length, y = (v) => T + (H - T - B) * (1 - v / max);
    const bw = Math.min(26, gw * 0.3);
    return `<div class="legend" style="margin-bottom:8px"><span><i style="background:var(--s1)"></i>Income</span><span><i style="background:var(--s2)"></i>Outflow (expenses + investment)</span></div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly income versus outflow">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${money(v, '', 1).trim()}</text>`).join('')}
      ${months.map((m, i) => {
        const cx = L + i * gw + gw / 2;
        const tt = `<div class='tt-title'>${m.label}</div><div class='tt-row'><span><i style='background:var(--s1)'></i>Income</span><b>${money(m.inc)}</b></div><div class='tt-row'><span><i style='background:var(--s2)'></i>Outflow</span><b>${money(m.out)}</b></div><div class='tt-row'><span>Net</span><b>${money(m.inc - m.out)}</b></div>`;
        return `<rect x="${L + i * gw}" y="${T}" width="${gw}" height="${H - T - B}" fill="transparent" data-tt="${esc(tt)}"/>
          <path d="${barPath(cx - bw - 1, y(m.inc), bw, H - B - y(m.inc))}" fill="var(--s1)" pointer-events="none"/>
          <path d="${barPath(cx + 1, y(m.out), bw, H - B - y(m.out))}" fill="var(--s2)" pointer-events="none"/>
          <text class="axis-text" x="${cx}" y="${H - 6}" text-anchor="middle">${m.short}</text>`;
      }).join('')}</svg></div>`;
  }

  /* ---------------- finance view ---------------- */
  /* ================= Financial Manager — personal finances from the Fin Tracking workbook ================= */
  const FE = window.FinEngine;
  const sar = (v, dec = 0) => `${(+v || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })} SAR`;
  const sar2 = (v) => sar(v, 2);
  const pctf = (v) => `${Math.round((v || 0) * 100)}%`;
  const fdt = (s, o = { day: 'numeric', month: 'short' }) => (s ? new Date(s + 'T12:00:00').toLocaleDateString('en-GB', o) : '—');
  const periodLabel = (p) => `${fdt(p.start)} – ${fdt(p.last, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const lvl = (score) => (score >= 75 ? 'good' : score >= 50 ? 'warn' : 'bad');
  const ST = { ok: ['good', 'On track', 'check'], near: ['warn', 'Near limit', 'alert'], over: ['bad', 'Over budget', 'alert'] };
  function catStatus(c, per) {
    if (c.budget === 0 && c.spent === 0) return ['', 'No budget', 'info'];
    if (per.state === 'current' && c.budget > 0 && c.status === 'ok' && c.pct > per.elapsed + 0.25) return ['warn', 'Ahead of pace', 'alert'];
    return ST[c.status];
  }
  const INS = { bad: ['bad', 'alert'], warn: ['warn', 'alert'], info: ['info', 'info'], good: ['good', 'check'] };
  const ttRows = (title, rows) => `<div class='tt-title'>${esc(title)}</div>` + rows.map(([k, v, c]) => `<div class='tt-row'><span>${c ? `<i style='background:${c}'></i>` : ''}${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  function relTime(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    if (m < 1440) return `${Math.round(m / 60)}h ago`;
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function finModel() {
    if (!S.fin) return null;
    const t = todayISO();
    const start = UI.finPeriod || FE.periodStartOf(S.fin, t);
    const per = FE.period(S.fin, start, t);
    const mon = FE.monthly(S.fin, t);
    const wl = FE.wealth(S.fin, t, mon);
    const hl = FE.health(per, mon, wl, S.fin);
    const ins = FE.insights(S.fin, per, mon, wl, t, (v) => sar(v, Math.abs(v) < 100 ? 2 : 0));
    return { t, per, mon, wl, hl, ins };
  }

  const FIN_SUBS = [['overview', 'Overview'], ['tx', 'Transactions'], ['budget', 'Budget'], ['savings', 'Savings plan'], ['wealth', 'Wealth & Zakat'], ['ventures', 'Ventures']];

  function financeView() {
    const sub = UI.finSub || 'overview';
    const M = finModel();
    const src = S.fin?.source;
    const showPeriod = M && ['overview', 'tx', 'budget'].includes(sub);
    const counts = M ? { overview: M.ins.filter((i) => i.level === 'bad' || i.level === 'warn').length, tx: M.per.tx.length } : {};
    const hero = `<section class="card hero fin-hero">
        ${M ? ring(M.hl.score, 60, 6, 'health', '', `var(--${M.hl.level})`) : `<div class="hero-icon">${ic('wallet')}</div>`}
        <div style="min-width:0"><h2>Financial Manager</h2>
          <div class="tagline">${M ? `Personal finances from your ${CLOUD ? 'Fin Tracking sheet (read-only)' : 'workbook'}. Overall: <b>${M.hl.label}</b>` : CLOUD ? 'Your Fin Tracking sheet in Google Drive, read-only.' : 'Connect your Fin Tracking workbook to see your financial health.'}</div>
          <div class="hero-meta">
            ${src && src.kind === 'drive' ? `<a class="pill link" href="${esc(src.url)}" target="_blank" rel="noopener" title="Open the Fin Tracking sheet · last read ${esc(new Date(src.importedAt).toLocaleString('en-GB'))}">${ic('file')} ${esc(src.name)} · read ${relTime(src.importedAt)}</a>` : ''}
            ${src && src.kind !== 'drive' ? `<span class="pill" title="Last read ${esc(new Date(src.importedAt).toLocaleString('en-GB'))} · file saved ${esc(new Date(src.modified).toLocaleString('en-GB'))}">${ic('file')} ${esc(src.name)} · synced ${relTime(src.importedAt)}</span>` : ''}
            ${UI.finNeedsAccess ? `<span class="pill warn">${ic('alert')} Click Refresh to allow reading the file</span>` : ''}
            ${M ? `<span class="pill">${S.fin.tx.length} transactions</span><span class="pill">1 SAR = ${S.fin.ref.sarEgp} EGP</span>` : ''}
          </div></div>
        <div class="hero-actions">
          ${showPeriod ? periodSwitch(M.per) : ''}
          ${S.fin ? `<button class="btn" data-act="fin-refresh" title="Re-read ${CLOUD ? 'the sheet from Drive' : 'the workbook'}">${ic('refresh')} Refresh</button>` : ''}
          ${CLOUD ? '' : `<button class="btn ${S.fin ? 'ghost' : 'primary'}" data-act="fin-link" title="${S.fin ? 'Choose a different workbook file' : 'Choose your workbook'}">${ic('link')} ${S.fin ? 'Change file' : 'Connect workbook'}</button>`}
        </div>
      </section>
      <nav class="subtabs">${FIN_SUBS.map(([k, l]) => `<button class="subtab ${sub === k ? 'active' : ''}" data-act="fin-sub" data-id="${k}">${l}${counts[k] ? `<span class="c">${counts[k]}</span>` : ''}</button>`).join('')}</nav>`;
    if (sub === 'ventures') return hero + venturesView();
    if (!M) return hero + finConnect();
    return hero + ({ overview: finOverview, tx: finTx, budget: finBudget, savings: finSavings, wealth: finWealth })[sub](M);
  }

  function finRange() {
    const f = S.fin, t = todayISO();
    const first = f.ref.settlement ? FE.addDays(f.ref.settlement, 1) : (f.tx.map((x) => x.date).sort()[0] || t);
    const last = f.ref.planEnd && f.ref.planEnd > t ? f.ref.planEnd : t;
    return { min: FE.periodStartOf(f, first), max: FE.periodStartOf(f, last) };
  }
  function periodSwitch(p) {
    const rg = finRange();
    return `<div class="period-switch" role="group" aria-label="Budget month">
      <button class="icon-btn" data-act="fin-period" data-dir="-1" aria-label="Previous month" ${p.start <= rg.min ? 'disabled' : ''}>${ic('chevron')}</button>
      <button class="period-label num" data-act="fin-period" data-dir="0" title="Jump to the current month">${periodLabel(p)}${p.state === 'current' ? '' : `<span class="pill ${p.state === 'future' ? 'info' : ''}">${p.state === 'future' ? 'upcoming' : 'closed'}</span>`}</button>
      <button class="icon-btn flip" data-act="fin-period" data-dir="1" aria-label="Next month" ${p.start >= rg.max ? 'disabled' : ''}>${ic('chevron')}</button></div>`;
  }

  function finConnect() {
    if (CLOUD) return Cloud.finError ? `<div class="card connect">
      <div class="hero-icon" style="background:var(--warn)">${ic('alert')}</div>
      <h3>Fin Tracking isn't connected yet</h3>
      <p class="muted">${esc(Cloud.finError)}</p>
      <button class="btn primary" data-act="fin-refresh">${ic('refresh')} Try again</button>
    </div>` : `<div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Reading Fin Tracking from Drive…</h3></div>`;
    return `<div class="card connect">
      <div class="hero-icon">${ic('file')}</div>
      <h3>Connect your Fin Tracking workbook</h3>
      <p class="muted">Choose <b>Fin Tracking.xlsx</b>. It is read in this browser only and never uploaded anywhere.${'showOpenFilePicker' in window ? ' The app remembers the file, so <b>Refresh</b> picks up your latest saves.' : ''}</p>
      <button class="btn primary" data-act="fin-link">${ic('link')} Choose workbook</button>
      <div class="small muted">or drop the .xlsx file anywhere on this page</div>
    </div>`;
  }

  /* ---------- Overview ---------- */
  function finOverview(M) {
    const { per, wl, hl, ins } = M;
    const over = per.categories.filter((c) => c.status === 'over' && c.spent > 0).length;
    const perDay = per.daysLeft > 0 ? Math.max(0, per.remaining) / per.daysLeft : 0;
    return `
      <div class="grid kpis">
        ${kpi('Income', sar(per.income), per.state === 'future' ? 'month not started' : 'received this month')}
        ${kpi('Spent', sar(per.spent), `${pctf(per.used)} of ${sar(per.budget)} budget`, per.used > 1 ? 'alert' : per.used >= 0.85 ? 'warnv' : '')}
        ${kpi('Budget remaining', sar(per.remaining), per.state === 'current' ? `${sar(perDay)}/day for ${per.daysLeft} days` : per.state === 'closed' ? 'month closed' : '', per.remaining < 0 ? 'alert' : '')}
        ${kpi('Net balance', sar(per.net), 'income − spent this month', per.net < 0 ? 'alert' : '')}
        ${kpi('Projected spend', sar(per.projected), per.state === 'current' ? `${pctf(per.budget ? per.projected / per.budget : 0)} of budget by month end` : 'actual for the month', per.projected > per.budget ? 'alert' : '')}
        ${kpi('Net worth', sar(wl.total), `${sar(wl.totalWithOwed)} with money owed`)}
      </div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>Spending pace</h3><span class="sub">${per.state === 'current' ? `day ${per.daysElapsed} of ${per.days}` : periodLabel(per)}</span></div>${paceChart(per)}</div>
        <div class="card"><div class="card-head"><h3>Financial health</h3><span class="pill ${hl.level}">${ic(hl.level === 'good' ? 'check' : 'alert')} ${hl.label} · ${hl.score}</span></div>
          <div class="factors">${hl.factors.map((f) => `<div class="factor">
            <div class="flex"><span class="grow">${esc(f.label)} <span class="muted small">· weight ${f.weight}%</span></span><span class="num small"><b>${Math.round(f.score)}</b>/100</span></div>
            <div class="meter"><i class="${lvl(f.score)}" style="width:${Math.max(2, f.score)}%"></i></div>
            <div class="small muted">${esc(f.detail)}</div></div>`).join('')}</div></div>
      </div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>Budget health</h3><span class="sub">${over ? `${over} over · ` : ''}${pctf(per.used)} used</span></div>${budgetHealth(per)}</div>
        <div class="card"><div class="card-head"><h3>Investigate</h3><span class="sub">${ins.length} finding${ins.length === 1 ? '' : 's'}</span></div>${insightList(ins)}</div>
      </div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>Where it went</h3><span class="sub">by subcategory · ${sar(per.spent)}</span></div>${subBars(per)}</div>
        <div class="card"><div class="card-head"><h3>Accounts</h3><span class="sub">all-time balance ${sar2(per.balanceTotal)}</span></div>${accounts(per)}</div>
      </div>`;
  }

  function budgetHealth(per) {
    return `<div class="list">${per.categories.map((c) => {
      const [cls, label, icon] = catStatus(c, per);
      return `<div class="brow" data-tt="${esc(ttRows(c.name, [['Spent', sar2(c.spent)], ['Budget', sar2(c.budget)], ...(c.planned ? [['Incl. planned extras', sar2(c.planned)]] : []), ['Remaining', sar2(c.remaining)], ['Purchases', String(c.count)]]))}">
        <div class="flex"><b class="grow">${esc(c.name)}</b><span class="num small">${sar(c.spent)} <span class="muted">/ ${sar(c.budget)}</span></span><span class="pill ${cls}">${ic(icon)} ${label}</span></div>
        <div class="meter">${c.budget || c.spent ? `<i class="${cls}" style="width:${Math.max(c.spent ? 2 : 0, Math.min(100, (c.budget ? c.pct : 1) * 100))}%"></i>` : ''}${per.state === 'current' ? `<b class="pace-mark" style="left:${per.elapsed * 100}%"></b>` : ''}</div>
      </div>`;
    }).join('')}</div>${per.state === 'current' ? '<div class="small muted mt">The thin marker shows how much of the month has passed. A bar past it means that category is spending faster than the month.</div>' : ''}`;
  }

  function insightList(ins) {
    if (!ins.length) return '<div class="empty"><strong>Nothing to investigate</strong>Your numbers look clean.</div>';
    return `<div class="list insights">${ins.map((i) => `<div class="row ins">
      <span class="ins-ic ${INS[i.level][0]}">${ic(INS[i.level][1])}</span>
      <div class="grow"><div class="title wrap">${esc(i.title)}</div><div class="small muted">${esc(i.detail)}</div></div></div>`).join('')}</div>`;
  }

  function subBars(per) {
    const list = per.subs.filter((s) => s.spent > 0).sort((a, b) => b.spent - a.spent);
    if (!list.length) return '<div class="empty"><strong>No spending</strong>Nothing has been spent this month yet.</div>';
    const max = list[0].spent, shown = UI.subsAll ? list : list.slice(0, 8);
    return `<div class="hbars">${shown.map((s) => `<div class="hbar" data-tt="${esc(ttRows(s.name, [['Category', s.category || '—'], ['Spent', sar2(s.spent)], ['Purchases', String(s.count)], ['Share of spending', pctf(s.share)]]))}">
        <div class="hbar-l"><span class="title">${esc(s.name)}</span><span class="muted small">${esc(s.category)}</span></div>
        <div class="hbar-t"><i style="width:${Math.max(1.5, (s.spent / max) * 100)}%"></i></div>
        <div class="hbar-v num">${sar(s.spent)} <span class="muted">${pctf(s.share)}</span></div></div>`).join('')}</div>
      ${list.length > 8 ? `<button class="btn sm ghost mt" data-act="subs-all">${UI.subsAll ? 'Show top 8' : `Show all ${list.length}`}</button>` : ''}`;
  }

  function accounts(per) {
    return `<div class="list">${per.sources.map((s) => `<div class="row">
      <span class="chip-src">${esc(s.name.slice(0, 4))}</span>
      <div class="grow"><div class="flex"><b class="grow">${esc(s.name)}</b><b class="num ${s.balance < 0 ? 'neg' : ''}">${sar2(s.balance)}</b></div>
        <div class="meta"><span class="up">+${sar(s.income)} in</span><span>−${sar(s.spent)} spent</span>${s.transfers ? `<span>${s.transfers > 0 ? '+' : '−'}${sar(Math.abs(s.transfers))} transfers</span>` : ''}${s.share ? `<span>${pctf(s.share)} of income</span>` : ''}</div></div></div>`).join('')}</div>
      <div class="small muted mt">Figures for this month; balance is all-time (income − spending ± transfers).</div>`;
  }

  /* ---------- charts ---------- */
  function paceChart(per) {
    if (!per.budget && !per.spent) return '<div class="empty">No budget or spending for this month.</div>';
    const W = chartW('half'), H = innerWidth <= 720 ? 200 : 230, L = 44, R = 14, T = 16, B = 24, n = per.days;
    const upto = per.state === 'future' ? 0 : per.daysElapsed;
    const actualEnd = upto ? per.daily[upto - 1].cum : 0;
    const max = niceMax(Math.max(per.budget, per.projected, actualEnd) * 1.06);
    const x = (i) => L + ((W - L - R) * i) / n, y = (v) => T + (H - T - B) * (1 - v / max);
    const pts = [[0, 0], ...per.daily.slice(0, upto).map((d, i) => [i + 1, d.cum])];
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const proj = per.state === 'current' && upto < n ? `<path d="M${x(upto)},${y(actualEnd)}L${x(n)},${y(per.projected)}" stroke="var(--s1)" stroke-width="2" stroke-dasharray="5 5" fill="none" opacity=".7"/>
      <circle cx="${x(n)}" cy="${y(per.projected)}" r="4" fill="var(--surface-1)" stroke="var(--s1)" stroke-width="2"/>
      <text class="axis-text" x="${x(n) - 6}" y="${y(per.projected) - 8}" text-anchor="end">Projected ${sar(per.projected)}</text>` : '';
    const ticks = [0, max / 2, max];
    const xl = (W < 420 ? [0, 14, n - 1] : [0, 7, 14, 21, n - 1]).filter((v, i, a) => v < n && a.indexOf(v) === i);
    const hits = per.daily.map((d, i) => `<rect x="${x(i)}" y="${T}" width="${(W - L - R) / n}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(fdt(d.day, { weekday: 'short', day: 'numeric', month: 'short' }), [['Spent that day', sar2(d.spent)], ...(i < upto ? [['Spent so far', sar2(d.cum), 'var(--s1)']] : []), ['Even pace', sar(per.budget * (i + 1) / n)]]))}"/>`).join('');
    return `<div class="legend" style="margin-bottom:6px"><span><i style="background:var(--s1)"></i>Cumulative spend</span><span><i class="dash"></i>Even pace to budget</span></div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative spending against the budget for ${esc(periodLabel(per))}">
      ${ticks.map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'K' : Math.round(v)}</text>`).join('')}
      ${xl.map((i) => `<text class="axis-text" x="${x(i + 0.5)}" y="${H - 6}" text-anchor="middle">${fdt(addDays(per.start, i))}</text>`).join('')}
      ${per.budget ? `<line x1="${L}" x2="${W - R}" y1="${y(per.budget)}" y2="${y(per.budget)}" stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="2 4"/>
        <text class="axis-text" x="${L + 4}" y="${y(per.budget) - 6}">Budget ${sar(per.budget)}</text>
        <path d="M${x(0)},${y(0)}L${x(n)},${y(per.budget)}" stroke="var(--text-muted)" stroke-width="1.5" stroke-dasharray="5 4" fill="none"/>` : ''}
      ${per.state === 'current' ? `<line x1="${x(upto)}" x2="${x(upto)}" y1="${T}" y2="${H - B}" stroke="var(--border-strong)" stroke-width="1"/><text class="axis-text" x="${x(upto)}" y="${T - 4}" text-anchor="middle">Today</text>` : ''}
      ${proj}
      ${upto ? `<path d="${line}" stroke="var(--s1)" stroke-width="2.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${x(upto)}" cy="${y(actualEnd)}" r="4.5" fill="var(--s1)" stroke="var(--surface-1)" stroke-width="2"/>
        <text class="axis-text" x="${x(upto) + 8}" y="${y(actualEnd) + 14}" style="fill:var(--text-primary);font-weight:600">${sar(actualEnd)}</text>` : ''}
      ${hits}</svg></div>`;
  }

  function dailyChart(per) {
    const W = chartW('full'), H = 170, L = 40, R = 8, T = 10, B = 22, n = per.days;
    const max = niceMax(Math.max(50, ...per.daily.map((d) => d.spent)));
    const bw = (W - L - R) / n, y = (v) => T + (H - T - B) * (1 - v / max);
    const upto = per.state === 'future' ? 0 : per.daysElapsed;
    const avg = upto ? per.spent / upto : 0;
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending per day">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`).join('')}
      ${per.daily.map((d, i) => `<rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(fdt(d.day, { weekday: 'short', day: 'numeric', month: 'short' }), [['Spent', sar2(d.spent)], ['Purchases', String(d.count)]]))}"/>
        <path d="${barPath(L + i * bw + bw * 0.18, y(d.spent), bw * 0.64, (H - T - B) * d.spent / max)}" fill="var(--s1)" pointer-events="none"/>
        ${(i % (W < 420 ? 14 : 7) === 0 && i < n - 3) || i === n - 1 ? `<text class="axis-text" x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${fdt(d.day)}</text>` : ''}`).join('')}
      ${avg ? `<line x1="${L}" x2="${W - R}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--text-muted)" stroke-dasharray="4 4"/><text class="axis-text" x="${W - R}" y="${y(avg) - 5}" text-anchor="end">avg ${sar(avg)}/day</text>` : ''}
      </svg></div>`;
  }

  function planChart(mon) {
    const rows = mon.rows; if (!rows.length) return '<div class="empty">No plan months.</div>';
    const W = chartW('full'), H = innerWidth <= 720 ? 210 : 250, L = 44, R = 16, T = 14, B = 24, n = rows.length;
    const max = niceMax(Math.max(...rows.map((r) => Math.max(r.planCum, r.actualCum || 0))) * 1.05);
    const x = (i) => L + ((W - L - R) * (i + 0.5)) / n, y = (v) => T + (H - T - B) * (1 - v / max);
    const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const plan = rows.map((r, i) => [i, r.planCum]);
    const act = rows.map((r, i) => [i, r.actualCum]).filter((p) => p[1] != null);
    return `<div class="legend" style="margin-bottom:6px"><span><i style="background:var(--s2)"></i>Plan (cumulative)</span><span><i style="background:var(--s1)"></i>Actual (cumulative)</span></div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative savings, plan against actual">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v ? Math.round(v / 1000) + 'K' : '0'}</text>`).join('')}
      ${rows.map((r, i) => `<text class="axis-text" x="${x(i)}" y="${H - 6}" text-anchor="middle">${fdt(r.start)}</text>`).join('')}
      <path d="${path(plan)}" stroke="var(--s2)" stroke-width="2" fill="none"/>
      ${plan.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4" fill="var(--s2)" stroke="var(--surface-1)" stroke-width="2"/>`).join('')}
      ${act.length ? `<path d="${path(act)}" stroke="var(--s1)" stroke-width="2.5" fill="none"/>${act.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4.5" fill="var(--s1)" stroke="var(--surface-1)" stroke-width="2"/>`).join('')}` : ''}
      <text class="axis-text" x="${x(n - 1)}" y="${y(plan[n - 1][1]) - 10}" text-anchor="end">${sar(plan[n - 1][1])}</text>
      ${rows.map((r, i) => `<rect x="${L + ((W - L - R) * i) / n}" y="${T}" width="${(W - L - R) / n}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(`${fdt(r.start)} – ${fdt(r.last)}`, [['Plan', sar(r.planCum), 'var(--s2)'], ...(r.actualCum != null ? [['Actual', sar(r.actualCum), 'var(--s1)'], ['Gap', sar(r.actualCum - r.planCum)]] : [['Actual', 'not started']])]))}"/>`).join('')}
      </svg></div>`;
  }

  /* ---------- Transactions ---------- */
  function finTx(M) {
    const f = UI.ftx, fin = S.fin;
    let rows = (f.scope === 'all' ? fin.tx : M.per.tx).slice();
    const kind = (t) => (t.refund ? 'Refund' : t.type);
    if (f.type) rows = rows.filter((t) => kind(t) === f.type);
    if (f.source) rows = rows.filter((t) => t.source === f.source || t.to === f.source);
    if (f.category) rows = rows.filter((t) => t.category === f.category);
    if (f.sub) rows = rows.filter((t) => t.sub === f.sub);
    if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((t) => [t.note, t.category, t.sub, t.source, t.to, String(t.amount)].some((v) => (v || '').toLowerCase().includes(q))); }
    rows.sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row);
    UI.ftxRows = rows;
    const flagged = new Map(M.ins.filter((i) => i.ref).map((i) => [i.ref, i.title]));
    const total = (type) => rows.filter((t) => kind(t) === type).reduce((s, t) => s + Math.abs(t.amount), 0);
    const opt = (k, list, label) => `<select class="input" data-ftx="${k}" aria-label="${label}"><option value="">${label}</option>${list.map((v) => `<option ${f[k] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
    const subs = fin.subcats.filter((s) => !f.category || s.category === f.category).map((s) => s.name);
    return `
      ${f.scope !== 'all' ? `<div class="card"><div class="card-head"><h3>Spending per day</h3><span class="sub">${periodLabel(M.per)}</span></div>${dailyChart(M.per)}</div>` : ''}
      <div class="card mt">
        <div class="section-head"><h3>Transactions</h3><div class="tools">
          <input class="input" data-ftx="q" type="search" placeholder="Search notes, amounts…" value="${esc(f.q)}" style="width:180px">
          <select class="input" data-ftx="scope" aria-label="Range"><option value="">This month</option><option value="all" ${f.scope === 'all' ? 'selected' : ''}>All time</option></select>
          ${opt('type', ['Income', 'Expense', 'Refund', 'Transfer'], 'All types')}
          ${opt('source', fin.sources, 'All accounts')}
          ${opt('category', fin.categories.map((c) => c.name), 'All categories')}
          ${opt('sub', subs, 'All subcategories')}
          <button class="btn" data-act="ftx-csv" title="Export these rows">${ic('down')} CSV</button>
        </div></div>
        <div class="flex small" style="flex-wrap:wrap;margin-bottom:8px">
          <span class="pill">${rows.length} rows</span>
          <span class="pill good">+${sar2(total('Income'))} income</span>
          ${total('Expense') || !total('Refund') ? `<span class="pill">−${sar2(total('Expense'))} spent</span>` : ''}
          ${total('Refund') ? `<span class="pill good">+${sar2(total('Refund'))} refunded</span>` : ''}
          ${total('Transfer') ? `<span class="pill info">${sar2(total('Transfer'))} transferred</span>` : ''}
          <span class="spacer"></span><span class="muted">${CLOUD ? 'Add or edit transactions in the Fin Tracking sheet: the app picks them up within a minute, or press Refresh.' : 'Add or edit transactions in the workbook, then press Refresh.'}</span>
        </div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Type</th><th>Account</th><th>Category</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>
        ${rows.length ? rows.map((t) => {
          const flag = flagged.get(t.row);
          return `<tr class="${flag ? 'flag' : ''}" ${flag ? `data-tt="${esc(`<div class='tt-title'>Flagged</div>${esc(flag)}`)}"` : ''}>
            <td class="num" style="white-space:nowrap">${fdt(t.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
            <td><span class="pill ${t.type === 'Income' || t.refund ? 'good' : t.type === 'Transfer' ? 'info' : ''}">${esc(kind(t))}</span></td>
            <td style="white-space:nowrap">${esc(t.source)}${t.type === 'Transfer' ? ` → ${t.to ? esc(t.to) : '<span class="due over">?</span>'}` : ''}</td>
            <td>${t.category ? `${esc(t.category)}<div class="small muted">${esc(t.sub)}</div>` : '<span class="muted">—</span>'}</td>
            <td class="note" dir="auto">${flag ? `<span class="lock">${ic('alert')}</span> ` : ''}${esc(t.note)}</td>
            <td class="r num amount ${t.type === 'Income' || t.refund ? 'in' : ''}" style="white-space:nowrap">${t.type === 'Income' || t.refund ? '+' : t.type === 'Expense' ? '−' : '⇄ '}${sar2(Math.abs(t.amount))}</td></tr>`;
        }).join('') : '<tr><td colspan="6" class="muted">No transactions match.</td></tr>'}
        </tbody></table></div>
      </div>`;
  }

  /* ---------- Budget ---------- */
  function finBudget(M) {
    const fin = S.fin, per = M.per;
    const periods = M.mon.rows.filter((r) => r.started).map((r) => FE.period(fin, r.start, M.t));
    const closed = periods.filter((p) => p.state === 'closed');
    const avg = closed.length ? closed.reduce((s, p) => s + p.spent, 0) / closed.length : null;
    const base = fin.categories.reduce((s, c) => s + c.budget, 0);
    const extras = per.budget - base;
    return `
      <div class="grid kpis">
        ${kpi('Monthly budget', sar(base), `${fin.categories.length} categories`)}
        ${kpi('Planned extras', sar(extras), extras ? 'one-off or temporary, this month' : 'none this month')}
        ${kpi('Budget this month', sar(per.budget), periodLabel(per))}
        ${kpi('Spent this month', sar(per.spent), `${pctf(per.used)} used`, per.used > 1 ? 'alert' : per.used >= 0.85 ? 'warnv' : '')}
        ${kpi('Average month', avg == null ? '—' : sar(avg), avg == null ? 'shows after the first full month' : `${closed.length} closed month${closed.length === 1 ? '' : 's'}`)}
        ${kpi('Uncategorised', sar(per.uncategorized), 'spent without a category', per.uncategorized ? 'warnv' : '')}
      </div>
      <div class="card mt"><div class="card-head"><h3>Category budgets</h3><span class="sub">${periodLabel(per)}</span></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Category</th><th class="r">Monthly</th><th class="r">Extras</th><th class="r">Spent</th><th class="r">Remaining</th><th style="min-width:140px">Used</th><th>Status</th><th>Subcategories</th></tr></thead><tbody>
        ${per.categories.map((c) => {
          const [cls, label, icon] = catStatus(c, per);
          return `<tr><td><b>${esc(c.name)}</b></td><td class="r num">${sar(c.base)}</td><td class="r num">${c.planned ? sar(c.planned) : '—'}</td><td class="r num">${sar2(c.spent)}</td>
            <td class="r num ${c.remaining < 0 ? 'neg' : ''}">${sar2(c.remaining)}</td>
            <td><div class="flex"><div class="meter" style="flex:1">${c.budget || c.spent ? `<i class="${cls}" style="width:${Math.min(100, (c.budget ? c.pct : 1) * 100)}%"></i>` : ''}</div><span class="num small">${c.budget ? pctf(c.pct) : '—'}</span></div></td>
            <td><span class="pill ${cls}">${ic(icon)} ${label}</span></td>
            <td class="small muted">${fin.subcats.filter((s) => s.category === c.name).map((s) => esc(s.name)).join(' · ')}</td></tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td><b>Total</b></td><td class="r num"><b>${sar(base)}</b></td><td class="r num">${extras ? sar(extras) : '—'}</td><td class="r num"><b>${sar2(per.spent)}</b></td><td class="r num ${per.remaining < 0 ? 'neg' : ''}"><b>${sar2(per.remaining)}</b></td><td><span class="num small">${pctf(per.used)}</span></td><td colspan="2"></td></tr></tfoot></table></div></div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>Budget used by month</h3><span class="sub">% of each category's budget</span></div>
          ${periods.length ? `<div class="table-wrap"><table class="tbl heat"><thead><tr><th>Category</th>${periods.map((p) => `<th class="r" title="${esc(periodLabel(p))}">${fdt(p.start)}</th>`).join('')}</tr></thead><tbody>
            ${fin.categories.map((c) => `<tr><td>${esc(c.name)}</td>${periods.map((p) => { const x = p.categories.find((k) => k.name === c.name); const none = !x.budget && !x.spent; const cls = none ? '' : ST[x.status][0];
              return `<td class="r num"><span class="heat-cell ${cls}" data-tt="${esc(ttRows(`${c.name} · ${periodLabel(p)}`, [['Spent', sar2(x.spent)], ['Budget', sar2(x.budget)]]))}">${none ? '—' : x.budget ? pctf(x.pct) : 'no budget'}</span></td>`; }).join('')}</tr>`).join('')}
            <tr><td><b>Total</b></td>${periods.map((p) => `<td class="r num"><b>${pctf(p.used)}</b></td>`).join('')}</tr>
          </tbody></table></div>` : '<div class="empty">No months yet.</div>'}
        </div>
        <div class="card"><div class="card-head"><h3>Planned extra budgets</h3><span class="sub">from the Budget sheet</span></div>
          ${fin.planned.length ? `<div class="list">${fin.planned.map((p) => `<div class="row"><div class="grow"><div class="title">${esc(p.item || p.category)}</div><div class="meta"><span>${esc(p.category)}</span><span>${fdt(p.from)} → ${p.to ? fdt(p.to) : 'ongoing'}</span></div></div><b class="num">${sar(p.amount)}/mo</b></div>`).join('')}</div>`
            : '<div class="empty"><strong>No planned extras</strong>Add a row to the PlannedBudgets table in the workbook for a one-off purchase or a temporary budget. It shows up here and is added to that month\'s budget.</div>'}
        </div>
      </div>`;
  }

  /* ---------- Savings plan ---------- */
  function finSavings(M) {
    const { mon, wl } = M, r = S.fin.ref;
    const ahead = wl.plan.gap >= 0;
    return `
      <div class="grid kpis">
        ${kpi('Plan at plan end', sar(wl.plan.atEnd), r.planEnd ? `by ${fdt(r.planEnd, { day: 'numeric', month: 'short', year: 'numeric' })}` : '')}
        ${kpi('Plan to date', sar(wl.plan.toDate), 'where the plan expects you now')}
        ${kpi('Actual (SAR accounts)', sar(wl.plan.actual), 'income − spending, all time')}
        ${kpi(ahead ? 'Ahead of plan' : 'Behind plan', sar(Math.abs(wl.plan.gap)), ahead ? 'actual − plan to date' : 'catch up to stay on track', ahead ? '' : 'alert')}
        ${kpi('Actual + gold', sar(wl.plan.actualPlusGold), `gold ${sar(wl.plan.gold)} if sold`)}
        ${kpi('Opening balance', sar(mon.opening), r.settlement ? `settled ${fdt(r.settlement)}` : '')}
      </div>
      <div class="card mt"><div class="card-head"><h3>Savings: plan vs actual</h3><span class="sub">${esc(r.planNote || '')}</span></div>${planChart(mon)}</div>
      <div class="card mt"><div class="card-head"><h3>Month by month</h3><span class="sub">salary ${sar(r.salary)}${r.fullSalary && r.fullSalaryStart ? ` → ${sar(r.fullSalary)} from ${fdt(r.fullSalaryStart, { month: 'short', year: 'numeric' })}` : ''}</span></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Month</th><th class="r">Expected salary</th><th class="r">Income</th><th class="r">Budget</th><th class="r">Spent</th><th class="r">Variance</th><th class="r">Saved</th><th>Status</th><th class="r">Planned saving</th><th class="r">Plan (cum.)</th><th class="r">Actual (cum.)</th></tr></thead><tbody>
        ${mon.rows.map((x) => `<tr class="${x.current ? 'current' : ''} ${x.started ? '' : 'future'}">
          <td style="white-space:nowrap"><b>${fdt(x.start)} – ${fdt(x.last)}</b>${x.current ? ' <span class="pill info">now</span>' : ''}</td>
          <td class="r num">${sar(x.expected)}</td><td class="r num">${x.started ? sar2(x.income) : '—'}</td><td class="r num">${sar(x.budget)}</td><td class="r num">${x.started ? sar2(x.spent) : '—'}</td>
          <td class="r num ${x.variance < 0 ? 'neg' : ''}">${x.variance == null ? '—' : sar2(x.variance)}</td>
          <td class="r num">${x.saved == null ? '—' : sar2(x.saved)}</td>
          <td>${x.status ? `<span class="pill ${x.variance >= 0 ? 'good' : 'bad'}">${ic(x.variance >= 0 ? 'check' : 'alert')} ${x.status}</span>` : ''}</td>
          <td class="r num">${sar(x.plannedSaving)}</td><td class="r num">${sar2(x.planCum)}</td><td class="r num">${x.actualCum == null ? '—' : `<b>${sar2(x.actualCum)}</b>`}</td></tr>`).join('')}
        </tbody><tfoot><tr><td><b>Total</b></td><td class="r num">${sar(mon.totals.expected)}</td><td class="r num">${sar2(mon.totals.income)}</td><td class="r num">${sar(mon.totals.budget)}</td><td class="r num">${sar2(mon.totals.spent)}</td><td class="r num">${sar2(mon.totals.variance)}</td><td class="r num">${sar2(mon.totals.saved)}</td><td></td><td class="r num">${sar(mon.totals.plannedSaving)}</td><td colspan="2"></td></tr></tfoot></table></div></div>`;
  }

  /* ---------- Wealth & Zakat ---------- */
  function finWealth(M) {
    const { wl } = M, r = S.fin.ref, z = wl.zakat;
    const parts = [
      { label: 'SAR accounts', value: wl.sar, c: 'var(--s1)' },
      { label: 'EGP cash', value: wl.items.find((i) => i.key === 'egp').value, c: 'var(--s2)' },
      { label: 'USD cash', value: wl.items.find((i) => i.key === 'usd').value, c: 'var(--s3)' },
      { label: 'Gold', value: wl.gold, c: 'var(--s4)' },
    ];
    const pos = parts.filter((p) => p.value > 0), tot = pos.reduce((s, p) => s + p.value, 0);
    const egpShown = (v) => `${Math.round(v).toLocaleString('en-US')} EGP`;
    return `
      <div class="grid kpis">
        ${kpi('Net worth', sar(wl.total), 'zakatable wealth')}
        ${kpi('With money owed', sar(wl.totalWithOwed), `${sar(wl.owedTotal)} owed to you`)}
        ${kpi('SAR accounts', sar(wl.sar), 'income − spending')}
        ${kpi('Gold if sold', sar(wl.gold), `after ${(r.goldLoss * 100).toFixed(1)}% sale loss`)}
        ${kpi('Zakat due', sar(z.amount, 2), z.due ? `around ${fdt(z.due, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'set the hawl start in Reference', '')}
        ${kpi('Set aside monthly', sar(z.perMonth, 2), z.daysLeft != null ? `${z.daysLeft} days left` : '')}
      </div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>What you own</h3><span class="sub">in SAR</span></div>
          ${tot ? `<div class="alloc-bar" style="height:16px;border-radius:8px">${pos.map((p) => `<div style="width:${(p.value / tot) * 100}%;background:${p.c}" data-tt="${esc(ttRows(p.label, [['Value', sar2(p.value)], ['Share', pctf(p.value / tot)]]))}"></div>`).join('')}</div>` : ''}
          <div class="legend mt">${pos.map((p) => `<span><i style="background:${p.c}"></i>${p.label} · ${pctf(p.value / tot)}</span>`).join('')}</div>
          <div class="table-wrap mt"><table class="tbl"><thead><tr><th>Item</th><th class="r">Amount</th><th class="r">Value (SAR)</th></tr></thead><tbody>
            ${wl.items.map((i) => `<tr class="${i.amount ? '' : 'future'}"><td>${esc(i.label)}</td><td class="r num">${(+i.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${esc(i.unit)}</td><td class="r num">${sar2(i.value)}</td></tr>`).join('')}
            ${wl.owed.map((o) => `<tr><td>Owed to me: ${esc(o.name)} <span class="pill">not zakatable</span></td><td class="r num">${o.amount.toLocaleString('en-US')} ${esc(o.currency)}</td><td class="r num">${sar2(o.value)}</td></tr>`).join('')}
          </tbody><tfoot><tr><td><b>Total I own</b></td><td></td><td class="r num"><b>${sar2(wl.total)}</b></td></tr><tr><td>Including money owed to me</td><td></td><td class="r num">${sar2(wl.totalWithOwed)}</td></tr></tfoot></table></div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Zakat</h3><span class="pill ${z.reached ? 'warn' : 'good'}">${ic(z.reached ? 'alert' : 'check')} ${z.reached ? 'Nisab reached: zakat applies' : 'Below nisab'}</span></div>
            ${z.start ? `<div class="hawl"><div class="flex small"><span>Hawl start<br><b>${fdt(z.start, { day: 'numeric', month: 'short', year: 'numeric' })}</b>${z.hijri ? `<br><span class="muted">${esc(z.hijri)} AH</span>` : ''}</span><span class="spacer"></span><span style="text-align:right">Due (approx.)<br><b>${fdt(z.due, { day: 'numeric', month: 'short', year: 'numeric' })}</b><br><span class="muted">${z.daysLeft} days left</span></span></div>
              <div class="meter mt" data-tt="${esc(ttRows('Hawl progress', [['Elapsed', pctf(z.progress)], ['Days left', String(z.daysLeft)]]))}"><i style="width:${z.progress * 100}%;background:var(--s6)"></i></div></div>` : ''}
            <div class="list mt">
              <div class="row"><span class="grow">Nisab (${z.nisabGrams} g silver)</span><span class="num">${sar2(z.nisabSAR)} <span class="muted">· ${egpShown(z.nisabEGP)}</span></span></div>
              <div class="row"><span class="grow">Zakatable wealth</span><span class="num">${sar2(wl.total)}</span></div>
              <div class="row"><span class="grow"><b>Zakat (2.5%)</b></span><b class="num">${sar2(z.amount)}</b></div>
              <div class="row"><span class="grow">Set aside per month until due</span><b class="num">${sar2(z.perMonth)}</b></div>
            </div></div>
          <div class="card"><div class="card-head"><h3>Rates & prices</h3><span class="sub">from the Reference sheet</span></div>
            <div class="list">
              <div class="row"><span class="grow">SAR → EGP</span><b class="num">${r.sarEgp}</b></div>
              <div class="row"><span class="grow">USD → SAR</span><b class="num">${r.usdSar}</b></div>
              <div class="row"><span class="grow">Gold 18K · 21K · 24K (SAR/g)</span><b class="num">${r.gold18} · ${r.gold21} · ${r.gold24}</b></div>
              <div class="row"><span class="grow">Silver 999 (SAR/g)</span><b class="num">${r.silver}</b></div>
            </div>
            ${r.ratesNote ? `<div class="small muted mt">${esc(r.ratesNote)}</div>` : ''}</div>
        </div>
      </div>`;
  }

  /* ---------- Ventures (business money, EGP) ---------- */
  function venturesView() {
    const base = S.settings.baseCurrency;
    const all = S.txns.map((t) => ({ ...t, v: toBase(t.amount, t.currency) }));
    const sum = (arr) => arr.reduce((s, t) => s + t.v, 0);
    const inc = sum(all.filter((t) => t.type === 'income'));
    const exp = sum(all.filter((t) => t.type === 'expense'));
    const inv = sum(all.filter((t) => t.type === 'investment'));
    const ym = todayISO().slice(0, 7);
    const monthOut = sum(all.filter((t) => t.type !== 'income' && t.date.startsWith(ym)));
    const monthIn = sum(all.filter((t) => t.type === 'income' && t.date.startsWith(ym)));
    const ventures = S.businesses.filter((b) => b.kind !== 'job');
    const totalBudget = ventures.reduce((s, b) => s + (+b.budget || 0), 0);
    const ventureSpend = ventures.reduce((s, b) => s + spentOn(b.id), 0);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const key = isoOf(d).slice(0, 7);
      const tx = all.filter((t) => t.date.startsWith(key));
      months.push({ key, short: d.toLocaleDateString('en-GB', { month: 'short' }), label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), inc: sum(tx.filter((t) => t.type === 'income')), out: sum(tx.filter((t) => t.type !== 'income')) });
    }
    const f = UI.fin;
    let rows = all.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (f.biz) rows = rows.filter((t) => t.biz === f.biz);
    if (f.type) rows = rows.filter((t) => t.type === f.type);
    if (f.month) rows = rows.filter((t) => t.date.startsWith(f.month));
    const monthsAvail = [...new Set(all.map((t) => t.date.slice(0, 7)))].sort().reverse();
    const alloc = S.businesses.map((b) => ({ b, v: spentOn(b.id) })).filter((x) => x.v > 0);
    const allocTotal = alloc.reduce((s, x) => s + x.v, 0);
    return `
      <div class="section-head"><h3>Venture money <span class="muted small">· in ${base}</span></h3><div class="tools"><button class="btn" data-act="export-csv">${ic('down')} CSV</button><button class="btn primary" data-act="add" data-type="txn">${ic('plus')} Transaction</button></div></div>
      <div class="grid kpis">
        ${kpi('Capital invested', money(inv, base, 1), 'investment / capex, all time')}
        ${kpi('Operating expenses', money(exp, base, 1), 'all time, all ventures')}
        ${kpi('Revenue', money(inc, base, 1), 'business income')}
        ${kpi('Net cash position', money(inc - exp - inv, base, 1), 'revenue − expenses − investment', inc - exp - inv < 0 ? 'alert' : '')}
        ${kpi('This month', money(monthIn - monthOut, base, 1), `${money(monthIn, base, 1)} in · ${money(monthOut, base, 1)} out`)}
        ${kpi('Venture budget used', totalBudget ? Math.round((100 * ventureSpend) / totalBudget) + '%' : '—', `${money(ventureSpend, base, 1)} of ${money(totalBudget, base, 1)}`, totalBudget && ventureSpend > totalBudget ? 'alert' : '')}
      </div>
      <div class="grid two-col mt">
        <div class="card"><div class="card-head"><h3>Monthly cash flow</h3><span class="sub">last 6 months · ${base}</span></div>${cashflowChart(months)}</div>
        <div class="card"><div class="card-head"><h3>Where the money goes</h3><span class="sub">spend by business</span></div>
          ${allocTotal ? `<div class="alloc-bar">${alloc.map((x) => `<div style="width:${(100 * x.v) / allocTotal}%;background:${bizColor(x.b)}" data-tt="${esc(`<div class='tt-title'>${esc(x.b.name)}</div>${money(x.v)} · ${Math.round((100 * x.v) / allocTotal)}%`)}"></div>`).join('')}</div>
          <div class="list mt">${alloc.sort((a, b) => b.v - a.v).map((x) => `<div class="row"><span class="chip-biz"><i style="background:${bizColor(x.b)}"></i></span><span class="grow">${esc(x.b.name)}</span><span class="num">${money(x.v, base, 1)}</span><span class="num muted" style="width:42px;text-align:right">${Math.round((100 * x.v) / allocTotal)}%</span></div>`).join('')}</div>` : '<div class="empty">No venture spending recorded yet.</div>'}
        </div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Budget vs. actual</h3><span class="sub">edit budgets from each business header (✎)</span></div>
        ${ventures.map((b) => {
          const sp = spentOn(b.id), bud = +b.budget || 0, pct = bud ? sp / bud : 0;
          const myCap = S.txns.filter((t) => t.biz === b.id && t.type === 'investment').reduce((s, t) => s + toBase(t.amount, t.currency), 0);
          return `<div class="budget-row"><div class="bname"><span class="chip-biz"><i style="background:${bizColor(b)}"></i></span>${esc(b.name)}</div>
            <div class="budget-track" data-tt="${esc(`<div class='tt-title'>${esc(b.name)}</div>Spent ${money(sp)}<br>Budget ${bud ? money(bud) : 'not set'}<br>Capital invested ${money(myCap)}`)}"><i class="${pct > 1 ? 'over' : ''}" style="width:${Math.min(100, pct * 100)}%;background:${pct > 1 ? 'var(--bad)' : bizColor(b)}"></i></div>
            <div class="bvals num">${money(sp, base, 1)} / ${bud ? money(bud, base, 1) : '—'} ${pct > 1 ? '<span class="pill bad">Over</span>' : bud ? `<span class="muted">${Math.round(pct * 100)}%</span>` : ''}</div></div>`;
        }).join('')}
      </div>
      <div class="card mt"><div class="section-head" style="margin-bottom:8px"><h3>Venture transactions</h3><div class="tools">
          <select class="input" data-fin="biz"><option value="">All businesses</option>${S.businesses.map((b) => `<option value="${b.id}" ${f.biz === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
          <select class="input" data-fin="type"><option value="">All types</option>${[['income', 'Income'], ['expense', 'Expense'], ['investment', 'Investment']].map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select class="input" data-fin="month"><option value="">All months</option>${monthsAvail.map((m) => `<option ${f.month === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
        </div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Business</th><th>Type</th><th>Category</th><th>Note</th><th class="r">Amount</th><th class="r">In ${base}</th><th></th></tr></thead><tbody>
        ${rows.length ? rows.map((t) => `<tr><td class="num">${fmtDate(t.date)} <span class="muted">${t.date.slice(0, 4)}</span></td>
          <td><span class="chip-biz"><i style="background:${bizColor(t.biz)}"></i>${esc(BIZ(t.biz)?.short || t.biz)}</span></td>
          <td><span class="pill ${t.type === 'income' ? 'good' : t.type === 'investment' ? 'info' : ''}">${t.type}</span></td>
          <td>${esc(t.category)}</td><td class="muted" dir="auto">${esc(t.note)}</td>
          <td class="r num">${(+t.amount).toLocaleString('en-US')} ${esc(t.currency)}</td>
          <td class="r num amount ${t.type === 'income' ? 'in' : 'out'}">${t.type === 'income' ? '+' : '−'}${money(t.v, '')}</td>
          <td class="r" style="white-space:nowrap"><span class="row-actions"><button class="icon-btn" data-act="edit" data-type="txn" data-id="${t.id}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="txn" data-id="${t.id}" aria-label="Delete">${ic('trash')}</button></span></td></tr>`).join('') : '<tr><td colspan="8" class="muted">No venture transactions yet.</td></tr>'}
        </tbody></table></div>
      </div>`;
  }

  /* ---------- workbook linking (File System Access API + IndexedDB, with a file-input fallback) ---------- */
  const IDB = {
    db() { return this._p || (this._p = new Promise((res, rej) => { const r = indexedDB.open('bpu', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
    async get(k) { const db = await this.db(); return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
    async set(k, v) { const db = await this.db(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
  };
  const canPick = () => 'showOpenFilePicker' in window;

  async function finLink() {
    if (!canPick()) { $('#xlsx-file').click(); return; }
    try {
      const [h] = await window.showOpenFilePicker({ multiple: false, types: [{ description: 'Excel workbook', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }] });
      try { await IDB.set('finHandle', h); } catch (e) { console.warn('Could not remember the file', e); }
      UI.finNeedsAccess = false;
      await finImport(await h.getFile());
    } catch (e) { if (e.name !== 'AbortError') toast('Could not open the file: ' + e.message, true); }
  }

  async function finRefresh(interactive) {
    if (CLOUD) {
      if (!interactive) return;
      const d = await syncNow(true);
      if (d && d.fin && !d.fin.error) toast(`Fin Tracking read from Drive: ${S.fin.tx.length} transactions`);
      return;
    }
    let h = null;
    try { h = await IDB.get('finHandle'); } catch (e) { /* IndexedDB unavailable */ }
    if (!h) { if (interactive) finLink(); return; }
    try {
      let perm = await h.queryPermission({ mode: 'read' });
      if (perm !== 'granted' && interactive) perm = await h.requestPermission({ mode: 'read' });
      if (perm !== 'granted') { if (!UI.finNeedsAccess) { UI.finNeedsAccess = true; if (UI.tab === 'finance') renderContent(); } return; }
      UI.finNeedsAccess = false;
      const f = await h.getFile();
      if (!interactive && S.fin?.source && S.fin.source.modified === f.lastModified) return; // unchanged since last read
      await finImport(f, !interactive);
    } catch (e) {
      if (interactive) toast('Could not read the workbook: ' + e.message + '. Choose it again.', true);
    }
  }

  async function finImport(file, quiet) {
    try {
      const wb = await window.XLSXLite.read(await file.arrayBuffer());
      const fin = FE.fromWorkbook(wb);
      fin.source = { name: file.name, modified: file.lastModified, importedAt: Date.now() };
      const first = !S.fin;
      S.fin = fin;
      if (fin.ref.sarEgp) { S.settings.fx.SAR = fin.ref.sarEgp; S.settings.fx.USD = +(fin.ref.sarEgp * fin.ref.usdSar).toFixed(2); }
      commit('', `Workbook ${first ? 'connected' : 'synced'}: ${file.name} (${fin.tx.length} transactions)`);
      toast(`${quiet ? 'Workbook changed, updated' : first ? 'Connected' : 'Synced'}: ${fin.tx.length} transactions${fin.warnings.length ? ` · ${fin.warnings.length} warning(s)` : ''}`);
    } catch (e) {
      console.error(e);
      toast('Could not read the workbook: ' + e.message, true);
    }
  }

  function exportFinCSV() {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['date', 'type', 'source', 'to_source', 'category', 'subcategory', 'amount_sar', 'note'];
    const lines = (UI.ftxRows || []).map((t) => [t.date, t.refund ? 'Refund' : t.type, t.source, t.to, t.category, t.sub, t.amount, t.note].map(q).join(','));
    download(`fin-transactions-${todayISO()}.csv`, '﻿' + [head.join(','), ...lines].join('\n'), 'text/csv');
  }

  /* ---------------- modal forms ---------------- */
  function openForm(type, item, defaults = {}) {
    const sc = SCHEMA[type];
    const biz = item?.biz || defaults.biz || (UI.tab !== 'finance' ? UI.tab : S.businesses[0].id);
    const v = Object.assign({}, defaultsFor(type, biz), defaults, item || {});
    const fields = sc.fields(biz, item);
    const fieldHtml = (fd) => {
      const val = v[fd.k];
      let ctl;
      if (fd.type === 'textarea') ctl = `<textarea class="input" name="${fd.k}">${esc(val)}</textarea>`;
      else if (fd.type === 'select') ctl = `<select class="input" name="${fd.k}">${fd.options.map(([o, l]) => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      else if (fd.type === 'multi') ctl = fd.options.length ? `<div class="multi">${fd.options.map(([o, l]) => `<label><input type="checkbox" name="${fd.k}" value="${esc(o)}" ${(val || []).includes(o) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>` : '<div class="small muted">No other actions in this business yet.</div>';
      else ctl = `<input class="input" name="${fd.k}" type="${fd.type || 'text'}" value="${esc(val)}" ${fd.type === 'number' ? 'step="any"' : ''} ${fd.list ? `list="dl-${fd.k}"` : ''} autocomplete="off">${fd.list ? `<datalist id="dl-${fd.k}">${fd.list.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
      return `<div class="field ${fd.full ? 'full' : ''}"><label>${esc(fd.label)}${fd.req ? ' *' : ''}</label>${ctl}${fd.help ? `<div class="help">${esc(fd.help)}</div>` : ''}</div>`;
    };
    const editing = !!item;
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><form class="modal" id="modal-form" novalidate>
      <div class="modal-head"><h3>${editing ? 'Edit' : 'New'} ${sc.label.toLowerCase()}${type !== 'txn' && type !== 'settings' && type !== 'biz' ? ` <span class="muted small">· ${esc(BIZ(biz)?.name)}</span>` : ''}</h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body">${fields.map(fieldHtml).join('')}</div>
      <div class="modal-foot">${editing && sc.coll && type !== 'biz' ? `<button type="button" class="btn danger left" data-act="del" data-type="${type}" data-id="${item.id}">${ic('trash')} Delete</button>` : ''}
        ${type === 'settings' ? `<button type="button" class="btn danger left" data-act="reset">Reset all data</button>` : ''}
        <button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">${editing ? 'Save' : 'Create'}</button></div>
    </form></div>`;
    const form = $('#modal-form');
    setTimeout(() => form.querySelector('input:not([type=checkbox]),textarea,select')?.focus(), 20);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {};
      for (const fd of fields) {
        if (fd.type === 'multi') data[fd.k] = $$(`input[name="${fd.k}"]:checked`, form).map((x) => x.value);
        else { const el = form.elements[fd.k]; let val = el ? el.value.trim() : ''; if (fd.type === 'number' || fd.k === 'likelihood' || fd.k === 'impact') val = val === '' ? 0 : +val; data[fd.k] = val; }
        if (fd.req && (fd.type === 'number' ? !data[fd.k] : data[fd.k] === '')) {
          form.elements[fd.k]?.focus(); form.elements[fd.k]?.classList.add('err'); toast(`${fd.label} is required`, true); return;
        }
      }
      saveForm(type, item, biz, data);
      closeModal();
    });
  }

  function defaultsFor(type, biz) {
    const t = todayISO();
    if (type === 'settings') return { dayHours: S.settings.dayHours, baseCurrency: S.settings.baseCurrency, fxSAR: S.settings.fx.SAR, fxUSD: S.settings.fx.USD };
    return ({
      milestone: { status: 'planned', owner: 'Me', due: addDays(t, 30) },
      action: { priority: 'P2', status: 'todo', owner: 'Me', estimate: 30, deps: [] },
      decision: { status: 'pending', impact: 'medium', date: t, owner: 'Me' },
      log: { date: t, minutes: 30 },
      dep: { type: 'external', status: 'waiting', expected: addDays(t, 14) },
      risk: { likelihood: 3, impact: 3, status: 'open', owner: 'Me' },
      txn: { date: t, biz, type: 'expense', currency: 'EGP' },
    })[type] || {};
  }

  function saveForm(type, item, biz, data) {
    if (type === 'settings') {
      S.settings.dayHours = data.dayHours || 8; S.settings.baseCurrency = data.baseCurrency;
      S.settings.fx.SAR = data.fxSAR || S.settings.fx.SAR; S.settings.fx.USD = data.fxUSD || S.settings.fx.USD;
      return commit('', 'Settings updated');
    }
    const sc = SCHEMA[type];
    if (type === 'biz') { Object.assign(item, data); return commit(item.id, `Business details updated`); }
    if (item) {
      const wasDone = item.status;
      Object.assign(item, data);
      if (type === 'action') stampDone(item, wasDone);
      commit(item.biz, `${sc.label} updated: “${item.title || item.text || item.name || item.category}”`);
    } else {
      const rec = Object.assign({ id: uid(type), biz, created: todayISO() }, data);
      if (type === 'action') stampDone(rec, '');
      if (type === 'log') rec.kind = 'note';
      S[sc.coll].push(rec);
      commit(rec.biz, `${sc.label} added: “${rec.title || rec.text || rec.name || rec.category}”`);
      toast(`${sc.label} added`);
    }
  }
  function stampDone(a, prev) { if (a.status === 'done' && prev !== 'done') a.doneAt = todayISO(); if (a.status !== 'done') a.doneAt = ''; }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* ---------------- toasts / undo ---------------- */
  function toast(msg, bad, undo) {
    const el = document.createElement('div');
    el.className = 'toast' + (bad ? ' bad' : '');
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? ' <button class="btn sm ghost" style="margin-left:8px">Undo</button>' : ''}`;
    if (undo) el.querySelector('button').onclick = () => { undo(); el.remove(); };
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), undo ? 6000 : 2600);
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act, id = t.dataset.id, type = t.dataset.type;
    if (act === 'close-modal-bg' && e.target !== t) return;
    switch (act) {
      case 'menu': $('.app').classList.add('sb-open'); break;
      case 'close-menu': $('.app').classList.remove('sb-open'); break;
      case 'collapse': UI.collapsed = !UI.collapsed; localStorage.setItem(KEY + '.sb', UI.collapsed ? '1' : '0'); render(); break;
      case 'tab': $('.app').classList.remove('sb-open'); UI.tab = id; UI.filter = { owner: '', milestone: '' }; localStorage.setItem(KEY + '.tab', id); render(); $('#content').scrollTop = 0; break;
      case 'sub': UI.sub[UI.tab] = id; renderContent(); $('.subtab.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); break;
      case 'add': openForm(type, null, t.dataset.ms ? { milestoneId: t.dataset.ms } : {}); break;
      case 'edit': { const item = S[SCHEMA[type].coll].find((x) => x.id === id); if (item) openForm(type, item); break; }
      case 'edit-biz': openForm('biz', BIZ(UI.tab)); break;
      case 'settings': $('.app').classList.remove('sb-open'); openForm('settings'); break;
      case 'close-modal': case 'close-modal-bg': closeModal(); break;
      case 'del': {
        const sc = SCHEMA[type], arr = S[sc.coll], i = arr.findIndex((x) => x.id === id);
        if (i < 0) break;
        const snap = JSON.stringify(S), rec = arr[i];
        arr.splice(i, 1);
        if (type === 'milestone') S.actions.forEach((a) => { if (a.milestoneId === id) a.milestoneId = ''; });
        if (type === 'action') S.actions.forEach((a) => { a.deps = (a.deps || []).filter((d) => d !== id); });
        closeModal();
        commit(rec.biz, `${sc.label} deleted: “${rec.title || rec.text || rec.name || rec.category}”`);
        toast(`${sc.label} deleted`, false, () => { S = JSON.parse(snap); save(); render(); });
        break;
      }
      case 'toggle': {
        const a = S.actions.find((x) => x.id === id); if (!a) break;
        if (!isDone(a) && unmetDeps(a).length) { toast(`Waiting on: ${unmetDeps(a).map((x) => x.title).join(', ')}`, true); break; }
        const prev = a.status; a.status = isDone(a) ? 'todo' : 'done'; stampDone(a, prev);
        commit(a.biz, `Action ${isDone(a) ? 'completed' : 'reopened'}: “${a.title}”`);
        break;
      }
      case 'theme': S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; save(); render(); break;
      case 'timer': toggleTimer(); break;
      case 'export': download(`bpu-backup-${todayISO()}.json`, JSON.stringify(S, null, 2), 'application/json'); toast('Backup downloaded'); break;
      case 'import': $('#import-file').click(); break;
      case 'export-csv': exportCSV(); break;
      case 'fin-sub': UI.finSub = id; localStorage.setItem(KEY + '.finSub', id); renderContent(); $('.subtab.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); break;
      case 'fin-period': {
        const cur = UI.finPeriod || window.FinEngine.periodStartOf(S.fin, todayISO());
        const dir = +t.dataset.dir;
        const rg = finRange(), next = dir === 0 ? '' : window.FinEngine.edate(cur, dir);
        UI.finPeriod = next && (next < rg.min || next > rg.max) ? cur : next;
        renderContent(); break;
      }
      case 'fin-link': finLink(); break;
      case 'fin-refresh': finRefresh(true); break;
      case 'subs-all': UI.subsAll = !UI.subsAll; renderContent(); break;
      case 'ftx-csv': exportFinCSV(); break;
      case 'reset': {
        const snap = JSON.stringify(S);
        const apply = (st) => {
          const fin = S.fin; S = migrate(st || EMPTY()); if (fin) S.fin = fin;
          save(); closeModal(); render();
          toast(st ? 'All data reset to starter plans' : 'All data cleared', false, () => { S = JSON.parse(snap); save(); render(); });
        };
        if (CLOUD) api('seed').then((d) => apply(d.state)).catch((err) => toast(err.message, true)); else apply(null);
        break;
      }
      case 'signout': signOut(); break;
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.filter) { UI.filter[t.dataset.filter] = t.value; renderContent(); }
    if (t.dataset.fin) { UI.fin[t.dataset.fin] = t.value; renderContent(); }
    if (t.dataset.ftx && t.dataset.ftx !== 'q') { UI.ftx[t.dataset.ftx] = t.value; if (t.dataset.ftx === 'category') UI.ftx.sub = ''; renderContent(); }
    if (t.id === 'xlsx-file' && t.files[0]) { finImport(t.files[0]); t.value = ''; }
    if (t.id === 'timer-biz') { S.timer.biz = t.value; save(); }
    if (t.id === 'import-file' && t.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try { const data = JSON.parse(r.result); if (!data.businesses) throw new Error('Not a BPU backup'); const snap = JSON.stringify(S), fin = S.fin; S = migrate(data); if (CLOUD) S.fin = fin; save(); render(); toast('Backup imported', false, () => { S = JSON.parse(snap); save(); render(); }); }
        catch (err) { toast('Import failed: ' + err.message, true); }
        t.value = '';
      };
      r.readAsText(t.files[0]);
    }
  });

  document.addEventListener('submit', (e) => {
    const f = e.target.dataset.form; if (!f) return;
    e.preventDefault();
    const fd = new FormData(e.target);
    if (f === 'quick-action') {
      const title = String(fd.get('title') || '').trim(); if (!title) return;
      S.actions.push({ id: uid('action'), biz: UI.tab, title, milestoneId: '', owner: 'Me', priority: 'P2', status: 'todo', due: '', estimate: 30, deps: [], notes: '', created: todayISO(), doneAt: '' });
      commit(UI.tab, `Action added: “${title}”`); $('[data-form="quick-action"] input')?.focus();
    }
    if (f === 'quick-log') {
      const text = String(fd.get('text') || '').trim(); if (!text) return;
      S.logs.push({ id: uid('log'), biz: UI.tab, date: todayISO(), minutes: +fd.get('minutes') || 0, kind: 'note', text, wins: '', blockers: '' });
      commit(UI.tab, `Log entry added`); $('[data-form="quick-log"] input')?.focus();
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.ftx !== 'q') return;
    UI.ftx.q = t.value;
    const pos = t.selectionStart;
    renderContent();
    const n = $('[data-ftx="q"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  });

  // drop an .xlsx anywhere to import it
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (CLOUD) { toast('Finance comes from your Fin Tracking sheet in Drive, so there is nothing to drop here.'); return; }
    const f = Array.from(e.dataTransfer.files).find((x) => /\.xlsx$/i.test(x.name));
    if (!f) { toast('Drop an .xlsx workbook', true); return; }
    UI.tab = 'finance'; localStorage.setItem(KEY + '.tab', 'finance');
    finImport(f);
  });

  let resizeT, lastW = innerWidth;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 30) { lastW = innerWidth; renderContent(); } }, 150); });

  // keep data fresh. Cloud: poll the connector (on focus, and every minute while visible). Local: re-read the linked .xlsx if it changed.
  window.addEventListener('focus', () => { if (!CLOUD) finRefresh(false); else if (Date.now() - Cloud.lastSync > 15000) syncNow(); });
  setInterval(() => { if (document.visibilityState !== 'visible') return; if (CLOUD) syncNow(); else finRefresh(false); }, CLOUD ? 60000 : 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Cloud.dirty) push(); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); $('.app').classList.remove('sb-open'); }
  });

  function toggleTimer() {
    const tm = S.timer;
    if (!tm.running && !BIZ($('#timer-biz').value)) { toast('No business to log time to yet', true); return; }
    if (!tm.running) { tm.biz = $('#timer-biz').value; tm.running = true; tm.start = Date.now(); save(); renderTopbar(); toast(`Focus timer started — ${BIZ(tm.biz).name}`); return; }
    const mins = Math.round((Date.now() - tm.start) / 60000);
    tm.running = false; tm.start = 0;
    if (mins >= 1) {
      S.logs.push({ id: uid('log'), biz: tm.biz, date: todayISO(), minutes: mins, kind: 'session', text: 'Focus session', wins: '', blockers: '' });
      commit(tm.biz, `Focus session logged (${fmtMin(mins)})`);
      toast(`${fmtMin(mins)} logged to ${BIZ(tm.biz).name}`);
    } else { save(); render(); toast('Session under 1 minute — not logged'); }
  }

  /* drag & drop on the kanban */
  function bindDnD() {
    $$('.kcard').forEach((c) => {
      c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('dragging'); });
      c.addEventListener('dragend', () => c.classList.remove('dragging'));
    });
    $$('.kcol').forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drop'); });
      col.addEventListener('dragleave', () => col.classList.remove('drop'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('drop');
        const a = S.actions.find((x) => x.id === e.dataTransfer.getData('text/plain'));
        if (!a) return;
        const to = col.dataset.col;
        if (to !== 'blocked' && to !== 'todo' && unmetDeps(a).length) { toast(`Can't start yet — waiting on: ${unmetDeps(a).map((x) => x.title).join(', ')}`, true); return; }
        if (a.status === to) return;
        const prev = a.status; a.status = to; stampDone(a, prev);
        commit(a.biz, `Action moved to ${COLS.find(([k]) => k === to)[1]}: “${a.title}”`);
      });
    });
  }

  /* tooltip — any element with data-tt */
  const tip = $('#tooltip');
  document.addEventListener('mousemove', (e) => {
    const t = e.target.closest?.('[data-tt]');
    if (!t) { tip.classList.remove('show'); return; }
    tip.innerHTML = t.dataset.tt; tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  /* files */
  function download(name, text, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportCSV() {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['date', 'business', 'type', 'category', 'amount', 'currency', `amount_${S.settings.baseCurrency}`, 'note'];
    const lines = S.txns.slice().sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, BIZ(t.biz)?.name, t.type, t.category, t.amount, t.currency, toBase(t.amount, t.currency).toFixed(2), t.note].map(q).join(','));
    download(`bpu-transactions-${todayISO()}.csv`, '﻿' + [head.join(','), ...lines].join('\n'), 'text/csv');
  }

  if (!CLOUD) { render(); finRefresh(false); }
  else if (Cloud.session) { render(); bootstrap(); }
  else showSignIn();
})();
