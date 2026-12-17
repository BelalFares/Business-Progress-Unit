/* Belal T. Fares: business command center, a single-page monitoring app (no dependencies).
   Google sign-in first; business data is saved to the "Command Center Data" sheet and finance is read
   directly from the Fin Tracking sheet (read-only), both through the Apps Script connector.
   Nothing is ever uploaded. localStorage keeps a copy so the app opens instantly; it is wiped on sign-out. */
(function () {
  'use strict';

  const KEY = 'bpu.v2';
  const DEVICE_PREFS = [KEY + '.theme', KEY + '.pin', KEY + '.private']; // kept on sign-out: no data in them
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
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.8M6.5 7.6C4 9.4 2.5 12 2.5 12S6 18 12 18c1.7 0 3.2-.4 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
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
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    cloud: '<path d="M7 18a5 5 0 0 1-.7-9.95A6 6 0 0 1 17.7 9 4.5 4.5 0 0 1 17.5 18z"/>',
    agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4.5M9.5 4.5h5M2 13v3M22 13v3M9.5 17h5"/><circle cx="9" cy="13" r="1.1"/><circle cx="15" cy="13" r="1.1"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>',
    leaf: '<path d="M5 20c0-9 6-15 15-15 0 9-6 15-15 15z"/><path d="M5 20l8-8"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    bloom: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM12 14.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM9.5 12a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0zM14.5 12a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 0 0-6.4 0z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  /* ---------------- state ---------------- */
  // an empty workspace: business plans are not in the public code, they come from Drive
  const EMPTY = () => ({
    version: 1,
    settings: { theme: 'light', dayHours: 8, baseCurrency: 'EGP', fx: { EGP: 1, SAR: 13.2, USD: 49.5 } },
    businesses: [], milestones: [], actions: [], decisions: [], logs: [], deps: [], risks: [], people: [], txns: [], audit: [],
    meetings: [], questions: [], notes: [],
    timer: { running: false, biz: '', start: 0 },
  });
  const Cloud = {
    session: localStorage.getItem(KEY + '.session') || '', me: readJSON(KEY + '.me'), rev: +(localStorage.getItem(KEY + '.rev') || 0),
    finRev: '', finError: '', status: 'idle', ready: false, dirty: false, pushing: false, syncing: false, lastSync: 0, timer: 0,
  };
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  let S = load();

  /* ---------------- theme: light (default), dark or follow the system; kept per device ---------------- */
  const THEMES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'monitor']];
  const DARK_MQ = window.matchMedia('(prefers-color-scheme: dark)');
  const themePref = () => { const t = localStorage.getItem(KEY + '.theme'); return THEMES.some(([k]) => k === t) ? t : 'light'; };
  function applyTheme() {
    const pref = themePref(), t = pref === 'system' ? (DARK_MQ.matches ? 'dark' : 'light') : pref, r = document.documentElement;
    if (r.dataset.theme !== t && document.getElementById('gsi-btn') && window.google?.accounts?.id) setTimeout(() => showSignIn($('.signin-error')?.textContent || ''), 0);
    r.dataset.theme = t; r.dataset.themePref = pref;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0f1115' : '#f4f5f8');
  }
  function setTheme(pref) { localStorage.setItem(KEY + '.theme', pref); applyTheme(); if (!document.body.classList.contains('signed-out')) render(); }
  DARK_MQ.addEventListener('change', () => { if (themePref() === 'system') { applyTheme(); if (!document.body.classList.contains('signed-out')) render(); } });
  applyTheme();
  const UI = { pinned: localStorage.getItem(KEY + '.pin') === '1', tab: localStorage.getItem(KEY + '.tab') || 'job', sub: {}, filter: { owner: '', milestone: '' }, fin: { biz: '', type: '', month: '' },
    finSub: localStorage.getItem(KEY + '.finSub') || 'dashboard', priv: localStorage.getItem(KEY + '.private') === '1', peek: false, finPeriod: '', ftx: { q: '', scope: '', type: '', source: '', category: '', sub: '' }, subsAll: false, heldOpen: localStorage.getItem(KEY + '.heldOpen') === '1' };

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
  function save() { saveLocal(); if (CLOUD) queuePush(); queueStore(); }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Local copy not saved', e); } }

  /* ---------------- cloud: sign-in and the Apps Script connector ---------------- */
  async function api(action, payload) {
    let res, body;
    const sess = Cloud.session;
    try {
      res = await fetch(CFG.API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // a "simple" request: no CORS preflight
        body: JSON.stringify(Object.assign({ action, session: sess }, payload || {})),
      });
    } catch (e) { throw new Error('Cannot reach the server. Check your connection.'); }
    try { body = await res.json(); } catch (e) { throw new Error(`The server sent an unexpected reply (${res.status}).`); }
    // signed out (or in as someone else) while this was on its way: drop the reply so no data lands on the device again
    if (action !== 'signin' && Cloud.session !== sess) { const e = new Error('Signed out.'); e.auth = true; e.stale = true; throw e; }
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
    const kept = restoreStores(); // a business sheet is the master: its records win over the Drive copy
    setRev(rev); saveLocal(); if (kept && CLOUD) queuePush(); render();
  }
  function adoptFin(f, quiet) {
    if (!f) return;
    if (f.error) { Cloud.finError = f.error; if (UI.tab === 'finance') renderContent(); return; }
    Cloud.finError = '';
    if (f.unchanged) { if (S.fin && S.fin.source) S.fin.source.importedAt = Date.now(); return; }
    const changed = !!(S.fin && Cloud.finRev && Cloud.finRev !== f.rev);
    const fin = f.data;
    // A connector still on engine v3 re-typed one row; put it back exactly as the sheet stores it.
    fin.tx.forEach((t) => { if (t.refund) { t.type = 'Income'; t.amount = Math.abs(t.amount); delete t.refund; } });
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

  /** Refresh in Financial Manager: re-read Fin Tracking now, whatever the last poll saw */
  async function finRefresh() {
    if (UI.finLoading) return;
    if (!CLOUD || !Cloud.session) { toast('Sign in to read Fin Tracking from Drive.', true); return; }
    UI.finLoading = true; if (UI.tab === 'finance') renderContent();
    try {
      // let a save or a background poll finish first (it would make syncNow skip)
      for (let i = 0; i < 100 && (Cloud.syncing || Cloud.pushing || Cloud.dirty || !Cloud.ready); i++) {
        if (Cloud.dirty && !Cloud.pushing) push();
        await new Promise((r) => setTimeout(r, 150));
      }
      const before = Cloud.finRev;
      const d = await syncNow(true);
      if (!d) return; // syncNow has already shown the error
      if (d.fin && d.fin.error) throw new Error(d.fin.error);
      toast(Cloud.finRev !== before ? `Fin Tracking updated: ${S.fin.tx.length} transactions` : 'Fin Tracking re-read: no changes in the sheet');
    } catch (e) { toast(e.message, true); }
    finally { UI.finLoading = false; if (UI.tab === 'finance') renderContent(); }
  }

  function showSignIn(msg) {
    document.body.classList.add('signed-out');
    let el = $('#signin');
    if (!el) { el = document.createElement('div'); el.id = 'signin'; document.body.appendChild(el); }
    el.className = 'signin portal';
    const hr = new Date().getHours(), greet = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    el.innerHTML = `
      <canvas class="p-net" aria-hidden="true"></canvas>
      <div class="p-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="p-vignette" aria-hidden="true"></div>
      <main class="p-card">
        <div class="p-glare" aria-hidden="true"></div>
        <div class="p-id">
          <svg class="p-rings" viewBox="0 0 200 200" aria-hidden="true"><circle class="r3" cx="100" cy="100" r="99"/><circle class="r4" cx="100" cy="100" r="93"/><circle class="r1" cx="100" cy="100" r="93"/><circle class="r2" cx="100" cy="100" r="86"/></svg>
          <div class="p-photo"><img src="img/me.jpg?v=1" alt="Belal T. Fares"><span class="p-scan" aria-hidden="true"></span></div>
        </div>
        <div class="p-greet">${greet}</div>
        <h1 class="p-name" data-text="Belal T. Fares">Belal T. Fares</h1>
        <div class="p-sub">COMMAND CENTER</div>
        <div id="gsi-btn" class="gsi-btn p-gsi"></div>
        <p class="signin-error" role="alert">${esc(msg || '')}</p>
        <div class="p-status"><i class="p-dot"></i><span class="p-clock"></span></div>
      </main>`;
    portalFx(el);
    if (!CLOUD) {
      $('#gsi-btn').innerHTML = `<div class="signin-pending">${ic('cloud')}<div><b>Not connected to Google Drive yet</b><span>Sign-in opens here once the connector setup is finished.</span></div></div>`;
      return;
    }
    loadGsi(() => {
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: false, callback: (r) => signIn(r.credential) });
      google.accounts.id.renderButton($('#gsi-btn'), { theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 260 });
      google.accounts.id.prompt();
    });
  }
  /** the sign-in scene: drifting node network, pointer tilt and glare, name decode, live clock */
  function portalFx(root) {
    const cv = $('.p-net', root), ctx = cv.getContext('2d'), card = $('.p-card', root);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;
    let W = 0, H = 0, pts = [];
    const mouse = { x: -1e4, y: -1e4 };
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, Math.max(26, (W * H) / 15000)));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22, r: Math.random() * 1.3 + 0.5 }));
    };
    const frame = () => {
      if (!root.isConnected) { window.removeEventListener('resize', size); return; }
      ctx.clearRect(0, 0, W, H);
      const lt = document.documentElement.dataset.theme !== 'dark';
      const C = lt ? { line: '37,99,235', near: '124,58,237', dot: 'rgba(30,64,175,.55)', dotNear: 'rgba(109,40,217,.9)', k: 0.22 } : { line: '125,211,252', near: '167,139,250', dot: 'rgba(186,230,253,.75)', dotNear: 'rgba(221,214,254,.95)', k: 0.28 };
      for (const p of pts) {
        if (!still) { p.x += p.vx; p.y += p.vy; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; }
      }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) { ctx.strokeStyle = `rgba(${C.line},${((1 - d / 130) * C.k).toFixed(3)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (dm < 180) { ctx.strokeStyle = `rgba(${C.near},${((1 - dm / 180) * 0.55).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
        ctx.fillStyle = dm < 180 ? C.dotNear : C.dot;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
      if (!still) requestAnimationFrame(frame);
    };
    size(); window.addEventListener('resize', size); requestAnimationFrame(frame);

    root.addEventListener('pointermove', (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (!fine || still) return;
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      const cx = Math.max(-1, Math.min(1, (e.clientX / W) * 2 - 1)), cy = Math.max(-1, Math.min(1, (e.clientY / H) * 2 - 1));
      card.style.setProperty('--rx', (-cy * 5).toFixed(2) + 'deg'); card.style.setProperty('--ry', (cx * 7).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      root.style.setProperty('--px', cx.toFixed(3)); root.style.setProperty('--py', cy.toFixed(3));
    });
    root.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; ['--rx', '--ry'].forEach((k) => card.style.setProperty(k, '0deg')); });

    // the name decodes itself
    const h = $('.p-name', root), target = h.dataset.text, glyphs = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+<>/';
    if (!still) {
      const t0 = performance.now();
      const step = (now) => {
        if (!h.isConnected) return;
        const k = Math.max(0, Math.min(1, (now - t0 - 350) / 1100));
        h.innerHTML = [...target].map((ch, i) => (ch === ' ' || i / target.length < k ? esc(ch) : `<span class="sc">${glyphs[(Math.random() * glyphs.length) | 0]}</span>`)).join('');
        if (k < 1) requestAnimationFrame(step); else h.textContent = target;
      };
      requestAnimationFrame(step);
    }
    // live clock
    const c = $('.p-clock', root);
    const tick = () => {
      if (!c.isConnected) return;
      const d = new Date();
      c.textContent = `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()} · ${d.toLocaleTimeString('en-GB')} · SECURE LINK`;
      setTimeout(tick, 1000 - d.getMilliseconds());
    };
    tick();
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
      document.body.classList.remove('signed-out'); const el = $('#signin'); if (el) { el.classList.add('leaving'); setTimeout(() => el.remove(), 600); }
      render();
      await bootstrap();
    } catch (err) { const el = $('.signin-error'); if (el) el.textContent = err.message; }
  }
  function signOut(msg) {
    if (Cloud.session && !msg) api('signout').catch(() => {});
    clearTimeout(Cloud.timer);
    Object.assign(Cloud, { session: '', me: null, ready: false, rev: 0, finRev: '', finError: '', finStats: null, dirty: false, status: 'idle' });
    // wipe every copy of the data on this device: the workspace, finance, and the cached monitoring and plan
    // sheets (names and contacts of other people). Only display preferences stay.
    Object.keys(localStorage).filter((k) => (k === KEY || k.startsWith(KEY + '.')) && !DEVICE_PREFS.includes(k)).forEach((k) => localStorage.removeItem(k));
    Object.values(UI.stores || {}).forEach((P) => P && clearTimeout(P.timer));
    Object.assign(UI, { mons: {}, plans: {}, stores: {}, ops: {}, coll: {}, wf: {}, ftx: { q: '', scope: '', type: '', source: '', category: '', sub: '' }, ftxRows: null, finPeriod: '', peek: false });
    collForget(); // the photos kept on this device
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
  /** a business put on hold: folded away in the sidebar and the timer until it is reactivated */
  const isHeld = (b) => !!(typeof b === 'string' ? BIZ(b) : b)?.hold;
  const activeBiz = () => S.businesses.filter((b) => !b.hold);
  const bizColor = (b) => { const c = (typeof b === 'string' ? BIZ(b) : b)?.color; return `var(--${/^s\d$/.test(c || '') ? c : 's6'})`; };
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
    const lastLog = [...of('logs', biz).map((l) => l.date), ...of('meetings', biz).map((x) => x.date).filter((d) => d <= t)].sort().pop();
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

  /* ---------------- privacy: money figures are masked where they are formatted ---------------- */
  const PV = '•••••';
  const masked = () => UI.priv && !UI.peek && UI.tab === 'finance'; // private mode belongs to Financial Manager
  /* ---------------- money ---------------- */
  const toBase = (amt, cur) => (+amt || 0) * (S.settings.fx[cur] || 1) / (S.settings.fx[S.settings.baseCurrency] || 1);
  const money = (v, cur = S.settings.baseCurrency, compact) => {
    const n = Math.abs(v) >= 1e6 && compact ? (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : Math.abs(v) >= 1e4 && compact ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : Math.round(v).toLocaleString('en-US');
    return masked() ? `${PV} ${cur}` : `${n} ${cur}`;
  };
  function spentOn(biz) { return S.txns.filter((t) => t.biz === biz && t.type !== 'income').reduce((s, t) => s + toBase(t.amount, t.currency), 0); }

  /* ---------------- schemas (forms) ---------------- */
  const opt = (arr) => arr.map((x) => Array.isArray(x) ? x : [x, x]);
  const owners = (biz) => { const b = BIZ(biz); const set = new Set(['Me']); if (b?.partner) set.add(b.partner); of('people', biz).forEach((p) => set.add(p.name)); return opt([...set]); };
  const msOptions = (biz) => [['', '— No milestone —'], ...of('milestones', biz).map((m) => [m.id, m.title])];
  const bizOptions = () => S.businesses.map((b) => [b.id, b.name]);
  const isWorkBiz = (id) => BIZ(id)?.kind === 'job';
  const meetOptions = (biz) => [['', '— None —'], ...meetingsOf(biz).map((m) => [m.id, `${fmtDate(m.date)} · ${m.title}`])];
  const accField = ([k, l], i) => ({ k: 'acc_' + k, label: l, type: 'select', options: opt([['', '— not tracked'], ['todo', 'To do'], ['waiting', 'Waiting on others'], ['done', 'Done']]), help: i === 0 ? 'Access & onboarding, for team members' : '' });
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
      ...(isWorkBiz(b) ? [{ k: 'meetingId', label: 'From meeting', type: 'select', options: meetOptions(b), full: 1 }] : []),
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
    ].filter((f) => !(isWorkBiz(b) && f.k === 'milestoneId' && !of('milestones', b).length)) },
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
      ...(isWorkBiz(b) ? [{ k: 'meetingId', label: 'From meeting', type: 'select', options: meetOptions(b) }] : []),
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
    person: { coll: 'people', label: 'Person', fields: (b) => isWorkBiz(b) ? [
      { k: 'name', label: 'Name', req: 1 },
      { k: 'role', label: 'Role / title' },
      { k: 'side', label: 'Side', type: 'select', options: opt([['team', 'Our team'], ['client', 'Client / stakeholder'], ['other', 'Other']]) },
      { k: 'org', label: 'Organisation' },
      { k: 'squad', label: 'Squad / unit' },
      { k: 'contact', label: 'Contact (phone / email)' },
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
      ...ACC.map(accField),
    ] : [
      { k: 'name', label: 'Name', req: 1 },
      { k: 'role', label: 'Role / responsibility' },
      { k: 'contact', label: 'Contact (phone / email)', full: 1 },
      { k: 'notes', label: 'Notes', type: 'textarea', full: 1 },
    ] },
    meeting: { coll: 'meetings', label: 'Meeting', fields: (b) => [
      { k: 'title', label: 'Meeting / topic', req: 1, full: 1 },
      { k: 'date', label: 'Date', type: 'date', req: 1 },
      { k: 'time', label: 'Start time', type: 'time' },
      { k: 'end', label: 'End time', type: 'time' },
      { k: 'place', label: 'Place (on site, Teams…)' },
      { k: 'kind', label: 'Type', type: 'select', options: opt(['Meeting', 'Onboarding', 'Handover', 'Working session', 'Review', '1:1', 'Workshop', 'Other']) },
      { k: 'attendees', label: 'Attendees', type: 'multi', full: 1, options: of('people', b).map((p) => [p.id, p.name]), empty: 'Add people in People & access first.' },
      { k: 'guests', label: 'Other attendees (comma separated)', full: 1 },
      { k: 'notes', label: 'Minutes / notes', type: 'textarea', full: 1, tall: 1, help: 'Add its actions, decisions and questions from the meeting card after saving.' },
    ] },
    question: { coll: 'questions', label: 'Question', fields: (b) => [
      { k: 'title', label: 'Question', req: 1, full: 1 },
      { k: 'askTo', label: 'Who can answer', list: owners(b).map(([v]) => v).filter((v) => v !== 'Me') },
      { k: 'status', label: 'Status', type: 'select', options: opt([['open', 'Open'], ['answered', 'Answered'], ['dropped', 'Dropped']]) },
      { k: 'raised', label: 'Raised on', type: 'date' },
      { k: 'answeredOn', label: 'Answered on', type: 'date' },
      { k: 'meetingId', label: 'From meeting', type: 'select', options: meetOptions(b), full: 1 },
      { k: 'answer', label: 'Answer', type: 'textarea', full: 1 },
    ] },
    note: { coll: 'notes', label: 'Note', fields: () => [
      { k: 'title', label: 'Title', req: 1, full: 1 },
      { k: 'kind', label: 'Section', type: 'select', options: NOTE_KINDS },
      { k: 'date', label: 'Date', type: 'date' },
      { k: 'body', label: 'Details', type: 'textarea', full: 1, tall: 1 },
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
    biz: { coll: 'businesses', label: 'Business', fields: (b) => [
      { k: 'name', label: 'Name', req: 1 },
      { k: 'short', label: 'Short name (sidebar)' },
      { k: 'tagline', label: 'One-line description', full: 1 },
      { k: 'sector', label: 'Sector (shown above the name)', full: 1, help: 'For example: Retail · Cairo' },
      { k: 'wa', label: 'Brand colour', help: 'Hex, e.g. #3366FF. The page takes this colour.' },
      { k: 'wb', label: 'Second colour', help: 'Hex. Text and logo tile on the banner.' },
      { k: 'logo', label: 'Logo', type: 'logo', full: 1, help: 'PNG, JPG, WebP or SVG (best: SVG or a transparent PNG). Kept in your Drive data.' },
      { k: 'logoBg', label: 'Logo tile colour', help: 'Hex, e.g. #FFFFFF. Empty: the second colour.' },
      { k: 'world', label: 'Motif', type: 'select', options: opt(WORLDS), full: 1 },
      { k: 'status', label: 'Stage', type: 'select', options: opt(['Idea', 'Planning', 'Setup', 'Building', 'Launched', 'Operating', 'Paused']) },
      { k: 'startDate', label: 'Start date', type: 'date' },
      { k: 'partner', label: 'Partner (if any)' },
      { k: 'share', label: 'My ownership %', type: 'number' },
      { k: 'budget', label: `Budget (${S.settings.baseCurrency})`, type: 'number', help: 'Planned total spend to compare against in Financial Manager.' },
      ...(isWorkBiz(b) ? [{ k: 'sheet', label: 'Plan sheet (Google Sheets link)', full: 1, help: 'Read live and read-only in Data & models. Kept in your Drive data only.' },
        { k: 'monitor', label: 'Monitoring sheet (Google Sheets link)', full: 1, help: 'The master copy of meetings, actions, people… When set, this tab is read from it, and every change you make in the app is written back into it.' }]
        : [{ k: 'sheet', label: 'Feasibility study (Google Sheets link)', full: 1, help: 'Read live and read-only: its summary, inputs, market, model, statements, indicators and brand lists become this tab. Linking it removes the starter sample records of this business.' },
          { k: 'store', label: 'Business sheet (Google Sheets link)', full: 1, help: 'The master copy of this business: the app reads it and writes every change back into it. Kept in your Drive data only.' },
          { k: 'opsFiles', label: 'Operations sheets', type: 'files', full: 1, help: 'Sales, products, production, stock, purchases, expenses, suppliers and factories, read live; the app adds and edits rows in input cells only, never formulas. With two or more sheets, a File picker in the business header chooses which one the app reads and writes.' },
          { k: 'collections', label: 'Collections folder (Google Drive link)', full: 1, help: 'One folder per season (e.g. Summer 2027). In each season: a folder of photos per group (Boys, Girls, Unisex…) and a sheet listing the models, named like the photos (Boy 1 …). A new season folder shows up in Collections by itself. Read only.' }]),
    ] },
    settings: { label: 'Settings', fields: () => [
      { k: 'theme', label: 'Theme (this device)', type: 'select', options: opt(THEMES.map(([k, l]) => [k, l === 'System' ? 'System (follow the device)' : l])) },
      { k: 'dayHours', label: 'Daily work budget (hours)', type: 'number' },
      { k: 'baseCurrency', label: 'Reporting currency', type: 'select', options: opt(Object.keys(S.settings.fx)) },
      { k: 'fxSAR', label: 'EGP per 1 SAR', type: 'number', help: 'Used to convert SAR amounts.' },
      { k: 'fxUSD', label: 'EGP per 1 USD', type: 'number' },
    ] },
  };

  /* ---------------- sidebar: auto-hidden, opens when the pointer rests on the left edge ---------------- */
  const WIDE = window.matchMedia('(min-width: 1081px)');
  const PEEK_DELAY = 350, HIDE_DELAY = 280;
  function bindSidebarPeek() {
    const app = $('.app'), edge = $('.sb-edge'), sb = $('#sidebar');
    let openT = 0, hideT = 0;
    const can = () => !app.classList.contains('sb-pinned') && window.matchMedia('(hover: hover)').matches;
    edge.addEventListener('mouseenter', () => { if (!can()) return; clearTimeout(hideT); openT = setTimeout(() => app.classList.add('sb-peek'), PEEK_DELAY); });
    edge.addEventListener('mouseleave', () => clearTimeout(openT));
    sb.addEventListener('mouseenter', () => clearTimeout(hideT));
    sb.addEventListener('mouseleave', (e) => {
      if (!app.classList.contains('sb-peek')) return;
      if (e.relatedTarget && edge.contains(e.relatedTarget)) return;
      hideT = setTimeout(() => app.classList.remove('sb-peek'), HIDE_DELAY);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') app.classList.remove('sb-peek', 'sb-open'); });
    WIDE.addEventListener('change', () => render());
  }

  /* ---------------- render: shell ---------------- */
  function render() {
    applyMonitors();
    if (dropStudySamples()) save();
    if (holdOnce()) save();
    applyTheme();
    $('.app').classList.toggle('sb-pinned', UI.pinned && WIDE.matches);
    renderSidebar(); renderTopbar(); renderContent();
    $('#tooltip').classList.remove('show'); // the element under the pointer was just replaced
  }

  /** a business's badge: its logo (an image kept in Drive data), an icon, or its initial */
  const safeLogo = (u) => (typeof u === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '');
  function bizMark(b) {
    const logo = safeLogo(b.logo);
    if (logo) return { cls: 'has-logo', html: `<img src="${logo}" alt="">` };
    if (b.icon && ICON[b.icon]) return { cls: '', html: ic(b.icon) };
    return { cls: '', html: esc(initials(b.short || b.name).slice(0, 1)) };
  }

  function renderSidebar() {
    // a small progress ring: the tab's colour, red when over 100 %
    const navRing = (frac, label) => {
      if (frac == null) return '';
      const f = clamp(frac, 0, 1), C = 2 * Math.PI * 9;
      return `<span class="nav-ring ${frac > 1 ? 'over' : ''}" title="${esc(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="fg" cx="12" cy="12" r="9" stroke-dasharray="${(f * C).toFixed(1)} ${C.toFixed(1)}"/></svg></span>`;
    };
    const item = (id, color, chip, label, sub, ring, badge, title, chipCls = '') => `<button class="nav-item ${UI.tab === id ? 'active' : ''}" data-act="tab" data-id="${esc(id)}" title="${esc(title)}" style="--c:${color}">
        <span class="chip ${chipCls}">${chip}</span>
        <span class="lbl"><span class="name">${esc(label)}</span><span class="nav-sub">${sub}</span></span>
        <span class="nav-end">${badge}${ring}</span></button>`;
    const navOf = (b) => {
      const m = metrics(b.id), alert = m.overdue + m.msOver, mk = bizMark(b);
      if (b.hold) return item(b.id, tabColor(b), mk.html, b.short || b.name, `On hold${b.holdSince ? ` since ${fmtDate(b.holdSince)}` : ''}`, '', '', `${b.name} · on hold`, `${mk.cls} held`);
      let next;
      if (b.kind === 'job') { const nm = meetingsOf(b.id).filter(isUpcoming).pop(); next = nm ? `next ${fmtDate(nm.date)}` : `${m.open} open`; }
      else next = m.nextMs ? (m.nextMs.due ? `next ${fmtDate(m.nextMs.due)}` : esc(m.nextMs.title)) : `${m.open} open`;
      return item(b.id, tabColor(b), mk.html, b.short || b.name, `${esc(b.status || '')}${b.status ? ' · ' : ''}${next}`,
        '', alert ? `<span class="badge-count" title="${alert} overdue">${alert}</span>` : '', b.name, mk.cls);
    };
    const live = activeBiz(), held = S.businesses.filter((b) => b.hold);
    const nav = live.map(navOf).join('');
    // held businesses fold away; the open one stays visible
    const heldOpen = UI.heldOpen || held.some((b) => b.id === UI.tab);
    const heldNav = held.length ? `<div class="nav-group held-group ${heldOpen ? 'open' : ''}">
        <button class="nav-label held-toggle" data-act="held-toggle" aria-expanded="${heldOpen}" title="${heldOpen ? 'Fold away' : 'Show'} the businesses on hold"><span>On hold</span>
          <span class="held-stack" aria-hidden="true">${heldOpen ? '' : held.slice(0, 4).map((b) => { const mk = bizMark(b); return `<i class="${mk.cls}" style="--c:${tabColor(b)}">${mk.html}</i>`; }).join('')}</span>
          <em>${held.length}</em><span class="held-chev">${ic('chevron')}</span></button>
        ${heldOpen ? held.map(navOf).join('') : ''}
      </div>` : '';
    const fu = finUsed(), alerts = finAlerts();
    const me = CLOUD && Cloud.me;
    const meName = me ? (me.name || me.email.split('@')[0]) : '';
    $('#sidebar').innerHTML = `
      <div class="brand"><div class="brand-mark logo"><img src="img/logo.svg?v=3" alt="BF"></div><div class="brand-text"><h1>Belal T. Fares</h1><small>Command center</small></div></div>
      <div class="nav-group">
        <div class="nav-label"><span>Businesses</span><em>${live.length}</em></div>${nav}
      </div>
      ${heldNav}
      <div class="nav-group">
        <div class="nav-label"><span>Money</span></div>
        ${item('finance', FIN_NAV, ic('wallet'), 'Financial Manager',
          fu == null ? 'Fin Tracking' : `${Math.round(fu * 100)}% used · ${alerts ? `${alerts} over budget` : 'on budget'}`,
          navRing(fu, fu == null ? '' : `${Math.round(fu * 100)}% of this month's budget used`), alerts ? `<span class="badge-count" title="${alerts} categories over budget">${alerts}</span>` : '', 'Financial Manager')}
      </div>
      <div class="sidebar-foot">
        ${me ? `<div class="me" title="${esc(me.email)}"><span class="me-avatar logo"><img src="img/logo.svg?v=3" alt=""></span><span class="me-text"><b>${esc(meName)}</b><small>${esc(me.email)}</small></span>
          <button class="icon-btn" data-act="signout" title="Sign out" aria-label="Sign out">${ic('logout')}</button></div>` : ''}
        <div class="foot-tools">
          <button class="icon-btn" data-act="settings" title="Settings" aria-label="Settings">${ic('gear')}</button>
          <button class="icon-btn" data-act="export" title="Export backup" aria-label="Export backup">${ic('down')}</button>
          <button class="icon-btn" data-act="import" title="Import backup" aria-label="Import backup">${ic('up')}</button>
          <button class="icon-btn pin-btn ${UI.pinned ? 'on' : ''}" data-act="pin" title="${UI.pinned ? 'Auto-hide the sidebar' : 'Keep the sidebar open'}" aria-label="${UI.pinned ? 'Auto-hide the sidebar' : 'Keep the sidebar open'}" aria-pressed="${UI.pinned}">${ic('pin')}</button>
        </div>
      </div>`;
  }

  /** Overall % Used of the current budget month (Dashboard!G4), for the sidebar */
  function finUsed() {
    if (!S.fin) return null;
    try { const t = todayISO(); return window.FinEngine.period(S.fin, window.FinEngine.periodStartOf(S.fin, t), t).used; } catch (e) { return null; }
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
    // each business's time in its own colour (the one the sidebar shows), whatever page is open
    const track = segs.map((x) => `<div style="width:${100 * x.m / scale}%;background:${tabColor(x.b)}" data-tt="${esc(`<div class='tt-title'>${esc(x.b.name)}</div>${fmtMin(x.m)} today`)}"></div>`).join('');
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
        <select id="timer-biz" ${tm.running ? 'disabled' : ''} aria-label="Timer business">${S.businesses.filter((b) => !b.hold || tm.biz === b.id).map((b) => `<option value="${esc(b.id)}" ${tm.biz === b.id ? 'selected' : ''}>${esc(b.short || b.name)}</option>`).join('')}</select>
        <span class="clock" id="clock">${tm.running ? clockText() : '00:00'}</span>
        <button class="btn round ${tm.running ? '' : 'primary'}" data-act="timer" aria-label="${tm.running ? 'Stop' : 'Start'} timer">${ic(tm.running ? 'stop' : 'play')}</button>
      </div>
      ${syncBadge()}
      ${UI.tab === 'finance' ? `<button class="btn round ghost pv-btn ${UI.priv ? 'on' : ''}" id="pv-btn" aria-pressed="${UI.priv}" title="${UI.priv ? 'Private mode is on: amounts are hidden. Click to show them, or press and hold to peek' : 'Hide amounts (H)'}" aria-label="${UI.priv ? 'Show amounts' : 'Hide amounts'}">${ic(UI.priv ? 'eyeoff' : 'eye')}${UI.priv ? '<span class="pv-label">Private</span>' : ''}</button>` : ''}
      ${(() => { const p = themePref(), i = THEMES.findIndex(([k]) => k === p), nx = THEMES[(i + 1) % 3]; return `<button class="btn round ghost" data-act="theme" title="Theme: ${THEMES[i][1]} · click for ${nx[1]}" aria-label="Theme: ${THEMES[i][1]}. Switch to ${nx[1]}">${ic(THEMES[i][2])}</button>`; })()}`;
  }
  function clockText() {
    const s = Math.floor((Date.now() - S.timer.start) / 1000);
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }
  setInterval(() => { if (S.timer.running) { const c = $('#clock'); if (c) c.textContent = clockText(); } }, 1000);

  /** a tab bar wider than the page: fade the edge that hides tabs (and, on a new page, bring the open tab into view) */
  function tabEdges(nav, reveal) {
    if (!nav) return;
    if (reveal) { const a = $('.subtab.active', nav); if (a && (a.offsetLeft < nav.scrollLeft || a.offsetLeft + a.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = a.offsetLeft - 24; }
    nav.classList.toggle('more-l', nav.scrollLeft > 2);
    nav.classList.toggle('more-r', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    if (!nav.dataset.edges) { nav.dataset.edges = '1'; nav.addEventListener('scroll', () => tabEdges(nav), { passive: true });
      nav.addEventListener('wheel', (e) => { if (nav.scrollWidth <= nav.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; nav.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false }); }
  }
  function renderContent() {
    const el = $('#content');
    if (UI.tab !== 'finance' && !BIZ(UI.tab)) UI.tab = (activeBiz()[0] || S.businesses[0])?.id || 'finance';
    if (CLOUD && !Cloud.ready && !S.fin && !S.businesses.length) el.innerHTML = `<div class="page"><div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Loading your workspace from Drive…</h3><p class="muted">This takes a few seconds the first time on a device.</p></div></div>`;
    else if (UI.tab === 'finance') el.innerHTML = `<div class="page">${financeView()}</div>`;
    else el.innerHTML = `<div class="page">${bizView(BIZ(UI.tab))}</div>`;
    const cb = BIZ(UI.tab);
    if (isMastered(cb?.id)) setTimeout(() => loadMonitor(cb.id), 0);
    if (isStored(cb?.id)) setTimeout(() => loadStore(cb.id), 0);
    if (hasOps(cb?.id)) setTimeout(() => loadOps(cb.id), 0);
    if (hasColl(cb?.id) && UI.sub[cb.id] === 'collections') { setTimeout(() => loadColl(cb.id), 0); collHydrate(el); }
    if (hasStudy(cb?.id)) { studyState(cb); setTimeout(() => loadPlan(cb.id), 0); }
    if (cb?.kind === 'job' && cb.sheet && ['overview', 'plan'].includes(UI.sub[cb.id] || 'overview')) setTimeout(() => loadPlan(cb.id), 0);
    const w = UI.tab === 'finance' ? FIN_WORLD : worldOf(cb);
    el.style.setProperty('--biz', w ? 'var(--wbiz)' : bizColor(UI.tab));
    applyWorld();
    if (UI.lastTab !== UI.tab) { $('.hero.wh', el)?.classList.add('enter'); UI.lastTab = UI.tab; }
    if (masked()) dressMasks(el);
    tabEdges($('.subtabs', el), true);
    bindDnD();
    $('.app').classList.remove('still'); updateStill(); // the new hero starts in motion, unless it is out of view
  }

  /* ================= business worlds: each business's own palette and motif =================
     Colours, motif and sector live on the business record (Drive data), set in "Edit business". */
  const HEX6 = /^#[0-9a-f]{6}$/i;
  const WORLDS = [['', 'None (plain)'], ['neural', 'Neural network (AI work)'], ['care', 'Care & health (pharmacy)'], ['soft', 'Soft & cosy (kidswear)'], ['commerce', 'Commerce & delivery (marketplace)'], ['data', 'Data aurora (data platform)']];
  const WORLD_NEUTRAL = { a: '#2f3542', ink: '#e9ebf2' }; // a motif chosen before its colours are
  function worldOf(b) {
    if (!b) return null;
    const w = WORLDS.some(([k]) => k && k === b.world) ? b.world : '';
    let a = HEX6.test(b.wa || '') ? b.wa : '', ink = HEX6.test(b.wb || '') ? b.wb : '';
    if (!a && w) { a = WORLD_NEUTRAL.a; ink = ink || WORLD_NEUTRAL.ink; }
    return a ? { a, ink: ink || '#ffffff', w } : null;
  }
  /** the colour a business shows in lists and charts: its own primary when it has one */
  const tabColor = (b) => worldOf(b)?.a || bizColor(b);
  function applyWorld() {
    const app = $('.app'); if (!app) return;
    const w = UI.tab === 'finance' ? FIN_WORLD : worldOf(BIZ(UI.tab));
    paintBackdrop(w);
    if (!w) { delete app.dataset.world; app.style.removeProperty('--wa'); app.style.removeProperty('--wink'); return; }
    app.dataset.world = w.w || 'plain';
    app.style.setProperty('--wa', w.a); app.style.setProperty('--wink', w.ink);
  }

  /* ---- Financial Manager's world: midnight navy and champagne gold ---- */
  const FIN_WORLD = { a: '#0E1A36', ink: '#E3C27A', w: 'wealth' };
  const FIN_NAV = '#C9A24D'; // the gold the sidebar shows for it

  // a smooth line through points (Catmull-Rom to Bézier)
  function smoothPath(pts) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]},${p2[1]}`;
    }
    return d;
  }
  function wealthArt() {
    let seed = 5; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const pts = []; let y = 170;
    for (let x = 200; x <= 640; x += 40) { pts.push([x, Math.round(y)]); y = Math.max(40, Math.min(190, y - 10 + (rnd() - 0.42) * 34)); }
    const line = smoothPath(pts), last = pts[pts.length - 1];
    const candles = Array.from({ length: 11 }, (_, i) => {
      const x = 230 + i * 38, mid = 120 + (rnd() - 0.5) * 70, h = 14 + rnd() * 36, up = rnd() > 0.4;
      return `<g class="w-candle ${up ? 'up' : 'dn'}"><line x1="${x}" x2="${x}" y1="${Math.round(mid - h / 2 - 10)}" y2="${Math.round(mid + h / 2 + 10)}"/><rect x="${x - 5}" y="${Math.round(mid - h / 2)}" width="10" height="${Math.round(h)}" rx="1.5"/></g>`;
    }).join('');
    const coins = Array.from({ length: 6 }, (_, k) => `<g class="w-coin" style="animation-delay:-${(k * 1.3).toFixed(1)}s" transform="translate(${Math.round(300 + rnd() * 320)} 210)"><circle r="7"/><circle r="4.2" class="in"/></g>`).join('');
    return `<svg viewBox="0 0 640 220" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" focusable="false">
      <defs><linearGradient id="w-gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <g class="w-grid">${[60, 110, 160].map((gy) => `<line x1="180" x2="640" y1="${gy}" y2="${gy}"/>`).join('')}</g>
      ${candles}
      <path class="w-area" d="${line} L${last[0]},220 L${pts[0][0]},220Z"/>
      <path class="w-trend" d="${line}"/>
      <circle class="w-tip" cx="${last[0]}" cy="${last[1]}" r="4.5"/><circle class="w-tip-halo" cx="${last[0]}" cy="${last[1]}" r="11"/>
      ${coins}</svg>`;
  }
  function wealthBackdrop() {
    let seed = 41; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const W = 1600, H = 1000;
    const grid = [];
    for (let x = 0; x <= W; x += 80) grid.push(`<line x1="${x}" x2="${x}" y1="0" y2="${H}"/>`);
    for (let y = 0; y <= H; y += 80) grid.push(`<line x1="0" x2="${W}" y1="${y}" y2="${y}"/>`);
    const walk = (y0, drift) => { const p = []; let y = y0; for (let x = -40; x <= W + 40; x += 64) { p.push([x, Math.round(y)]); y += drift + (rnd() - 0.5) * 70; } return smoothPath(p); };
    const lines = [[760, -9], [520, -4], [300, 3]].map(([y0, dr], k) => `<path class="b-mkt" style="animation-delay:-${k * 4}s" d="${walk(y0, dr)}"/>`).join('');
    const candles = Array.from({ length: 34 }, (_, i) => {
      const x = 30 + i * 47, mid = 880 - i * 6 + (rnd() - 0.5) * 60, h = 20 + rnd() * 60, up = rnd() > 0.38;
      return `<g class="b-candle ${up ? 'up' : 'dn'}"><line x1="${x}" x2="${x}" y1="${Math.round(mid - h / 2 - 16)}" y2="${Math.round(mid + h / 2 + 16)}"/><rect x="${x - 9}" y="${Math.round(mid - h / 2)}" width="18" height="${Math.round(h)}" rx="2"/></g>`;
    }).join('');
    const dust = Array.from({ length: 60 }, () => `<circle class="b-gold" cx="${Math.round(rnd() * W)}" cy="${Math.round(rnd() * H)}" r="${(1.2 + rnd() * 2.4).toFixed(1)}" fill-opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`).join('');
    return `<svg class="wb-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g class="b-grid">${grid.join('')}</g>${candles}${lines}${dust}</svg>`;
  }

  /** the page-wide backdrop of a business's world: a large, faint version of its motif */
  function worldBackdrop(w) {
    if (w === 'wealth') return wealthBackdrop();
    let seed = 29; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const W = 1600, H = 1000, R = (v) => Math.round(v);
    const svg = (inner, defs = '') => `<svg class="wb-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;
    if (w === 'neural') {
      const n = Array.from({ length: 64 }, () => [R(rnd() * W), R(rnd() * H)]);
      const e = [];
      n.forEach((p, i) => n.forEach((q, k) => { if (k > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 190) e.push([p, q]); }));
      const pk = e.filter((_, i) => i % 9 === 4).slice(0, 10);
      return svg(`<g class="b-line">${e.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`).join('')}</g>
        <g class="b-node">${n.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i % 6 ? 2.6 : 5}" style="animation-delay:${(rnd() * 4).toFixed(2)}s"/>`).join('')}</g>
        ${pk.map(([p, q], i) => { const t = 0.3 + (i % 3) * 0.2; return `<circle class="b-spark" r="3.4" cx="${R(p[0] + (q[0] - p[0]) * t)}" cy="${R(p[1] + (q[1] - p[1]) * t)}"/>`; }).join('')}`);
    }
    if (w === 'care') {
      const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => { const t = Math.PI / 3 * k + Math.PI / 6; return `${R(cx + r * Math.cos(t))},${R(cy + r * Math.sin(t))}`; }).join(' ');
      const cells = [];
      for (let i = 0; i < 30; i++) for (let j = 0; j < 22; j++) if (rnd() > 0.8) cells.push(hex(i * 56 + (j % 2) * 28, j * 48, 27));
      const ecg = (y) => { let d = `M-40,${y}`, x = -40; while (x < W + 40) { d += ` L${x + 150},${y} L${x + 168},${y - 14} L${x + 184},${y} L${x + 196},${y} L${x + 210},${y - 80} L${x + 226},${y + 56} L${x + 242},${y - 20} L${x + 254},${y}`; x += 320; } return d; };
      const plus = Array.from({ length: 16 }, (_, k) => { const x = R(rnd() * W), y = R(rnd() * H); return `<path class="b-plus" style="animation-delay:${(k * 0.45).toFixed(2)}s" d="M${x - 9},${y} h18 M${x},${y - 9} v18"/>`; }).join('');
      return svg(`<g class="b-hex">${cells.map((c) => `<polygon points="${c}"/>`).join('')}</g>${plus}
        ${[260, 610, 900].map((y, k) => `<path class="b-ecg" style="animation-delay:-${k * 2.2}s" d="${ecg(y)}"/>`).join('')}`);
    }
    if (w === 'soft') {
      const cloud = (cx, cy, s, k) => `<g class="b-cloud" style="animation-delay:-${k * 3}s" transform="translate(${cx} ${cy}) scale(${s})"><circle cx="-26" cy="6" r="18"/><circle cx="0" cy="-6" r="26"/><circle cx="28" cy="4" r="20"/><rect x="-44" y="4" width="92" height="20" rx="10"/></g>`;
      const star = (x, y, k) => `<path class="b-star" style="animation-delay:${(k * 0.6).toFixed(1)}s" d="M${x},${y - 9} Q${x + 2},${y - 2} ${x + 9},${y} Q${x + 2},${y + 2} ${x},${y + 9} Q${x - 2},${y + 2} ${x - 9},${y} Q${x - 2},${y - 2} ${x},${y - 9}Z"/>`;
      const clouds = Array.from({ length: 9 }, (_, k) => cloud(R(rnd() * W), R(rnd() * H), (1.2 + rnd() * 1.6).toFixed(2), k)).join('');
      const stars = Array.from({ length: 16 }, (_, k) => star(R(rnd() * W), R(rnd() * H), k)).join('');
      const snow = Array.from({ length: 80 }, () => `<circle class="b-snow" cx="${R(rnd() * W)}" cy="${R(rnd() * H)}" r="${(1.8 + rnd() * 3).toFixed(1)}" fill-opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`).join('');
      return svg(`${clouds}
        <path class="b-stitch" d="M-50,820 C300,640 620,900 980,700 S1460,560 1700,640"/><path class="b-stitch" d="M-50,240 C260,320 520,140 860,220 S1380,330 1700,180"/>
        ${stars}${snow}`);
    }
    if (w === 'commerce') {
      const dots = []; for (let x = 20; x < W; x += 40) for (let y = 20; y < H; y += 40) if (rnd() > 0.55) dots.push(`<circle cx="${x}" cy="${y}" r="1.4"/>`);
      const routes = Array.from({ length: 6 }, () => { const a = [R(rnd() * W), R(rnd() * H)], b = [R(rnd() * W), R(rnd() * H)]; const c = [R((a[0] + b[0]) / 2 + (rnd() - 0.5) * 500), R(Math.min(a[1], b[1]) - 160 - rnd() * 200)]; return { a, b, c, d: `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}` }; });
      const pin = ([x, y]) => `<path class="b-pin" d="M${x},${y} c-8,-11 -13,-17 -13,-24 a13,13 0 1 1 26,0 c0,7 -5,13 -13,24z"/>`;
      const box = (x, y, s, k) => `<g class="b-box" style="animation-delay:-${k}s" transform="translate(${x} ${y}) scale(${s})"><polygon class="t" points="0,-14 26,-1 0,12 -26,-1"/><polygon class="l" points="-26,-1 0,12 0,40 -26,27"/><polygon class="r" points="0,12 26,-1 26,27 0,40"/></g>`;
      return svg(`<g class="b-dots">${dots.join('')}</g>
        ${routes.map((r) => `<path class="b-route" d="${r.d}"/>`).join('')}
        ${routes.map((r) => pin(r.a) + pin(r.b)).join('')}
        ${Array.from({ length: 7 }, (_, k) => box(R(rnd() * W), R(rnd() * H), (1.2 + rnd()).toFixed(2), k)).join('')}
        ${routes.map((r) => `<circle class="b-courier" r="5" cx="${R((r.a[0] + 2 * r.c[0] + r.b[0]) / 4)}" cy="${R((r.a[1] + 2 * r.c[1] + r.b[1]) / 4)}"/>`).join('')}`);
    }
    if (w === 'data') {
      const stars = Array.from({ length: 160 }, () => `<circle class="b-dust" cx="${R(rnd() * W)}" cy="${R(rnd() * H)}" r="${(0.6 + rnd() * 1.8).toFixed(1)}" style="animation-delay:${(rnd() * 5).toFixed(1)}s"/>`).join('');
      const st = [[980, 330], [1060, 300], [1130, 306], [1190, 330], [1200, 400], [1300, 410], [1310, 330]];
      const lines = [[0, 1], [1, 2], [2, 3], [3, 6], [6, 5], [5, 4], [4, 3]];
      const polaris = [1350, 120];
      const defs = `<linearGradient id="b-au" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset=".45" stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`;
      return svg(`<g class="b-aurora"><path d="M-200,260 C200,80 520,360 900,180 S1500,120 1900,260 L1900,560 C1500,420 1200,560 900,460 S300,420 -200,560Z"/><path class="b" d="M-200,380 C260,220 600,460 980,300 S1600,300 1900,380 L1900,640 C1500,520 1100,660 760,560 S200,560 -200,640Z"/></g>
        ${stars}
        <g class="b-const">${lines.map(([a, c]) => `<line x1="${st[a][0]}" y1="${st[a][1]}" x2="${st[c][0]}" y2="${st[c][1]}"/>`).join('')}<line class="p" x1="${st[6][0]}" y1="${st[6][1]}" x2="${polaris[0]}" y2="${polaris[1] + 14}"/></g>
        ${st.map(([x, y]) => `<circle class="b-st" cx="${x}" cy="${y}" r="4"/>`).join('')}
        <g class="b-polaris" transform="translate(${polaris[0]} ${polaris[1]})"><circle r="22" class="halo"/><path d="M0,-22 L4,-4 L22,0 L4,4 L0,22 L-4,4 L-22,0 L-4,-4Z"/></g>`, defs);
    }
    return '';
  }

  /** shows the active business's world behind the page, crossfading when the world changes */
  function paintBackdrop(w) {
    const main = $('.main'); if (!main) return;
    let bg = $('#world-bg');
    if (!bg) { bg = document.createElement('div'); bg.id = 'world-bg'; bg.className = 'world-bg'; bg.setAttribute('aria-hidden', 'true'); main.prepend(bg); }
    const key = w ? `${w.w}|${w.a}|${w.ink}` : '';
    if (bg.dataset.key === key) return;
    bg.dataset.key = key;
    $$('.wb-layer', bg).forEach((old) => { old.classList.remove('on'); setTimeout(() => old.remove(), 300); });
    if (!w) return;
    const layer = document.createElement('div');
    layer.className = `wb-layer wb-${w.w || 'plain'}`;
    layer.innerHTML = `<i class="wb-blob a"></i><i class="wb-blob b"></i>${w.w ? worldBackdrop(w.w) : ''}<i class="wb-grain"></i>`;
    bg.appendChild(layer);
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('on')));
  }
  // a soft light follows the pointer across the backdrop (a layer that is moved, never repainted)
  (() => {
    let raf = 0, ev = null;
    document.addEventListener('pointermove', (e) => {
      ev = e; if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const app = $('.app'); if (!app || !app.dataset.world || !ev) return;
        const bg = $('#world-bg'); if (bg) { const r = bg.getBoundingClientRect(); bg.style.setProperty('--mx', `${ev.clientX - r.left}px`); bg.style.setProperty('--my', `${ev.clientY - r.top}px`); }
      });
    }, { passive: true });
  })();

  /** the hero's motion rests while the page scrolls and while the hero is scrolled out of view */
  let scrolling = false, scrollT = 0;
  function updateStill() {
    const app = $('.app'), c = $('#content'), hero = $('.hero.wh', c); if (!app) return;
    const still = scrolling || !hero || c.scrollTop > hero.offsetTop + hero.offsetHeight;
    if (app.classList.contains('still') === still) return;
    app.classList.toggle('still', still);
    $$('.wh-art svg', c).forEach((s) => (still ? s.pauseAnimations?.() : s.unpauseAnimations?.())); // SVG motion paths are not CSS animations
  }
  $('#content').addEventListener('scroll', () => {
    if (!scrolling) { scrolling = true; updateStill(); }
    clearTimeout(scrollT); scrollT = setTimeout(() => { scrolling = false; updateStill(); }, 180);
  }, { passive: true });

  /** the motif drawn on the right of a business's hero (SVG, coloured with currentColor) */
  function worldArt(w) {
    if (w === 'wealth') return wealthArt();
    let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const W = 640, H = 220, i0 = (v) => Math.round(v);
    const svg = (inner, defs = '') => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" focusable="false">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;
    if (w === 'neural') {
      const n = [];
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) n.push([150 + i * 64 + (rnd() - 0.5) * 38, 28 + j * 55 + (rnd() - 0.5) * 30]);
      const e = [];
      n.forEach((p, i) => n.forEach((q, k) => { if (k > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 92) e.push([p, q]); }));
      const packets = e.filter((_, i) => i % 6 === 2).slice(0, 6);
      return svg(`<g class="w-line">${e.map(([p, q]) => `<line x1="${i0(p[0])}" y1="${i0(p[1])}" x2="${i0(q[0])}" y2="${i0(q[1])}"/>`).join('')}</g>
        <g class="w-node">${n.map((p, i) => `<circle cx="${i0(p[0])}" cy="${i0(p[1])}" r="${i % 5 ? 2.4 : 4.2}" style="animation-delay:${(rnd() * 3).toFixed(2)}s"/>`).join('')}</g>
        ${packets.map(([p, q], i) => `<circle class="w-spark" r="2.8"><animateMotion dur="${(2.2 + i * 0.6).toFixed(1)}s" repeatCount="indefinite" path="M${i0(p[0])},${i0(p[1])} L${i0(q[0])},${i0(q[1])}"/></circle>`).join('')}`);
    }
    if (w === 'care') {
      const hex = (cx, cy, R) => Array.from({ length: 6 }, (_, k) => { const t = Math.PI / 3 * k + Math.PI / 6; return `${i0(cx + R * Math.cos(t))},${i0(cy + R * Math.sin(t))}`; }).join(' ');
      const cells = [];
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) if (rnd() > 0.42) cells.push(hex(330 + i * 42 + (j % 2) * 21, 20 + j * 36, 20));
      let d = 'M0,150', x = 0;
      while (x < W) { d += ` L${x + 70},150 L${x + 82},140 L${x + 92},150 L${x + 100},150 L${x + 110},92 L${x + 122},186 L${x + 134},136 L${x + 142},150`; x += 160; }
      const plus = [[250, 44], [600, 190], [470, 200], [560, 40]].map(([px, py], k) => `<path class="w-plus" style="animation-delay:${k * 0.8}s" d="M${px - 7},${py} h14 M${px},${py - 7} v14"/>`).join('');
      return svg(`<g class="w-hex">${cells.map((c) => `<polygon points="${c}"/>`).join('')}</g>${plus}
        <path class="w-ecg-glow" d="${d}"/><path class="w-ecg" d="${d}"/>`);
    }
    if (w === 'soft') {
      const cloud = (cx, cy, s) => `<g class="w-cloud" transform="translate(${cx} ${cy}) scale(${s})"><circle cx="-26" cy="6" r="18"/><circle cx="0" cy="-6" r="26"/><circle cx="28" cy="4" r="20"/><rect x="-44" y="4" width="92" height="20" rx="10"/></g>`;
      const star = (sx, sy, k) => `<path class="w-star" style="animation-delay:${k * 0.7}s" d="M${sx},${sy - 7} Q${sx + 1.5},${sy - 1.5} ${sx + 7},${sy} Q${sx + 1.5},${sy + 1.5} ${sx},${sy + 7} Q${sx - 1.5},${sy + 1.5} ${sx - 7},${sy} Q${sx - 1.5},${sy - 1.5} ${sx},${sy - 7}Z"/>`;
      const snow = Array.from({ length: 22 }, (_, k) => `<circle class="w-snow" cx="${i0(230 + rnd() * 400)}" cy="${i0(-20 - rnd() * 40)}" r="${(1.6 + rnd() * 2.2).toFixed(1)}" style="animation-duration:${(6 + rnd() * 6).toFixed(1)}s;animation-delay:-${(rnd() * 10).toFixed(1)}s"/>`).join('');
      return svg(`${cloud(470, 70, 1.1)}${cloud(590, 140, 0.8)}${cloud(330, 150, 0.7)}
        <path class="w-stitch" d="M250,200 C330,120 420,210 520,150 S620,110 660,130"/><path class="w-stitch" d="M300,30 C380,70 470,0 560,40"/>
        ${star(400, 30, 0)}${star(610, 60, 1)}${star(280, 90, 2)}${star(540, 196, 3)}${snow}`);
    }
    if (w === 'commerce') {
      const box = (x, y, s, k) => `<g class="w-box" style="animation-delay:${k * 0.9}s" transform="translate(${x} ${y}) scale(${s})">
        <polygon class="t" points="0,-14 26,-1 0,12 -26,-1"/><polygon class="l" points="-26,-1 0,12 0,40 -26,27"/><polygon class="r" points="0,12 26,-1 26,27 0,40"/><path class="tape" d="M-13,-7.5 L13,5.5"/></g>`;
      const pin = (px, py) => `<path class="w-pin" d="M${px},${py} c-7,-9 -11,-14 -11,-20 a11,11 0 1 1 22,0 c0,6 -4,11 -11,20z"/><circle class="w-pin-dot" cx="${px}" cy="${py - 20}" r="3.6"/>`;
      const r1 = 'M250,170 C330,60 420,190 520,90 S620,70 640,40', r2 = 'M300,40 C380,110 450,30 560,150';
      return svg(`<path class="w-route" d="${r1}"/><path class="w-route" d="${r2}"/>
        ${pin(250, 170)}${pin(470, 120)}${pin(560, 150)}
        ${box(400, 150, 1, 0)}${box(610, 175, 0.8, 1)}${box(345, 70, 0.7, 2)}
        <circle class="w-courier" r="4.5"><animateMotion dur="6s" repeatCount="indefinite" path="${r1}"/></circle>
        <circle class="w-courier" r="3.5"><animateMotion dur="7.5s" repeatCount="indefinite" path="${r2}"/></circle>`);
    }
    if (w === 'data') {
      // the Great Bear (Ursa Major's dipper) pointing to the North Star
      const st = [[250, 160], [300, 148], [342, 150], [378, 160], [386, 196], [440, 200], [444, 160]];
      const lines = [[0, 1], [1, 2], [2, 3], [3, 6], [6, 5], [5, 4], [4, 3]];
      const polaris = [372, 58];
      const dust = Array.from({ length: 26 }, () => `<circle class="w-dust" cx="${i0(200 + rnd() * 440)}" cy="${i0(rnd() * 210)}" r="${(0.7 + rnd() * 1.3).toFixed(1)}" style="animation-delay:${(rnd() * 4).toFixed(1)}s"/>`).join('');
      const defs = `<linearGradient id="w-au" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".0"/><stop offset=".5" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`;
      return svg(`<g class="w-aurora"><path d="M120,120 C260,40 380,150 520,70 S760,90 820,60 L820,220 L120,220Z"/><path class="b" d="M160,160 C300,90 420,190 560,110 S760,140 820,110 L820,220 L160,220Z"/></g>${dust}
        <g class="w-const">${lines.map(([a, c]) => `<line x1="${st[a][0]}" y1="${st[a][1]}" x2="${st[c][0]}" y2="${st[c][1]}"/>`).join('')}
        <line class="w-pointer" x1="${st[6][0]}" y1="${st[6][1]}" x2="${polaris[0]}" y2="${polaris[1] + 8}"/></g>
        ${st.map(([x, y]) => `<circle class="w-st" cx="${x}" cy="${y}" r="3"/>`).join('')}
        <g class="w-polaris" transform="translate(${polaris[0]} ${polaris[1]})"><circle r="12" class="halo"/><path d="M0,-13 L2.4,-2.4 L13,0 L2.4,2.4 L0,13 L-2.4,2.4 L-13,0 L-2.4,-2.4Z"/></g>`, defs);
    }
    return '';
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
    const m = metrics(b.id);
    const [hc, hl] = healthLabel(m.health);
    const work = b.kind === 'job';
    const counts = { milestones: of('milestones', b.id).length, actions: m.open, decisions: m.pendingDecisions, deps: m.waiting,
      meetings: work ? meetingsOf(b.id).filter(isUpcoming).length : 0, questions: of('questions', b.id).filter((q) => q.status === 'open').length };
    const ops = hasOps(b.id), O = ops ? opsOf(b.id) : null;
    if (O) { counts.production = O.production.filter(prodLate).length; counts.materials = O.materials.filter((x) => /out|low/i.test(x.status)).length; }
    const study = !work && !ops && hasStudy(b.id);
    if (study) { const SM = studyOf(b); counts['fs-questions'] = SM?.checks?.filter((c) => !c.ok).length || 0; }
    const subs0 = work ? WORK_SUBS : ops ? [...OPS_SUBS, ...SUBS.slice(1)] : study ? [...STUDY_SUBS, ...SUBS.slice(1)] : SUBS;
    const subs = !work && hasColl(b.id) ? [subs0[0], ['collections', 'Collections'], ...subs0.slice(1)] : subs0;
    const sub = subs.some(([k]) => k === (UI.sub[b.id] || 'overview')) ? (UI.sub[b.id] || 'overview') : 'overview';
    // money out: the operations sheet's own total when there is one, otherwise the business's transactions
    const spent = O && O.dash.out != null ? O.dash.out : spentOn(b.id);
    const mastered = isMastered(b.id), stored = isStored(b.id);
    const sheetUrl = mastered ? monState(b.id).data?.url : stored ? storeState(b.id).data?.url : '';
    return `
      <section class="card hero wh ${worldOf(b) ? 'in-world' : ''} ${b.hold ? 'held' : ''}">
        ${worldOf(b)?.w ? `<div class="wh-art">${worldArt(worldOf(b).w)}</div>` : ''}
        <div class="wh-id">
          ${(() => { const mk = bizMark(b), bg = mk.cls && /^#[0-9a-f]{3,8}$/i.test(b.logoBg || '') ? `;background:${b.logoBg}` : ''; return `<span class="wh-logo ${mk.cls}" style="--c:${tabColor(b)}${bg}">${mk.html}</span>`; })()}
          <div class="wh-text">
            ${b.sector ? `<div class="wh-kicker">${esc(b.sector)}</div>` : ''}
            <h2 class="wh-name">${esc(b.name)}</h2>
            <div class="tagline">${esc(b.tagline)}</div>
          </div>
        </div>
          <div class="hero-meta">
            <span class="pill ${hc}" title="Health score ${m.health}/100">${ic(hc === 'good' ? 'check' : 'alert')} ${hl} · ${m.health}</span>
            <span class="pill">${esc(b.status)}</span>
            ${b.partner ? `<span class="pill">${ic('users')} ${esc(b.partner)} · ${b.share === '' || b.share == null ? 'share to be agreed' : `my share ${b.share}%`}</span>` : ''}
            <span class="pill">${ic('flag')} ${heroNext(b, m)}</span>
            <span class="pill" title="Logged and timed this week">${ic('clock')} ${fmtMin(m.weekMin)} this week</span>
            ${b.budget ? `<span class="pill ${spent > b.budget ? 'bad' : ''}" title="${O ? 'Money out (operations sheet) of the budget' : 'Spent of the budget'}">${ic('wallet')} ${money(spent, undefined, 1)} / ${money(b.budget, undefined, 1)}</span>` : ''}
            ${mastered ? monPill(b) : ''}
            ${stored ? storePill(b) : ''}
            ${ops ? opsFilePick(b) : ''}
            ${ops ? opsPill(b) : ''}
            ${study ? studyChecksPill(b) : ''}
          </div>
        <div class="hero-actions">
          <button class="btn" data-act="add" data-type="log">${ic('clock')} Log</button>
          <button class="btn primary" data-act="add" data-type="action">${ic('plus')} Action</button>
          ${sheetUrl ? `<a class="icon-btn" href="${esc(sheetUrl)}" target="_blank" rel="noopener" title="Open the ${mastered ? 'monitoring' : 'business'} sheet" aria-label="Open the ${mastered ? 'monitoring' : 'business'} sheet">${ic('file')}</a>` : ''}
          ${ops && opsState(b.id).data?.url ? `<a class="icon-btn" href="${esc(opsState(b.id).data.url)}" target="_blank" rel="noopener" title="Open the operations sheet" aria-label="Open the operations sheet">${ic('monitor')}</a>` : ''}
          ${study && studyState(b).data?.url ? `<a class="icon-btn" href="${esc(studyState(b).data.url)}" target="_blank" rel="noopener" title="Open the feasibility study" aria-label="Open the feasibility study">${ic('file')}</a>` : ''}
          ${mastered || stored || ops ? `<button class="icon-btn" data-act="${mastered ? 'mon-refresh' : 'store-refresh'}" title="Read the sheet${stored && ops ? 's' : ''} again" aria-label="Read the sheet again">${ic('refresh')}</button>` : ''}
          ${b.hold ? '' : `<button class="icon-btn" data-act="hold" title="Put on hold: folds it away in the sidebar until you reactivate it" aria-label="Put on hold">${ic('pause')}</button>`}
          <button class="icon-btn" data-act="edit-biz" title="Edit business" aria-label="Edit business">${ic('edit')}</button>
        </div>
        ${b.hold ? (() => { const d = b.holdSince ? Math.max(0, Math.round((new Date(todayISO()) - new Date(b.holdSince)) / 864e5)) : null;
          return `<div class="held-band"><span class="held-mark">${ic('pause')}</span>
            <span class="held-text"><b>On hold${b.holdSince ? ` since ${fmtDate(b.holdSince)}` : ''}</b><small>${d ? `Paused for ${d} day${d === 1 ? '' : 's'}. ` : ''}Everything is kept as it was.</small></span>
            <button class="btn primary" data-act="hold">${ic('play')} Reactivate</button></div>`; })() : ''}
      </section>
      <nav class="subtabs ${ops || study ? 'grouped' : ''}">${subs.map(([k, l]) => `${(ops || study) && k === 'milestones' ? '<span class="subtab-sep" aria-hidden="true"></span>' : ''}<button class="subtab ${sub === k ? 'active' : ''}" data-act="sub" data-id="${k}">${l}${counts[k] ? `<span class="c ${k === 'production' || k === 'fs-questions' ? 'bad' : ''}">${counts[k]}</span>` : ''}</button>`).join('')}</nav>
      ${({ overview: work ? workOverview : ops ? opsOverview : study ? studySummary : overviewView,
        'fs-inputs': studyInputs, 'fs-market': (x) => (studyOf(x) ? fsTabHtml(studyOf(x).D, 'market', { top: studyHead(x) }) : studyGate(x)),
        'fs-model': studyModel, 'fs-ops': (x) => (studyOf(x) ? fsTabHtml(studyOf(x).D, 'ops', { top: studyHead(x) }) : studyGate(x)),
        'fs-monthly': studyMonthly, 'fs-annual': studyAnnual, 'fs-kpis': studyKpis, 'fs-brands': studyBrands, 'fs-questions': studyQuestions, 'fs-tabs': studyTabsView, milestones: milestonesView, actions: actionsView, decisions: decisionsView, log: logView, deps: depsView, team: teamView,
        meetings: meetingsView, questions: questionsView, people: peopleView, knowledge: knowledgeView, plan: planView,
        collections: collView, sales: opsSales, products: opsProducts, production: opsProduction, materials: opsMaterials, money: opsMoney, partners: opsPartners })[sub](b, m)}`;
  }

  /** the next thing on a business's calendar: a meeting (when it has them) or its next milestone */
  function heroNext(b, m) {
    const nm = b.kind === 'job' ? meetingsOf(b.id).filter(isUpcoming).pop() : null;
    if (nm) return `Next meeting: ${esc(nm.title)} · ${fmtDate(nm.date)}${nm.time ? ' ' + esc(meetTime(nm)) : ''}`;
    if (m.nextMs) return `Next: ${esc(m.nextMs.title)} · ${dueText(m.nextMs.due)}`;
    return b.kind === 'job' ? 'No meeting scheduled' : 'No open milestone';
  }

  /** the same time card on every business: minutes per day, then the latest sessions and log entries */
  function timeCard(b) {
    const recent = of('logs', b.id).sort((x, y) => y.date.localeCompare(x.date) || (y.created || '').localeCompare(x.created || '')).slice(0, 5);
    const total = of('logs', b.id).filter((l) => l.date > addDays(todayISO(), -14)).reduce((s, l) => s + (+l.minutes || 0), 0);
    return `<div class="card">
      <div class="card-head"><h3>Time invested — last 14 days</h3><span class="sub num">${fmtMin(total)} total</span></div>
      ${activityChart(b)}
      <div class="card-head mt"><h3>Sessions & log</h3><button class="btn sm ghost" data-act="sub" data-id="log">Open log</button></div>
      <div class="list">${recent.length ? recent.map((l) => `<div class="row"><span class="small num muted" style="width:52px;flex:none">${fmtDate(l.date)}</span>
        <div class="grow"><div class="title" style="white-space:nowrap">${esc(l.text || 'Log entry')}</div></div>
        ${l.kind === 'session' ? '<span class="pill info">timer</span>' : ''}<span class="small num muted">${fmtMin(l.minutes)}</span></div>`).join('')
        : '<div class="muted small">No sessions yet. Start the timer at the top, or press Log.</div>'}</div>
    </div>`;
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
      <button class="check ${isDone(a) ? 'on' : ''}" data-act="toggle" data-id="${esc(a.id)}" aria-label="Mark done">${isDone(a) ? ic('check') : ''}</button>
      <div class="grow">
        <div class="title" style="${isDone(a) ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${esc(a.title)}</div>
        <div class="meta"><span class="prio ${esc(a.priority)}">${esc(a.priority)}</span><span>${dueText(a.due, isDone(a))}</span>
          ${opts.showMs !== false && ms ? `<span>${ic('flag').replace('<svg', '<svg style="width:11px;height:11px;vertical-align:-1px"')} ${esc(ms.title)}</span>` : ''}
          <span>${esc(a.owner)}</span>${a.estimate ? `<span>~${fmtMin(a.estimate)}</span>` : ''}
          ${blockers.length ? `<span class="lock">${ic('lock')} waits on: ${esc(blockers.map((x) => x.title).join(', '))}</span>` : ''}
        </div>
      </div>
      <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="action" data-id="${esc(a.id)}" aria-label="Edit">${ic('edit')}</button></div>
    </div>`;
  }

  function nextActions(biz, n = 6) {
    const pr = { P1: 0, P2: 1, P3: 2 };
    return of('actions', biz).filter((a) => !isDone(a) && !isBlocked(a))
      .sort((a, b) => (isOverdue(b) - isOverdue(a)) || (pr[a.priority] - pr[b.priority]) || (a.due || '9').localeCompare(b.due || '9') || (b.status === 'doing') - (a.status === 'doing'))
      .slice(0, n);
  }

  function roadmapCard(b) {
    const ms = of('milestones', b.id).sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
    return `<div class="card">
            <div class="card-head"><h3>Milestone roadmap</h3><button class="btn sm ghost" data-act="sub" data-id="milestones">View all</button></div>
            ${ms.length ? `<div class="timeline">${ms.map((x) => {
              const late = x.status !== 'done' && x.due && x.due < todayISO();
              return `<div class="tl-item ${x.status === 'done' ? 'done' : x.status === 'active' ? 'active' : ''} ${late || x.status === 'at-risk' ? 'risk' : ''}">
                <div class="flex"><span class="t">${esc(x.title)}</span><span class="spacer"></span><span class="small num muted">${msProgress(x)}%</span></div>
                <div class="m">${dueText(x.due, x.status === 'done')}</div></div>`;
            }).join('')}</div>` : '<div class="empty">No milestones yet</div>'}
          </div>`;
  }
  function waitingCard(b) {
    const waiting = of('deps', b.id).filter((d) => d.status !== 'resolved');
    const blocked = of('actions', b.id).filter(isBlocked);
    return `<div class="card">
            <div class="card-head"><h3>Waiting on</h3><span class="sub">${waiting.length + blocked.length} item${waiting.length + blocked.length === 1 ? '' : 's'}</span></div>
            <div class="list">
              ${waiting.map((d) => `<div class="row"><span class="pill warn">${d.type === 'cross' ? 'Cross' : d.type === 'external' ? 'External' : 'Internal'}</span><div class="grow"><div class="title">${esc(d.title)}</div><div class="meta"><span>${esc(d.party)}</span><span>${dueText(d.expected)}</span></div></div></div>`).join('')}
              ${blocked.map((a) => `<div class="row"><span class="lock">${ic('lock')}</span><div class="grow"><div class="title">${esc(a.title)}</div><div class="meta">${unmetDeps(a).length ? 'waits on ' + esc(unmetDeps(a).map((x) => x.title).join(', ')) : 'marked blocked'}</div></div></div>`).join('')}
              ${!waiting.length && !blocked.length ? '<div class="muted small">Nothing blocking — clear runway.</div>' : ''}
            </div>
          </div>`;
  }

  function overviewView(b, m) {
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
          ${timeCard(b)}
        </div>
        <div class="stack">
          ${roadmapCard(b)}
          ${waitingCard(b)}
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
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="milestone" data-id="${esc(m.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="milestone" data-id="${esc(m.id)}" aria-label="Delete">${ic('trash')}</button></div></div>
          <div class="mtitle">${esc(m.title)}</div>
          ${m.desc ? `<div class="mdesc">${esc(m.desc)}</div>` : ''}
          <div class="flex small"><div class="bar" style="flex:1"><i style="width:${p}%"></i></div><span class="num">${p}%</span></div>
          <div class="list">${acts.slice(0, 5).map((a) => actionRow(a, { showMs: false })).join('')}${acts.length > 5 ? `<div class="small muted" style="padding-top:6px">+${acts.length - 5} more in Actions</div>` : ''}</div>
          <div class="mfoot"><span>${dueText(m.due, m.status === 'done')}</span><span>${acts.filter(isDone).length}/${acts.length} actions · ${esc(m.owner)}</span></div>
          <button class="btn sm ghost" data-act="add" data-type="action" data-ms="${esc(m.id)}">${ic('plus')} Add action to milestone</button>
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
        ${of('milestones', b.id).length ? `<select class="input" data-filter="milestone"><option value="">All milestones</option>${of('milestones', b.id).map((m) => `<option value="${esc(m.id)}" ${f.milestone === m.id ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select>` : ''}
        <select class="input" data-filter="owner"><option value="">All owners</option>${owners(b.id).map(([v]) => `<option ${f.owner === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <button class="btn primary" data-act="add" data-type="action">${ic('plus')} Action</button></div></div>
      <div class="kanban">${COLS.map(([k, l]) => {
        const list = acts.filter((a) => col(a) === k).sort((x, y) => pr[x.priority] - pr[y.priority] || (x.due || '9').localeCompare(y.due || '9'));
        return `<div class="kcol" data-col="${k}"><div class="kcol-head"><span>${l}</span><span class="c">${list.length}</span></div>
          ${list.map((a) => {
            const ms = S.milestones.find((m) => m.id === a.milestoneId); const bl = unmetDeps(a);
            return `<div class="card kcard" draggable="true" data-id="${esc(a.id)}">
              <div class="ktop"><span class="ktitle" data-act="edit" data-type="action" data-id="${esc(a.id)}">${esc(a.title)}</span><div class="row-actions"><button class="icon-btn" data-act="edit" data-type="action" data-id="${esc(a.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="action" data-id="${esc(a.id)}" aria-label="Delete">${ic('trash')}</button></div></div>
              ${ms ? `<div class="small muted">${esc(ms.title)}</div>` : ''}
              ${bl.length ? `<div class="lock">${ic('lock')} waits on ${esc(bl.map((x) => x.title).join(', '))}</div>` : ''}
              <div class="kmeta"><span class="prio ${esc(a.priority)}">${esc(a.priority)}</span><span>${dueText(a.due, isDone(a))}</span><span class="spacer"></span><span class="avatar" title="${esc(a.owner)}">${initials(a.owner)}</span></div>
            </div>`;
          }).join('')}</div>`;
      }).join('')}</div>
      <p class="small muted mt rw-hint">Drag cards between columns, or tap a card to change its status. Actions with unfinished dependencies stay in <b>Blocked</b> automatically until those are done.</p>`;
  }

  function decisionsView(b) {
    const ds = of('decisions', b.id).sort((x, y) => (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1) || (y.date || '').localeCompare(x.date || ''));
    const st = { pending: 'warn', decided: 'good', revisit: 'info' };
    return `<div class="section-head"><h3>Decision log</h3><div class="tools"><button class="btn primary" data-act="add" data-type="decision">${ic('plus')} Decision</button></div></div>
      ${ds.length ? `<div class="dlist">${ds.map((d) => `<div class="card dcard">
        <div class="dhead"><div class="flex"><span class="pill ${st[d.status]}">${d.status[0].toUpperCase() + d.status.slice(1)}</span><span class="dtitle">${esc(d.title)}</span></div>
          <div class="flex"><span class="pill ${d.impact === 'high' ? 'bad' : ''}">${esc(d.impact)} impact</span><span class="small muted num">${fmtDate(d.date)} · ${esc(d.owner)}</span>
          <span class="row-actions"><button class="icon-btn" data-act="edit" data-type="decision" data-id="${esc(d.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="decision" data-id="${esc(d.id)}" aria-label="Delete">${ic('trash')}</button></span></div></div>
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
          ${ls.map((l) => `<div class="card log-entry ${ownLog(l) ? 'own' : ''}"><div class="lm">${fmtMin(l.minutes)}${l.kind === 'session' ? '<br><span class="muted">timer</span>' : ''}</div>
            <div><div class="lt">${esc(l.text)}</div>${l.wins ? `<div class="lx">✓ ${esc(l.wins)}</div>` : ''}${l.blockers ? `<div class="lx" style="color:var(--warn)">⚠ ${esc(l.blockers)}</div>` : ''}</div>
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="log" data-id="${esc(l.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="log" data-id="${esc(l.id)}" aria-label="Delete">${ic('trash')}</button></div></div>`).join('')}</div>`).join('') : '<div class="empty"><strong>No log entries</strong>Log even 10 minutes — consistency beats intensity.</div>'}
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
            <td class="r" style="white-space:nowrap"><span class="row-actions"><button class="icon-btn" data-act="edit" data-type="dep" data-id="${esc(d.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="dep" data-id="${esc(d.id)}" aria-label="Delete">${ic('trash')}</button></span></td></tr>`).join('') : '<tr><td colspan="6" class="muted">No dependencies.</td></tr>'}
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
            <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="risk" data-id="${esc(r.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="risk" data-id="${esc(r.id)}" aria-label="Delete">${ic('trash')}</button></div></div>`).join('') : '<div class="muted small">No risks recorded.</div>'}</div></div>
      </div></div>`;
  }

  function teamView(b) {
    const ps = of('people', b.id);
    return `<div class="section-head"><h3>People you rely on</h3><div class="tools"><button class="btn primary" data-act="add" data-type="person">${ic('plus')} Person</button></div></div>
      ${ps.length ? `<div class="cgrid">${ps.map((p) => {
        const acts = S.actions.filter((a) => a.biz === b.id && a.owner === p.name);
        const open = acts.filter((a) => !isDone(a)), late = open.filter(isOverdue);
        return `<div class="card mcard"><div class="flex"><span class="avatar" style="width:36px;height:36px;font-size:13px">${initials(p.name)}</span><div class="grow"><div class="mtitle">${esc(p.name)}</div><div class="small muted">${esc(p.role)}</div></div>
          <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="person" data-id="${esc(p.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="person" data-id="${esc(p.id)}" aria-label="Delete">${ic('trash')}</button></div></div>
          ${p.contact ? `<div class="small">${esc(p.contact)}</div>` : ''}${p.notes ? `<div class="mdesc">${esc(p.notes)}</div>` : ''}
          <div class="flex small"><span class="pill">${open.length} open</span>${late.length ? `<span class="pill bad">${late.length} overdue</span>` : ''}<span class="pill good">${acts.length - open.length} done</span></div>
          <div class="list">${open.slice(0, 4).map((a) => actionRow(a)).join('')}</div></div>`;
      }).join('')}</div>` : '<div class="empty"><strong>No people yet</strong>Add partners and trusted individuals, then assign them actions to track their delivery.</div>'}`;
  }

  /* ---------------- work mode (a business of kind "job"): meetings, people & access, questions, knowledge, plan sheet ---------------- */
  const WORK_SUBS = [['overview', 'Overview'], ['meetings', 'Meetings'], ['actions', 'Actions'], ['decisions', 'Decisions'], ['questions', 'Questions'], ['people', 'People & access'], ['knowledge', 'Knowledge'], ['plan', 'Data & models'], ['log', 'Log']];
  const ACC = [['docs', 'Docs ready'], ['sent', 'Request sent'], ['accessId', 'Access ID'], ['workstation', 'Workstation'], ['laptop', 'Laptop'], ['internet', 'Internet']];
  const ACC_ST = { '': ['na', 'Not tracked'], todo: ['todo', 'To do'], waiting: ['wait', 'Waiting on others'], done: ['done', 'Done'] };
  const ACC_NEXT = { '': 'todo', todo: 'waiting', waiting: 'done', done: '' };
  const NOTE_KINDS = [['context', 'Context'], ['usecase', 'Use cases'], ['system', 'Systems & data'], ['idea', 'Ideas · extra mile']];
  const nowStamp = () => { const d = new Date(); return isoOf(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const isUpcoming = (m) => m.time ? (m.date || '') + 'T' + m.time >= nowStamp() : (m.date || '') > todayISO();
  const meetingsOf = (biz) => of('meetings', biz).sort((a, b) => ((b.date || '') + (b.time || '')).localeCompare((a.date || '') + (a.time || '')));
  const meetTime = (m) => m.time ? m.time + (m.end ? '–' + m.end : '') : '';
  const personName = (id) => S.people.find((p) => p.id === id)?.name || '';
  const meetingWho = (m) => [...(m.attendees || []).map(personName).filter(Boolean), ...String(m.guests || '').split(',').map((s) => s.trim()).filter(Boolean)];
  const lastMet = (p) => S.meetings.filter((m) => (m.attendees || []).includes(p.id) && !isUpcoming(m)).map((m) => m.date).sort().pop();
  const qPill = (s) => `<span class="pill ${s === 'open' ? 'warn' : s === 'answered' ? 'good' : ''}">${esc({ open: 'Open', answered: 'Answered', dropped: 'Dropped' }[s] || s)}</span>`;
  function accStats(biz) {
    let tracked = 0, done = 0, waiting = 0;
    of('people', biz).filter((p) => p.side === 'team').forEach((p) => ACC.forEach(([k]) => { const v = p['acc_' + k] || ''; if (v) tracked++; if (v === 'done') done++; if (v === 'waiting') waiting++; }));
    return { tracked, done, waiting };
  }

  function accMatrix(biz) {
    const team = of('people', biz).filter((p) => p.side === 'team' && ACC.some(([k]) => p['acc_' + k]));
    if (!team.length) return '<div class="muted small">No access steps tracked yet. Set them when you add or edit a team member.</div>';
    return `<div class="table-wrap"><table class="tbl acc"><thead><tr><th>Person</th>${ACC.map(([, l]) => `<th class="c">${l}</th>`).join('')}</tr></thead><tbody>
      ${team.map((p) => `<tr><td><b>${esc(p.name)}</b><div class="small muted">${esc([p.role, p.squad].filter(Boolean).join(' · '))}</div></td>
        ${ACC.map(([k, l]) => { const v = p['acc_' + k] || ''; const [c, tip] = ACC_ST[v] || ACC_ST['']; return `<td class="c"><button class="acc-dot ${c}" data-act="acc" data-id="${esc(p.id)}" data-k="${k}" title="${esc(l)}: ${tip}. Click to change." aria-label="${esc(p.name)} ${esc(l)}: ${tip}">${v === 'done' ? ic('check') : v === 'waiting' ? ic('clock') : v === 'todo' ? '' : '–'}</button></td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div>
      <div class="acc-legend small muted"><span><i class="acc-dot todo"></i>To do</span><span><i class="acc-dot wait"></i>Waiting on others</span><span><i class="acc-dot done"></i>Done</span><span><i class="acc-dot na"></i>Not tracked</span><span class="rw-hint">Click a dot to move it on.</span></div>`;
  }

  function meetingMini(m) {
    const d = new Date(m.date + 'T12:00:00');
    const n = S.actions.filter((a) => a.meetingId === m.id).length;
    return `<div class="row meet-mini ${isUpcoming(m) ? 'up' : ''}" data-act="sub" data-id="meetings"><div class="mdate"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-GB', { month: 'short' })}</span></div>
      <div class="grow"><div class="title">${esc(m.title)}</div><div class="meta">${m.time ? `<span>${esc(meetTime(m))}</span>` : ''}<span>${esc(meetingWho(m).join(', '))}</span>${n ? `<span>${n} action${n === 1 ? '' : 's'}</span>` : ''}</div></div>
      ${isUpcoming(m) ? '<span class="pill info">Upcoming</span>' : ''}</div>`;
  }

  /* ---- filter bar shared by the Monitoring Unit views: search + dropdowns, remembered per view ---- */
  UI.wf = readJSON(KEY + '.wf') || {};
  const wfOf = (scope) => (UI.wf[scope] = UI.wf[scope] || {});
  const wfSave = () => { try { localStorage.setItem(KEY + '.wf', JSON.stringify(UI.wf)); } catch (e) { /* memory only */ } };
  const wq = (scope, ...texts) => {
    const q = String(wfOf(scope).q || '').trim().toLowerCase(); if (!q) return true;
    const hay = texts.flat().map((x) => String(x ?? '')).join(' ').toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  };
  const uniqOf = (list) => [...new Set(list.map((x) => String(x ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  /** fields: [key, label, options] where an option is a value or [value, label] */
  function filterBar(scope, fields, shown, total, placeholder) {
    const f = wfOf(scope), active = (f.q ? 1 : 0) + fields.filter(([k]) => f[k]).length;
    return `<div class="filters" role="search">
      <label class="fsearch">${ic('search')}<input class="input" type="search" data-wq="${scope}" value="${esc(f.q || '')}" placeholder="${esc(placeholder || 'Search…')}" autocomplete="off" aria-label="Search"></label>
      ${fields.filter(([, , opts]) => opts.length).map(([k, label, opts]) => `<select class="input ${f[k] ? 'on' : ''}" data-wf="${scope}:${k}" aria-label="${esc(label)}"><option value="">${esc(label)}</option>${opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`).join('')}
      <span class="fcount">${shown === total ? `${total} shown` : `<b>${shown}</b> of ${total}`}</span>
      ${active ? `<button class="btn sm ghost" data-act="wf-clear" data-id="${scope}">${ic('x')} Clear</button>` : ''}
    </div>`;
  }
  const noMatch = (scope) => `<div class="nomatch">${ic('search')}<b>Nothing matches these filters</b><button class="btn sm" data-act="wf-clear" data-id="${scope}">Clear filters</button></div>`;
  /** a count pill that toggles a filter */
  const fpill = (scope, k, v, label, cls = '') => `<button class="pill pill-btn ${cls} ${wfOf(scope)[k] === v ? 'sel' : ''}" data-act="wf-set" data-id="${esc(scope + ':' + k + ':' + v)}">${label}</button>`;

  function workOverview(b, m) {
    const t = todayISO(), meets = meetingsOf(b.id), up = meets.filter(isUpcoming).reverse(), past = meets.filter((x) => !isUpcoming(x));
    const qs = of('questions', b.id), openQ = qs.filter((q) => q.status === 'open');
    const acc = accStats(b.id), po = planOpen(b.id);
    const withOthers = of('actions', b.id).filter((a) => !isDone(a) && a.owner && a.owner !== 'Me');
    const byOwner = {}; withOthers.forEach((a) => (byOwner[a.owner] = byOwner[a.owner] || []).push(a));
    const next = nextActions(b.id, 8).filter((a) => a.owner === 'Me' || !a.owner);
    const nx = up[0];
    return `
      <div class="grid kpis">
        ${kpi('Open actions', m.open, `${m.overdue} overdue · ${m.blocked} blocked`, m.overdue ? 'alert' : m.blocked ? 'warnv' : '')}
        ${kpi('Next meeting', nx ? fmtDate(nx.date) + (nx.time ? ` <small>${esc(meetTime(nx))}</small>` : '') : '—', nx ? esc(nx.title) : 'none scheduled')}
        ${kpi('Meetings held', past.length, `${past.filter((x) => x.date > addDays(t, -7)).length} in the last 7 days`)}
        ${kpi('Open questions', openQ.length, `${qs.filter((q) => q.status === 'answered').length} answered`, openQ.length ? 'warnv' : '')}
        ${kpi('Team access', acc.tracked ? Math.round(100 * acc.done / acc.tracked) + '%' : '—', acc.tracked ? `${acc.done}/${acc.tracked} steps done · ${acc.waiting} waiting` : 'not tracked yet', acc.waiting ? 'warnv' : '')}
        ${kpi('Plan open items', po ? po.open : '—', po ? `${po.high} high priority · from the plan sheet` : b.sheet ? 'open Data & models to read it' : 'no plan sheet linked', po && po.high ? 'warnv' : '')}
      </div>
      <div class="grid two-col mt">
        <div class="stack">
          <div class="card">
            <div class="card-head"><h3>My next actions</h3><span class="sub">unblocked · by urgency & priority</span></div>
            <div class="list">${next.length ? next.map((a) => actionRow(a)).join('') : '<div class="empty"><strong>Nothing actionable</strong>Add an action or unblock one.</div>'}</div>
            <form class="quick mt" data-form="quick-action"><input class="input" name="title" placeholder="Quick add a next step and press Enter…" autocomplete="off"><button class="btn primary">${ic('plus')}</button></form>
          </div>
          <div class="card">
            <div class="card-head"><h3>Meetings</h3><button class="btn sm ghost" data-act="sub" data-id="meetings">All minutes</button></div>
            <div class="list">${[...up, ...past.slice(0, 5)].map(meetingMini).join('') || '<div class="muted small">No meetings logged yet.</div>'}</div>
          </div>
          ${timeCard(b)}
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Access & onboarding</h3><button class="btn sm ghost" data-act="sub" data-id="people">People</button></div>${accMatrix(b.id)}</div>
          <div class="card"><div class="card-head"><h3>Open questions</h3><button class="btn sm ghost" data-act="add" data-type="question">${ic('plus')} Question</button></div>
            <div class="list">${openQ.length ? openQ.map((q) => `<div class="row"><span class="qmark">?</span><div class="grow"><div class="title">${esc(q.title)}</div><div class="meta">${q.askTo ? `<span>ask ${esc(q.askTo)}</span>` : ''}<span>raised ${fmtDate(q.raised)}</span></div></div><div class="row-actions"><button class="icon-btn" data-act="edit" data-type="question" data-id="${esc(q.id)}" aria-label="Edit">${ic('edit')}</button></div></div>`).join('') : '<div class="muted small">No open questions.</div>'}</div></div>
          <div class="card"><div class="card-head"><h3>With others</h3><span class="sub">open actions owned by someone else</span></div>
            <div class="list">${Object.keys(byOwner).length ? Object.entries(byOwner).map(([o, as]) => `<div class="owner-grp"><div class="owner-h"><span class="avatar">${initials(o)}</span><b>${esc(o)}</b><span class="pill">${as.length}</span></div>${as.map((a) => actionRow(a)).join('')}</div>`).join('') : '<div class="muted small">Nothing delegated.</div>'}</div></div>
        </div>
      </div>`;
  }

  function meetingCard(m) {
    const acts = S.actions.filter((a) => a.meetingId === m.id), decs = S.decisions.filter((d) => d.meetingId === m.id), qs = S.questions.filter((q) => q.meetingId === m.id);
    const who = meetingWho(m), d = new Date(m.date + 'T12:00:00');
    return `<div class="card meet ${isUpcoming(m) ? 'up' : ''}">
      <div class="mdate big"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-GB', { month: 'short' })}</span><small>${d.toLocaleDateString('en-GB', { weekday: 'short' })}</small></div>
      <div class="meet-body">
        <div class="flex"><span class="mtitle">${esc(m.title)}</span>${isUpcoming(m) ? '<span class="pill info">Upcoming</span>' : ''}<span class="spacer"></span>
          <span class="row-actions"><button class="icon-btn" data-act="edit" data-type="meeting" data-id="${esc(m.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="meeting" data-id="${esc(m.id)}" aria-label="Delete">${ic('trash')}</button></span></div>
        <div class="meta">${m.time ? `<span>${ic('clock')} ${esc(meetTime(m))}</span>` : ''}${m.place ? `<span>${esc(m.place)}</span>` : ''}${m.kind ? `<span class="pill">${esc(m.kind)}</span>` : ''}</div>
        ${who.length ? `<div class="who">${who.map((n) => `<span class="person-chip"><span class="avatar">${initials(n)}</span>${esc(n)}</span>`).join('')}</div>` : ''}
        ${m.notes ? `<div class="minutes">${esc(m.notes)}</div>` : ''}
        ${decs.length ? `<div class="msec"><h5>Decisions</h5>${decs.map((x) => `<div class="mline"><span class="pill ${x.status === 'decided' ? 'good' : 'warn'}">${esc(x.status)}</span><span class="grow"><b>${esc(x.title)}</b>${x.decision ? ` · ${esc(x.decision)}` : ''}</span><button class="icon-btn" data-act="edit" data-type="decision" data-id="${esc(x.id)}" aria-label="Edit">${ic('edit')}</button></div>`).join('')}</div>` : ''}
        ${acts.length ? `<div class="msec"><h5>Actions</h5><div class="list">${acts.map((a) => actionRow(a)).join('')}</div></div>` : ''}
        ${qs.length ? `<div class="msec"><h5>Questions</h5>${qs.map((q) => `<div class="mline">${qPill(q.status)}<span class="grow">${esc(q.title)}${q.answer ? ` · <b>${esc(q.answer)}</b>` : ''}</span><button class="icon-btn" data-act="edit" data-type="question" data-id="${esc(q.id)}" aria-label="Edit">${ic('edit')}</button></div>`).join('')}</div>` : ''}
        <div class="meet-add"><button class="btn sm ghost" data-act="add" data-type="action" data-meeting="${esc(m.id)}">${ic('plus')} Action</button><button class="btn sm ghost" data-act="add" data-type="decision" data-meeting="${esc(m.id)}">${ic('plus')} Decision</button><button class="btn sm ghost" data-act="add" data-type="question" data-meeting="${esc(m.id)}">${ic('plus')} Question</button></div>
      </div></div>`;
  }

  function meetingsView(b) {
    const sc = 'meet', f = wfOf(sc), all = meetingsOf(b.id), t = todayISO();
    const ms = all.filter((m) => (!f.when || (f.when === 'up' ? isUpcoming(m) : f.when === 'held' ? !isUpcoming(m) : !isUpcoming(m) && m.date >= addDays(t, -30)))
      && (!f.kind || m.kind === f.kind) && (!f.who || meetingWho(m).includes(f.who))
      && wq(sc, m.title, m.notes, m.place, m.kind, meetingWho(m), m.guests));
    const up = ms.filter(isUpcoming).reverse(), past = ms.filter((x) => !isUpcoming(x));
    return `<div class="section-head"><h3>Meetings & minutes</h3><div class="tools"><button class="btn primary" data-act="add" data-type="meeting">${ic('plus')} Meeting</button></div></div>
      ${all.length ? filterBar(sc, [['when', 'Any time', [['up', 'Upcoming'], ['held', 'Held'], ['30', 'Held in the last 30 days']]], ['kind', 'All types', uniqOf(all.map((m) => m.kind))], ['who', 'Anyone attending', uniqOf(all.flatMap(meetingWho))]], ms.length, all.length, 'Search titles, minutes, people…') : ''}
      ${up.length ? `<h4 class="grp">Upcoming <span>${up.length}</span></h4><div class="mlist">${up.map(meetingCard).join('')}</div>` : ''}
      ${past.length ? `<h4 class="grp">Held <span>${past.length}</span></h4><div class="mlist">${past.map(meetingCard).join('')}</div>` : ''}
      ${all.length ? (ms.length ? '' : noMatch(sc)) : '<div class="empty"><strong>No meetings yet</strong>Log each meeting with date, time, attendees and minutes, then add its actions, decisions and questions.</div>'}`;
  }

  function questionsView(b) {
    const sc = 'qs', f = wfOf(sc), all = of('questions', b.id);
    const qs = all.filter((q) => (!f.status || q.status === f.status) && (!f.ask || q.askTo === f.ask) && wq(sc, q.title, q.answer, q.askTo))
      .sort((x, y) => (x.status !== 'open') - (y.status !== 'open') || (y.raised || '').localeCompare(x.raised || ''));
    const n = (s) => all.filter((q) => q.status === s).length;
    return `<div class="section-head"><h3>Questions</h3><div class="tools">${[['open', 'Open', 'warn'], ['answered', 'Answered', 'good'], ['dropped', 'Dropped', '']].filter(([k]) => n(k)).map(([k, l, c]) => fpill(sc, 'status', k, `${l} · ${n(k)}`, c)).join('')}<button class="btn primary" data-act="add" data-type="question">${ic('plus')} Question</button></div></div>
      ${all.length ? filterBar(sc, [['status', 'Any status', [['open', 'Open'], ['answered', 'Answered'], ['dropped', 'Dropped']]], ['ask', 'Anyone to ask', uniqOf(all.map((q) => q.askTo))]], qs.length, all.length, 'Search questions and answers…') : ''}
      ${qs.length ? `<div class="card"><div class="list">${qs.map((q) => { const mt = S.meetings.find((x) => x.id === q.meetingId); return `<div class="row q-row ${q.status}">${qPill(q.status)}
        <div class="grow"><div class="title">${esc(q.title)}</div><div class="meta">${q.askTo ? `<span>ask ${esc(q.askTo)}</span>` : ''}<span>raised ${fmtDate(q.raised)}</span>${mt ? `<span>from ${esc(mt.title)}</span>` : ''}${q.answeredOn ? `<span>answered ${fmtDate(q.answeredOn)}</span>` : ''}</div>
        ${q.answer ? `<div class="answer">${esc(q.answer)}</div>` : ''}</div>
        <div class="row-actions"><button class="icon-btn" data-act="edit" data-type="question" data-id="${esc(q.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="question" data-id="${esc(q.id)}" aria-label="Delete">${ic('trash')}</button></div></div>`; }).join('')}</div></div>`
        : all.length ? noMatch(sc) : '<div class="empty"><strong>No questions</strong>Track what you still need to find out, and who can answer it.</div>'}
      ${b.sheet ? '<p class="small muted mt">The plan sheet\'s own open items are in Data & models → Open items.</p>' : ''}`;
  }

  function peopleView(b) {
    const sc = 'ppl', f = wfOf(sc), all = of('people', b.id);
    const sideL = { team: 'Our team', client: 'Client', other: 'Other' };
    const ps = all.filter((p) => (!f.side || p.side === f.side) && (!f.org || p.org === f.org) && (!f.squad || p.squad === f.squad) && wq(sc, p.name, p.role, p.org, p.squad, p.notes, p.contact))
      .sort((x, y) => (x.side === 'team' ? 0 : 1) - (y.side === 'team' ? 0 : 1));
    return `<div class="section-head"><h3>People & access</h3><div class="tools"><button class="btn" data-act="add" data-type="person" data-side="team">${ic('plus')} Team member</button><button class="btn primary" data-act="add" data-type="person" data-side="client">${ic('plus')} Stakeholder</button></div></div>
      <div class="card"><div class="card-head"><h3>Access & onboarding</h3><span class="sub">per team member</span></div>${accMatrix(b.id)}</div>
      <div class="card mt"><div class="card-head"><h3>Directory</h3><span class="sub">${all.length} people</span></div>
        ${all.length ? filterBar(sc, [['side', 'Any side', Object.entries(sideL).filter(([k]) => all.some((p) => p.side === k))], ['org', 'Any organisation', uniqOf(all.map((p) => p.org))], ['squad', 'Any squad', uniqOf(all.map((p) => p.squad))]], ps.length, all.length, 'Search names, roles, notes…') : ''}
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Side</th><th>Role</th><th>Squad / org</th><th class="r">Open actions</th><th>Last met</th><th></th></tr></thead><tbody>
        ${ps.length ? ps.map((p) => { const open = S.actions.filter((a) => a.biz === b.id && a.owner === p.name && !isDone(a)).length; const lm = lastMet(p); return `<tr>
          <td><div class="flex"><span class="avatar">${initials(p.name)}</span><div><b>${esc(p.name)}</b>${p.notes ? `<div class="small muted">${esc(p.notes)}</div>` : ''}</div></div></td>
          <td><span class="pill ${p.side === 'team' ? 'info' : ''}">${esc(sideL[p.side] || '—')}</span></td><td>${esc(p.role || '')}</td><td>${esc([p.squad, p.org].filter(Boolean).join(' · '))}</td>
          <td class="r num">${open || ''}</td><td class="num">${lm ? fmtDate(lm) : ''}</td>
          <td class="r" style="white-space:nowrap"><span class="row-actions"><button class="icon-btn" data-act="edit" data-type="person" data-id="${esc(p.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="person" data-id="${esc(p.id)}" aria-label="Delete">${ic('trash')}</button></span></td></tr>`; }).join('') : `<tr><td colspan="7">${all.length ? noMatch(sc) : '<span class="muted">No people yet.</span>'}</td></tr>`}
        </tbody></table></div></div>`;
  }

  function knowledgeView(b) {
    const sc = 'kn', f = wfOf(sc), all = of('notes', b.id);
    const ns = all.filter((n) => (!f.kind || (n.kind || 'context') === f.kind) && wq(sc, n.title, n.body));
    return `<div class="section-head"><h3>Knowledge</h3><div class="tools">${NOTE_KINDS.filter(([k]) => all.some((n) => (n.kind || 'context') === k)).map(([k, l]) => fpill(sc, 'kind', k, `${l} · ${all.filter((n) => (n.kind || 'context') === k).length}`)).join('')}<button class="btn primary" data-act="add" data-type="note">${ic('plus')} Note</button></div></div>
      ${all.length ? filterBar(sc, [['kind', 'All sections', NOTE_KINDS.filter(([k]) => all.some((n) => (n.kind || 'context') === k))]], ns.length, all.length, 'Search notes…') : ''}
      ${ns.length ? NOTE_KINDS.map(([k, l]) => { const list = ns.filter((n) => (n.kind || 'context') === k).sort((x, y) => (y.date || '').localeCompare(x.date || '')); return list.length ? `<h4 class="grp">${l} <span>${list.length}</span></h4><div class="kgrid">${list.map((n) => `<div class="card note ${k}">
          <div class="flex"><span class="mtitle">${esc(n.title)}</span><span class="spacer"></span><span class="row-actions"><button class="icon-btn" data-act="edit" data-type="note" data-id="${esc(n.id)}" aria-label="Edit">${ic('edit')}</button><button class="icon-btn" data-act="del" data-type="note" data-id="${esc(n.id)}" aria-label="Delete">${ic('trash')}</button></span></div>
          <div class="minutes">${esc(n.body || '')}</div>${n.date ? `<div class="small muted">${fmtDate(n.date)}</div>` : ''}</div>`).join('')}</div>` : ''; }).join('')
        : all.length ? noMatch(sc) : '<div class="empty"><strong>No notes yet</strong>Keep context, use cases, systems and ideas here.</div>'}`;
  }

  /* ---- monitoring sheet: the master copy of a work business, read live and written back row by row ---- */
  const MON_COLLS = ['people', 'meetings', 'actions', 'decisions', 'questions', 'notes', 'logs'];
  const MON_MAP = {
    act: { todo: 'To do', doing: 'In progress', blocked: 'Blocked', done: 'Done' },
    q: { open: 'Open', answered: 'Answered', dropped: 'Dropped' },
    dec: { pending: 'Pending', decided: 'Decided', revisit: 'Revisit' },
    side: { team: 'Our team', client: 'Client', other: 'Other' },
    acc: { todo: 'To do', waiting: 'Waiting', done: 'Done' },
    note: { context: 'Context', usecase: 'Use case', system: 'Systems & data', idea: 'Idea' },
    impact: { low: 'Low', medium: 'Medium', high: 'High' },
    prio: { P1: 'P1', P2: 'P2', P3: 'P3' },
  };
  const isMastered = (biz) => { const b = BIZ(biz); return !!(b && b.kind === 'job' && b.monitor); };
  function monState(biz) {
    UI.mons = UI.mons || {};
    if (!UI.mons[biz]) UI.mons[biz] = { data: readJSON(KEY + '.mon.' + biz) };
    return UI.mons[biz];
  }
  async function loadMonitor(biz, force) {
    const P = monState(biz);
    if (P.loading || !isMastered(biz)) return;
    if (Cloud.dirty || Cloud.pushing || P.timer || P.writing) { setTimeout(() => loadMonitor(biz, force), 1200); return; } // our changes are written first; the server reads the link from saved data
    if (!force && P.tried && Date.now() - (P.data?.readAt || 0) < 120000) return;
    if (!CLOUD || !Cloud.session) { P.error = 'Sign in to read the monitoring sheet.'; return; }
    P.loading = true; P.tried = true; P.error = '';
    try {
      const d = await api('plan', { biz, which: 'monitor' });
      if (d.linked === false) throw new Error('No monitoring sheet link is saved on this business yet.');
      if (P.timer || P.writing) return; // a change was made meanwhile: it is written first, then read again
      P.data = d; P.parsed = null;
      try { localStorage.setItem(KEY + '.mon.' + biz, JSON.stringify(d)); } catch (e) { /* keep it in memory only */ }
      if (force) toast('Monitoring sheet read');
    } catch (e) { P.error = e.message; if (force) toast(e.message, true); }
    finally { P.loading = false; if (UI.tab === biz) render(); else renderSidebar(); }
  }

  const monTxt = (v) => String(v ?? '').trim();
  const monDate = (v) => {
    if (typeof v === 'number' && isFinite(v)) return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
    const s = monTxt(v); if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const t = Date.parse(s); return isNaN(t) ? s : isoOf(new Date(t));
  };
  const monTime = (v) => {
    if (typeof v === 'number' && isFinite(v)) { const m = Math.round((v % 1) * 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
    const s = monTxt(v), m = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?/i.exec(s); if (!m) return s;
    let h = +m[1]; if (m[3] && /pm/i.test(m[3]) && h < 12) h += 12; if (m[3] && /am/i.test(m[3]) && h === 12) h = 0;
    return String(h).padStart(2, '0') + ':' + m[2];
  };
  const monList = (v) => monTxt(v).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

  function parseMonitor(D, biz) {
    const warns = [], recs = {}, seen = new Set();
    const tab = (name) => (D.sheets || []).find((s) => s.title.trim().toLowerCase() === name.toLowerCase());
    const rows = (name, first) => {
      const s = tab(name);
      if (!s) { warns.push(`No "${name}" tab.`); return []; }
      const v = s.values || [], h = v.findIndex((r) => monTxt(r[0]).toLowerCase() === first.toLowerCase());
      if (h < 0) { warns.push(`${name}: header "${first}" not found in column A.`); return []; }
      const head = v[h].map(monTxt), out = [];
      for (let i = h + 1; i < v.length; i++) {
        const r = v[i] || []; if (!r.some((x) => monTxt(x))) continue;
        const o = { _row: i + 1 }; head.forEach((k, j) => { if (k) o[k] = r[j]; }); out.push(o);
      }
      return out;
    };
    const code = (map, v, def, where) => {
      const s = monTxt(v); if (!s) return def;
      const k = Object.keys(map).find((c) => c.toLowerCase() === s.toLowerCase() || map[c].toLowerCase() === s.toLowerCase());
      if (k == null) { warns.push(`${where}: "${s}" is not an allowed value (see Lists).`); return def; }
      return k;
    };
    const idOf = (r, col, prefix, name) => {
      let id = monTxt(r[col]);
      if (!id) { id = `${prefix}_${biz}_r${r._row}`; warns.push(`${name} row ${r._row}: no ID.`); }
      if (seen.has(id)) { warns.push(`${name} row ${r._row}: ID ${id} is used twice.`); id = `${id}_r${r._row}`; }
      seen.add(id); return id;
    };
    // people first: names are how meetings and owners refer to them
    recs.people = rows('People', 'Person ID').filter((r) => monTxt(r.Name)).map((r) => {
      const p = { id: idOf(r, 'Person ID', 'p', 'People'), biz, name: monTxt(r.Name), side: code(MON_MAP.side, r.Side, 'client', `People row ${r._row} Side`), role: monTxt(r.Role), org: monTxt(r.Organisation), squad: monTxt(r.Squad), contact: monTxt(r.Contact), notes: monTxt(r.Notes) };
      ACC.forEach(([k, l]) => { p['acc_' + k] = code(MON_MAP.acc, r[l], '', `People row ${r._row} ${l}`); });
      return p;
    });
    const byName = new Map(recs.people.map((p) => [p.name.toLowerCase(), p.id]));
    const known = (n) => n === 'Me' || byName.has(n.toLowerCase());
    recs.meetings = rows('Meetings', 'Meeting ID').filter((r) => monTxt(r.Title)).map((r) => {
      const att = [], guests = monList(r['Other attendees']);
      monList(r.Attendees).forEach((n) => { const id = byName.get(n.toLowerCase()); if (id) att.push(id); else { guests.push(n); warns.push(`Meetings row ${r._row}: attendee "${n}" is not in People.`); } });
      return { id: idOf(r, 'Meeting ID', 'mtg', 'Meetings'), biz, date: monDate(r.Date), time: monTime(r.Start), end: monTime(r.End), title: monTxt(r.Title), kind: monTxt(r.Type), place: monTxt(r.Place), attendees: att, guests: guests.join(', '), notes: monTxt(r['Minutes / notes']) };
    });
    const meetIds = new Set(recs.meetings.map((m) => m.id));
    const meetRef = (r, name) => { const id = monTxt(r['Meeting ID']); if (id && !meetIds.has(id)) warns.push(`${name} row ${r._row}: meeting ${id} not found.`); return meetIds.has(id) ? id : ''; };
    recs.actions = rows('Actions', 'Action ID').filter((r) => monTxt(r.Action)).map((r) => {
      const owner = monTxt(r.Owner) || 'Me'; if (!known(owner)) warns.push(`Actions row ${r._row}: owner "${owner}" is not in People.`);
      return { id: idOf(r, 'Action ID', 'act', 'Actions'), biz, milestoneId: '', title: monTxt(r.Action), owner, priority: code(MON_MAP.prio, r.Priority, 'P2', `Actions row ${r._row} Priority`), status: code(MON_MAP.act, r.Status, 'todo', `Actions row ${r._row} Status`), due: monDate(r.Due), estimate: 0, deps: monList(r['Depends on']), meetingId: meetRef(r, 'Actions'), notes: monTxt(r.Notes), created: monDate(r.Created), doneAt: monDate(r['Done on']), _row: r._row };
    });
    const actIds = new Set(recs.actions.map((a) => a.id));
    recs.actions.forEach((a) => { a.deps = a.deps.filter((d) => { if (actIds.has(d)) return true; warns.push(`Actions row ${a._row}: depends on ${d}, which is not in Actions.`); return false; }); if (a.status === 'done' && !a.doneAt) a.doneAt = a.created || ''; delete a._row; });
    recs.decisions = rows('Decisions', 'Decision ID').filter((r) => monTxt(r['Decision to make'])).map((r) => ({ id: idOf(r, 'Decision ID', 'dec', 'Decisions'), biz, date: monDate(r.Date), title: monTxt(r['Decision to make']), context: monTxt(r.Context), options: monTxt(r.Options), decision: monTxt(r['Decision taken']), rationale: monTxt(r.Rationale), status: code(MON_MAP.dec, r.Status, 'pending', `Decisions row ${r._row} Status`), impact: code(MON_MAP.impact, r.Impact, 'medium', `Decisions row ${r._row} Impact`), owner: monTxt(r.Owner) || 'Me', meetingId: meetRef(r, 'Decisions') }));
    recs.questions = rows('Questions', 'Question ID').filter((r) => monTxt(r.Question)).map((r) => ({ id: idOf(r, 'Question ID', 'q', 'Questions'), biz, title: monTxt(r.Question), askTo: monTxt(r['Who can answer']), status: code(MON_MAP.q, r.Status, 'open', `Questions row ${r._row} Status`), raised: monDate(r.Raised), answeredOn: monDate(r['Answered on']), meetingId: meetRef(r, 'Questions'), answer: monTxt(r.Answer) }));
    recs.notes = rows('Knowledge', 'Note ID').filter((r) => monTxt(r.Title)).map((r) => ({ id: idOf(r, 'Note ID', 'note', 'Knowledge'), biz, kind: code(MON_MAP.note, r.Section, 'context', `Knowledge row ${r._row} Section`), title: monTxt(r.Title), date: monDate(r.Date), body: monTxt(r.Details) }));
    recs.logs = rows('Log', 'Log ID').filter((r) => monTxt(r['What was done'])).map((r) => ({ id: idOf(r, 'Log ID', 'log', 'Log'), biz, date: monDate(r.Date) || todayISO(), minutes: +r.Minutes || 0, kind: 'note', text: monTxt(r['What was done']), wins: monTxt(r.Wins), blockers: monTxt(r.Blockers) }));
    return { recs, warns };
  }

  /** timer sessions and notes kept in the app only (from before the sheet was written): never in the sheet */
  const ownLog = (l) => !!l && (l.kind === 'session' || l.local === true);
  const monLabel = (map, v) => (v ? map[v] || v : '');
  const pName = (id) => S.people.find((p) => p.id === id)?.name || '';
  // [tab, collection, ID header, record → the row's cells by header]: the monitoring sheet's own layout
  const MON_TABS = [
    ['People', 'people', 'Person ID', (p) => Object.assign({ Name: p.name || '', Side: monLabel(MON_MAP.side, p.side), Role: p.role || '', Organisation: p.org || '', Squad: p.squad || '', Contact: p.contact || '', Notes: p.notes || '' },
      Object.fromEntries(ACC.map(([k, l]) => [l, monLabel(MON_MAP.acc, p['acc_' + k])])))],
    ['Meetings', 'meetings', 'Meeting ID', (m) => ({ Date: m.date || '', Start: m.time || '', End: m.end || '', Title: m.title || '', Type: m.kind || '', Place: m.place || '',
      Attendees: (m.attendees || []).map(pName).filter(Boolean).join(', '), 'Other attendees': m.guests || '', 'Minutes / notes': m.notes || '' })],
    ['Actions', 'actions', 'Action ID', (a) => ({ Action: a.title || '', Owner: a.owner || 'Me', Priority: monLabel(MON_MAP.prio, a.priority), Status: monLabel(MON_MAP.act, a.status), Due: a.due || '',
      'Meeting ID': a.meetingId || '', 'Depends on': (a.deps || []).join(', '), Notes: a.notes || '', Created: a.created || '', 'Done on': a.status === 'done' ? a.doneAt || '' : '' })],
    ['Decisions', 'decisions', 'Decision ID', (d) => ({ Date: d.date || '', 'Decision to make': d.title || '', Context: d.context || '', Options: d.options || '', 'Decision taken': d.decision || '',
      Rationale: d.rationale || '', Status: monLabel(MON_MAP.dec, d.status), Impact: monLabel(MON_MAP.impact, d.impact), Owner: d.owner || 'Me', 'Meeting ID': d.meetingId || '' })],
    ['Questions', 'questions', 'Question ID', (q) => ({ Question: q.title || '', 'Who can answer': q.askTo || '', Status: monLabel(MON_MAP.q, q.status), Raised: q.raised || '', 'Answered on': q.answeredOn || '',
      'Meeting ID': q.meetingId || '', Answer: q.answer || '' })],
    ['Knowledge', 'notes', 'Note ID', (n) => ({ Section: monLabel(MON_MAP.note, n.kind), Title: n.title || '', Date: n.date || '', Details: n.body || '' })],
    ['Log', 'logs', 'Log ID', (l) => ({ Date: l.date || '', Minutes: +l.minutes || '', 'What was done': l.text || '', Wins: l.wins || '', Blockers: l.blockers || '' }), (l) => !ownLog(l)],
  ];
  /** the business's records → the rows the monitoring sheet should hold, by tab and ID */
  function monRows(biz) {
    const out = {};
    MON_TABS.forEach(([tab, coll, idh, row, keep]) => {
      out[tab] = {};
      of(coll, biz).filter(keep || (() => true)).forEach((r) => { out[tab][r.id] = Object.assign({ [idh]: r.id }, row(r)); });
    });
    return out;
  }
  const snapMon = (biz) => JSON.stringify(Object.fromEntries(MON_COLLS.map((c) => [c, of(c, biz)])));
  /** puts newly read sheet records in place of the business's own (timer sessions stay), once per read */
  function applyMonitors() {
    S.businesses.forEach((b) => {
      if (!isMastered(b.id)) return;
      const P = monState(b.id); if (!P.data?.sheets || P.parsed) return;
      P.parsed = parseMonitor(P.data, b.id);
      MON_COLLS.forEach((c) => {
        const keep = c === 'logs' ? S.logs.filter((x) => x.biz === b.id && ownLog(x)) : [];
        S[c] = S[c].filter((x) => x.biz !== b.id).concat(P.parsed.recs[c], keep);
      });
      P.base = monRows(b.id); P.snap = snapMon(b.id);
    });
  }
  /** after any change: write the rows that differ from the monitoring sheet */
  async function writeMon(biz) {
    const P = monState(biz);
    if (!P.base || !P.data?.sheets) return;
    if (P.writing) { P.again = true; return; }
    const cur = monRows(biz), snap = snapMon(biz), ops = [];
    const has = new Set(P.data.sheets.map((x) => x.title.trim().toLowerCase()));
    MON_TABS.forEach(([tab, , idh]) => {
      if (!has.has(tab.toLowerCase())) return; // not in this sheet: never written
      const a = P.base[tab] || {}, c = cur[tab] || {};
      const upserts = Object.keys(c).filter((id) => JSON.stringify(c[id]) !== JSON.stringify(a[id])).map((id) => c[id]);
      const deletes = Object.keys(a).filter((id) => !c[id]);
      if (upserts.length || deletes.length) ops.push({ tab, id: idh, upserts, deletes });
    });
    if (!ops.length) { P.snap = snap; if (P.werror) { P.werror = ''; if (UI.tab === biz) renderContent(); } return; }
    P.writing = true; P.werror = '';
    if (UI.tab === biz) renderContent();
    try {
      await api('storewrite', { biz, which: 'monitor', ops });
      P.base = cur; P.snap = snap; P.wroteAt = Date.now();
    } catch (e) { P.werror = e.message; toast(`Not written to the monitoring sheet: ${e.message}`, true); }
    finally {
      P.writing = false;
      if (P.again) { P.again = false; writeMon(biz); }
      if (UI.tab === biz) renderContent();
    }
  }

  /** shown in the hero only when the sheet could not be read or has rows to fix */
  function monPill(b) {
    const P = monState(b.id), w = P.parsed?.warns || [];
    if (P.werror) return `<button class="pill bad pill-btn" data-act="mon-retry" title="${esc(P.werror)}">${ic('alert')} Not written to the sheet · retry</button>`;
    if (P.error) return `<span class="pill bad" title="${esc(P.error)}">${ic('alert')} Monitoring sheet not read · showing the last copy</span>`;
    if (P.writing || P.timer) return `<span class="pill info">${ic('refresh')} Writing to the sheet…</span>`;
    return w.length ? `<button class="pill warn pill-btn" data-act="mon-checks" title="Rows in the monitoring sheet to fix">${ic('alert')} ${w.length} sheet check${w.length === 1 ? '' : 's'}</button>` : '';
  }
  function monChecks(biz) {
    const w = monState(biz).parsed?.warns || [];
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><div class="modal">
      <div class="modal-head"><h3>Sheet checks <span class="muted small">· ${esc(BIZ(biz)?.name)}</span></h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body"><ul class="check-list">${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="modal-foot">${monState(biz).data?.url ? `<a class="btn primary" href="${esc(monState(biz).data.url)}" target="_blank" rel="noopener">${ic('edit')} Edit in Sheets</a>` : ''}<button type="button" class="btn" data-act="close-modal">Close</button></div>
    </div></div>`;
  }

  /* ---- business sheet ("store"): the master copy of a business's records, read live and written back row by row ---- */
  const SL = {
    ms: { planned: 'Planned', active: 'Active', 'at-risk': 'At risk', done: 'Done' },
    prio: { P1: 'P1', P2: 'P2', P3: 'P3' },
    act: { todo: 'To do', doing: 'In progress', blocked: 'Blocked', done: 'Done' },
    dec: { pending: 'Pending', decided: 'Decided', revisit: 'Revisit' },
    imp: { low: 'Low', medium: 'Medium', high: 'High' },
    log: { note: 'Note', session: 'Timer session' },
    dept: { external: 'External party', internal: 'Internal / partner', cross: 'Cross-business' },
    deps: { waiting: 'Waiting', progress: 'In progress', resolved: 'Resolved' },
    risk: { open: 'Open', mitigated: 'Mitigated', closed: 'Closed' },
    txn: { expense: 'Expense', investment: 'Investment / capex', income: 'Income' },
  };
  // [tab, collection, ID header, [[header, field, kind, default]]]: the same layout as the business sheet template
  const STORE_TABS = [
    ['Milestones', 'milestones', 'Milestone ID', [['Milestone', 'title'], ['Definition of done', 'desc'], ['Target date', 'due', 'date'], ['Status', 'status', 'ms', 'planned'], ['Owner', 'owner', '', 'Me'], ['Created', 'created', 'date']]],
    ['Actions', 'actions', 'Action ID', [['Action', 'title'], ['Milestone ID', 'milestoneId'], ['Owner', 'owner', '', 'Me'], ['Priority', 'priority', 'prio', 'P2'], ['Status', 'status', 'act', 'todo'], ['Due', 'due', 'date'], ['Estimate (min)', 'estimate', 'num'], ['Depends on', 'deps', 'list'], ['Notes', 'notes'], ['Created', 'created', 'date'], ['Done on', 'doneAt', 'date']]],
    ['Decisions', 'decisions', 'Decision ID', [['Date', 'date', 'date'], ['Decision to make', 'title'], ['Context', 'context'], ['Options', 'options'], ['Decision taken', 'decision'], ['Rationale', 'rationale'], ['Status', 'status', 'dec', 'pending'], ['Impact', 'impact', 'imp', 'medium'], ['Owner', 'owner', '', 'Me'], ['Created', 'created', 'date']]],
    ['Log', 'logs', 'Log ID', [['Date', 'date', 'date'], ['Minutes', 'minutes', 'num'], ['Type', 'kind', 'log', 'note'], ['What was done', 'text'], ['Wins', 'wins'], ['Blockers', 'blockers']]],
    ['Dependencies', 'deps', 'Dependency ID', [['Waiting on', 'title'], ['From whom', 'party'], ['Type', 'type', 'dept', 'external'], ['Status', 'status', 'deps', 'waiting'], ['Expected by', 'expected', 'date'], ['Linked business', 'linkedBiz', 'biz'], ['Notes', 'notes'], ['Created', 'created', 'date']]],
    ['Risks', 'risks', 'Risk ID', [['Risk', 'title'], ['Likelihood (1-5)', 'likelihood', 'n15', '3'], ['Impact (1-5)', 'impact', 'n15', '3'], ['Status', 'status', 'risk', 'open'], ['Owner', 'owner', '', 'Me'], ['Mitigation', 'mitigation'], ['Created', 'created', 'date']]],
    ['People', 'people', 'Person ID', [['Name', 'name'], ['Role', 'role'], ['Contact', 'contact'], ['Notes', 'notes'], ['Created', 'created', 'date']]],
    ['Transactions', 'txns', 'Transaction ID', [['Date', 'date', 'date'], ['Type', 'type', 'txn', 'expense'], ['Category', 'category'], ['Amount', 'amount', 'num'], ['Currency', 'currency', '', 'EGP'], ['Note', 'note']]],
    ['History', 'audit', 'History ID', [['When', 'ts', 'ts'], ['What happened', 'text']]],
  ];
  const STORE_KV = [['Name', 'name'], ['Short name', 'short'], ['Tagline', 'tagline'], ['Status', 'status'], ['Partner', 'partner'], ['My share %', 'share', 'num'], ['Budget', 'budget', 'num'], ['Start date', 'startDate', 'date']];
  const isStored = (biz) => { const b = BIZ(biz); return !!(b && b.kind !== 'job' && b.store); };
  function storeState(biz) {
    UI.stores = UI.stores || {};
    if (!UI.stores[biz]) UI.stores[biz] = { data: null };
    return UI.stores[biz];
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  const tsText = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${isoOf(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const tsFrom = (v) => { if (typeof v === 'number' && isFinite(v)) { const d = new Date(Math.round((v - 25569) * 864e5)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()).getTime(); } const t = Date.parse(String(v || '').replace(' ', 'T')); return isNaN(t) ? 0 : t; };
  /** a record → the cell values the sheet holds (labels for codes, ISO dates, numbers) */
  function cellOut(kind, v) {
    if (kind === 'date') return v || '';
    if (kind === 'num') return v === '' || v == null || isNaN(+v) ? '' : +v;
    if (kind === 'n15') return v === '' || v == null ? '' : +v;
    if (kind === 'list') return (v || []).join(', ');
    if (kind === 'ts') return tsText(v);
    if (kind === 'biz') return v ? BIZ(v)?.name || v : '';
    if (SL[kind]) return v ? SL[kind][v] || v : '';
    return v == null ? '' : String(v);
  }
  function storeRows(biz) {
    const out = {};
    STORE_TABS.forEach(([tab, coll, idh, cols]) => {
      out[tab] = {};
      of(coll, biz).forEach((r) => { const o = { [idh]: r.id }; cols.forEach(([h, k, kind]) => { o[h] = cellOut(kind, r[k]); }); out[tab][r.id] = o; });
    });
    const b = BIZ(biz); out.$kv = Object.fromEntries(STORE_KV.map(([l, k, kind]) => [l, cellOut(kind, b[k])]));
    return out;
  }
  /** the sheet's rows → records, plus checks for the rows it cannot use */
  function parseStore(D, biz) {
    const warns = [], recs = {}, seen = new Set();
    const tab = (name) => (D.sheets || []).find((s) => s.title.trim().toLowerCase() === name.toLowerCase());
    STORE_TABS.forEach(([name, coll, idh, cols]) => {
      recs[coll] = [];
      // a tab the sheet does not have is left out: the business keeps its own records of it, and nothing is written there
      const s = tab(name); if (!s) { recs[coll] = null; const n = of(coll, biz).length; if (n) warns.push(`No "${name}" tab: its ${n} record${n === 1 ? '' : 's'} stay in the app only.`); return; }
      const v = s.values || [], h = v.findIndex((r) => monTxt(r[0]) === idh);
      if (h < 0) { warns.push(`${name}: header "${idh}" not found in column A.`); return; }
      const head = v[h].map(monTxt);
      for (let i = h + 1; i < v.length; i++) {
        const row = v[i] || []; if (!row.some((x) => monTxt(x))) continue;
        const get = (hn) => { const j = head.indexOf(hn); return j < 0 ? '' : row[j]; };
        let id = monTxt(row[0]);
        if (!id) { id = `${coll.slice(0, 3)}_${biz}_r${i + 1}`; warns.push(`${name} row ${i + 1}: no ID (the app uses ${id} until you add one).`); }
        if (seen.has(id)) { warns.push(`${name} row ${i + 1}: ID ${id} is used twice.`); continue; }
        seen.add(id);
        const r = { id, biz };
        cols.forEach(([hn, k, kind, def]) => {
          const x = get(hn);
          if (kind === 'date') r[k] = monDate(x);
          else if (kind === 'num') r[k] = monTxt(x) === '' ? (k === 'estimate' || k === 'minutes' ? 0 : '') : +x || 0;
          else if (kind === 'n15') r[k] = monTxt(x) === '' ? def : String(Math.max(1, Math.min(5, Math.round(+x) || 3)));
          else if (kind === 'list') r[k] = monList(x);
          else if (kind === 'ts') r[k] = tsFrom(x);
          else if (kind === 'biz') { const t = monTxt(x); r[k] = t ? (S.businesses.find((b) => b.name === t || b.id === t)?.id || '') : ''; if (t && !r[k]) warns.push(`${name} row ${i + 1}: business "${t}" not found.`); }
          else if (SL[kind]) {
            const t = monTxt(x), c = t ? Object.keys(SL[kind]).find((c) => c.toLowerCase() === t.toLowerCase() || SL[kind][c].toLowerCase() === t.toLowerCase()) : null;
            if (t && c == null) warns.push(`${name} row ${i + 1}: "${t}" is not an allowed ${hn.toLowerCase()} (see Lists).`);
            r[k] = c ?? def;
          } else r[k] = monTxt(x) || def || '';
        });
        if (coll === 'audit' && !r.ts) r.ts = 0;
        recs[coll].push(r);
      }
    });
    const ms = new Set((recs.milestones || []).map((m) => m.id)), as = new Set((recs.actions || []).map((a) => a.id));
    (recs.actions || []).forEach((a) => {
      if (a.milestoneId && !ms.has(a.milestoneId)) { warns.push(`Actions: ${a.id} points to milestone ${a.milestoneId}, which is not in Milestones.`); a.milestoneId = ''; }
      a.deps = a.deps.filter((d) => as.has(d) || (warns.push(`Actions: ${a.id} depends on ${d}, which is not in Actions.`), false));
      if (a.status === 'done' && !a.doneAt) a.doneAt = a.created || todayISO();
    });
    const kv = {}, bt = tab('Business');
    if (bt) (bt.values || []).forEach((r) => { const l = monTxt(r[0]); const f = STORE_KV.find(([x]) => x === l); if (f) kv[f[1]] = f[2] === 'date' ? monDate(r[1]) : f[2] === 'num' ? (monTxt(r[1]) === '' ? '' : +r[1]) : monTxt(r[1]); });
    return { recs, kv, warns };
  }
  async function loadStore(biz, force) {
    const P = storeState(biz);
    if (P.loading || !isStored(biz)) return;
    if (!force && P.tried && Date.now() - (P.data?.readAt || 0) < 120000) return;
    if (!CLOUD || !Cloud.session) return;
    if (P.writing || P.timer || Cloud.dirty || Cloud.pushing) { setTimeout(() => loadStore(biz, force), 1500); return; } // write our changes first
    P.loading = true; P.tried = true; P.error = '';
    try {
      const d = await api('plan', { biz, which: 'store' });
      if (d.linked === false) throw new Error('No business sheet link is saved on this business yet.');
      if (P.timer || P.writing) return; // a change was made meanwhile: it is written first, then read again
      const b = BIZ(biz), parsed = parseStore(d, biz);
      P.data = d; P.parsed = parsed; P.link = b.store;
      // A newly linked sheet that is still empty (headers only) takes the records the business already has,
      // instead of wiping them: they are all written into it. Only the first read of a link can do this,
      // so rows you later delete in the sheet stay deleted.
      const blank = STORE_TABS.every(([, c]) => !parsed.recs[c]?.length) && !Object.values(parsed.kv).some((v) => v !== '' && v != null);
      const mine = STORE_TABS.reduce((s, [, c]) => s + of(c, biz).length, 0);
      if (blank && mine && b.storeSeen !== b.store) {
        b.storeSeen = b.store;
        P.base = { $kv: Object.fromEntries(STORE_KV.map(([l]) => [l, ''])) };
        STORE_TABS.forEach(([tab]) => { P.base[tab] = {}; });
        save(); // writeStore sends every record and the Business values, as changes from an empty sheet
        toast(`${d.name} is empty: writing this business's ${mine} records into it`);
      } else {
        b.storeSeen = b.store; // saved by applyStore
        applyStore(biz);
        if (force) toast(`${d.name} read`);
      }
    } catch (e) { P.error = e.message; if (force) toast(e.message, true); }
    finally { P.loading = false; if (UI.tab === biz) render(); else renderSidebar(); }
  }
  /** puts the sheet's records in place of the business's own (and remembers them as the sheet's state) */
  function applyStore(biz) {
    const P = storeState(biz), { recs, kv } = P.parsed;
    STORE_TABS.forEach(([, coll]) => { if (recs[coll]) S[coll] = S[coll].filter((x) => x.biz !== biz).concat(recs[coll]); });
    const b = BIZ(biz); Object.entries(kv).forEach(([k, v]) => { if (k !== 'name' || v) b[k] = v; });
    P.base = storeRows(biz); P.snap = snapStore(biz);
    saveLocal(); if (CLOUD) queuePush();
  }
  /** what the sheet holds for a business, as records (taken after each read and each write) */
  function snapStore(biz) {
    const b = BIZ(biz);
    return JSON.stringify({ colls: Object.fromEntries(STORE_TABS.map(([, c]) => [c, of(c, biz)])), kv: Object.fromEntries(STORE_KV.map(([, k]) => [k, b[k]])) });
  }
  /** after the Drive copy is adopted: put each linked business back as its sheet has it */
  function restoreStores() {
    let n = 0;
    S.businesses.forEach((b) => {
      const P = UI.stores?.[b.id];
      if (!P?.snap || !isStored(b.id) || P.timer || P.writing) return;
      const { colls, kv } = JSON.parse(P.snap);
      STORE_TABS.forEach(([, c]) => { S[c] = S[c].filter((x) => x.biz !== b.id).concat(colls[c] || []); });
      Object.assign(b, kv); n++;
    });
    S.businesses.forEach((b) => {
      const P = UI.mons?.[b.id];
      if (!P?.snap || !isMastered(b.id) || P.timer || P.writing) return;
      const colls = JSON.parse(P.snap);
      MON_COLLS.forEach((c) => { S[c] = S[c].filter((x) => x.biz !== b.id).concat(colls[c] || []); });
      n++;
    });
    return n;
  }
  /** after any change: write the rows that differ from the sheet */
  function queueStore() {
    S.businesses.forEach((b) => {
      if (!isStored(b.id)) return;
      const P = storeState(b.id); if (!P.base) return;
      clearTimeout(P.timer); P.timer = setTimeout(() => { P.timer = 0; writeStore(b.id); }, 900);
    });
    S.businesses.forEach((b) => {
      if (!isMastered(b.id)) return;
      const P = monState(b.id); if (!P.base) return;
      clearTimeout(P.timer); P.timer = setTimeout(() => { P.timer = 0; writeMon(b.id); }, 900);
    });
  }
  async function writeStore(biz) {
    const P = storeState(biz);
    if (P.writing) { P.again = true; return; }
    const cur = storeRows(biz), snap = snapStore(biz), base = P.base, ops = [];
    const has = new Set((P.data?.sheets || []).map((x) => x.title.trim().toLowerCase()));
    STORE_TABS.forEach(([tab, , idh]) => {
      if (P.data && !has.has(tab.toLowerCase())) return; // not in this sheet: never written
      const a = base[tab] || {}, c = cur[tab] || {};
      const upserts = Object.keys(c).filter((id) => JSON.stringify(c[id]) !== JSON.stringify(a[id])).map((id) => c[id]);
      const deletes = Object.keys(a).filter((id) => !c[id]);
      if (upserts.length || deletes.length) ops.push({ tab, id: idh, upserts, deletes });
    });
    const kv = Object.entries(cur.$kv).filter(([l, v]) => JSON.stringify(v) !== JSON.stringify(base.$kv?.[l]));
    if (!ops.length && !kv.length) { P.snap = snap; if (P.werror) { P.werror = ''; if (UI.tab === biz) renderContent(); } return; }
    P.writing = true; P.werror = '';
    if (UI.tab === biz) renderContent();
    try {
      await api('storewrite', { biz, ops, kv });
      P.base = cur; P.snap = snap; P.wroteAt = Date.now();
    } catch (e) { P.werror = e.message; toast(`Not written to the business sheet: ${e.message}`, true); }
    finally {
      P.writing = false;
      if (P.again) { P.again = false; writeStore(biz); }
      if (UI.tab === biz) renderContent();
    }
  }
  /** shown in the hero: where the data lives, and whether the sheet is up to date */
  function storePill(b) {
    const P = storeState(b.id), w = P.parsed?.warns || [];
    if (P.werror) return `<button class="pill bad pill-btn" data-act="store-retry" title="${esc(P.werror)}">${ic('alert')} Not written to the sheet · retry</button>`;
    if (P.error && !P.data) return `<span class="pill bad" title="${esc(P.error)}">${ic('alert')} Business sheet not read · showing the last copy</span>`;
    const st = P.writing || P.timer ? `<span class="pill info">${ic('refresh')} Writing to the sheet…</span>` : ''; // in sync: nothing to say
    return st + (w.length ? `<button class="pill warn pill-btn" data-act="store-checks" title="Rows in the business sheet to fix">${ic('alert')} ${w.length} sheet check${w.length === 1 ? '' : 's'}</button>` : '');
  }
  function storeChecks(biz) {
    const P = storeState(biz), w = P.parsed?.warns || [];
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><div class="modal">
      <div class="modal-head"><h3>Sheet checks <span class="muted small">· ${esc(BIZ(biz)?.name)}</span></h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body"><ul class="check-list">${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="modal-foot">${P.data?.url ? `<a class="btn primary" href="${esc(P.data.url)}" target="_blank" rel="noopener">${ic('edit')} Open the sheet</a>` : ''}<button type="button" class="btn" data-act="close-modal">Close</button></div>
    </div></div>`;
  }

  /* ================= collections folder ("collections"): seasons of photos + a sheet of models, read live =================
     The linked Drive folder holds one folder per season (Summer 2027, Autumn 2027…). In a season, each folder is a
     group of photos (Boys, Girls, Unisex…) and each Google Sheet lists the models: one row per model, its name in the
     "Model" column written like the photo's file name ("Boy 1 (white shirt…)" ↔ "Boy 1.jpeg"), age-range columns
     ticked for the sizes it comes in, and any other columns (gender, fabric…) shown as they are. Found by name. */
  const hasColl = (biz) => { const b = BIZ(biz); return !!(b && b.kind !== 'job' && String(b.collections || '').trim()); };
  function collState(biz) {
    UI.coll = UI.coll || {};
    if (!UI.coll[biz]) UI.coll[biz] = { data: readJSON(KEY + '.coll.' + biz), link: BIZ(biz)?.collections };
    return UI.coll[biz];
  }
  async function loadColl(biz, force) {
    const P = collState(biz);
    if (P.loading || !hasColl(biz)) return;
    if (!force && Date.now() - (P.at || 0) < 120000) return;
    if (Cloud.dirty || Cloud.pushing) { setTimeout(() => loadColl(biz, force), 1200); return; } // the server reads the link from saved data
    if (!CLOUD || !Cloud.session) { P.error = 'Sign in to read the collections folder.'; return; }
    P.loading = true; P.at = Date.now(); P.error = '';
    try {
      const d = await api('collections', { biz });
      if (d.linked === false) throw new Error('The connector sent no collections. With the folder linked on this business, the connector is older than the app: paste the latest Code.gs and appsscript.json into Apps Script, run setup once, and deploy a new version.');
      P.data = d; P.model = {}; P.link = BIZ(biz)?.collections;
      try { localStorage.setItem(KEY + '.coll.' + biz, JSON.stringify(d)); } catch (e) { /* memory only */ }
      if (force) toast(`${d.name}: ${plural(collSeasons(d).length, 'season')} read`);
    } catch (e) { if (!e.stale) { P.error = e.message; if (force) toast(e.message, true); } }
    finally { P.loading = false; if (UI.tab === biz) render(); else renderSidebar(); }
  }

  // groups of a season, by their folder name (or the sheet's gender column when a model has no photo yet)
  const COLL_GROUPS = [['boys', /boy|ولد|أولاد|اولاد|صبي/i, 'Boys', '#5b8fd6'], ['girls', /girl|بنت|بنات|فتا/i, 'Girls', '#e0789b'],
    ['unisex', /uni|موحد|مشترك|both|kids/i, 'Unisex', '#5fa883'], ['other', /.^/, 'Other', '#9a8f84']];
  const collG = (name) => COLL_GROUPS.find(([, re]) => re.test(String(name || ''))) || COLL_GROUPS[3];
  const COLL_SEASONS = [['spring', /spring|ربيع/i, 1, 'bloom', '#58a466'], ['summer', /summer|صيف/i, 2, 'sun', '#e3a33b'],
    ['autumn', /autumn|fall|خريف/i, 3, 'leaf', '#c4622d'], ['winter', /winter|شتاء|شتوي/i, 4, 'snow', '#4c7cc0']];
  const collSeasonOf = (s) => {
    const k = COLL_SEASONS.find(([, re]) => re.test(s.name)), year = +((/(20\d\d)/.exec(s.name) || [])[1] || 0);
    return { kind: k ? k[0] : 'other', ord: k ? k[2] : 0, icon: k ? k[3] : 'folder', color: k ? k[4] : 'var(--biz)', year };
  };
  /** the season folders that hold something (photos or a sheet), oldest first: a new season lands at the end */
  const collSeasons = (D) => (D?.seasons || [])
    .filter((s) => (s.groups || []).some((g) => g.items.length) || (s.sheets || []).length || (s.loose || []).length)
    .map((s) => Object.assign({}, s, { info: collSeasonOf(s) }))
    .sort((a, b) => (a.info.year || 9999) - (b.info.year || 9999) || a.info.ord - b.info.ord || a.created - b.created);
  const collKey = (s) => String(s || '').toLowerCase().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\s_\-–.]+/g, '');
  const COLL_SIZE = /^\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(m|mo|months?|شهور|شهر|y|yrs?|years?|سنة|سنوات|سنين)?\s*$/i;
  const COLL_MODEL = /^(الموديل|موديل|model|style|item|code|الكود|كود|اسم الموديل)/i;
  const collYes = (v) => { const t = String(v ?? '').trim(); return !!t && !/^(✗|✘|×|x|no|لا|-|–|0|false)$/i.test(t); };
  const sizeTxt = (z) => `${z.lo}–${z.hi}${z.u}`;

  /** one season: its looks (photo + sheet row, joined on the model name), its sizes, and anything that did not match */
  function collParse(s) {
    const looks = [], sizes = new Map(), warns = [];
    for (const sh of s.sheets || []) {
      if (sh.error) warns.push(`${sh.name}: ${sh.error}`);
      for (const t of sh.tabs || []) {
        const v = t.values || [], h = v.findIndex((r) => r.some((c) => COLL_MODEL.test(String(c).trim())));
        if (h < 0) continue;
        const head = v[h].map((x) => String(x).trim()), mc = head.findIndex((c) => COLL_MODEL.test(c));
        const gc = head.findIndex((c) => /^(الجنس|جنس|النوع|gender|sex|group)$/i.test(c));
        const fc = head.findIndex((c) => /(خام|قماش|fabric|material)/i.test(c));
        let prevHi = 0, unit = 'm';
        const sc = [];
        head.forEach((c, j) => {
          const m = COLL_SIZE.exec(c); if (!m) return;
          const lo = +m[1], hi = +m[2];
          // months until a range starts below the one before it (…18-24, then 2-3): from there on, years
          unit = m[3] ? (/^(y|سن)/i.test(m[3]) ? 'y' : 'm') : lo < prevHi ? 'y' : unit;
          prevHi = hi;
          const z = { lo, hi, u: unit, key: `${lo}-${hi}${unit}`, at: (unit === 'y' ? 12 : 1) * lo };
          if (!sizes.has(z.key)) sizes.set(z.key, z);
          sc.push({ j, key: z.key });
        });
        const extra = head.map((c, j) => [c, j]).filter(([c, j]) => c && j !== mc && j !== gc && j !== fc && !sc.some((x) => x.j === j));
        for (let i = h + 1; i < v.length; i++) {
          const r = v[i] || [], name = String(r[mc] ?? '').trim();
          if (!name) continue;
          const m = /^(.*?)\s*[(（]\s*(.*?)\s*[)）]\s*$/.exec(name), code = (m && m[1].trim()) || name;
          looks.push({ key: collKey(code), code, desc: m ? m[2] : '', gender: gc >= 0 ? String(r[gc] ?? '').trim() : '',
            material: fc >= 0 ? String(r[fc] ?? '').trim() : '', fabricLabel: fc >= 0 ? head[fc] : '',
            extras: extra.map(([c, j]) => [c, String(r[j] ?? '').trim()]).filter(([, x]) => x),
            sizes: sc.filter((x) => collYes(r[x.j])).map((x) => x.key), sheet: { url: sh.url, name: sh.name, tab: t.title, gid: t.gid, row: i + 1 } });
        }
      }
    }
    const groups = (s.groups || []).map((g) => ({ name: g.name, url: g.url, items: g.items, G: collG(g.name) }));
    if ((s.loose || []).length) groups.push({ name: 'Other', url: s.url, items: s.loose, G: COLL_GROUPS[3] });
    const photosOnly = [];
    for (const g of groups) for (const it of g.items) {
      let L = looks.find((x) => x.key === collKey(it.name) && !x.img);
      if (!L) { L = { key: collKey(it.name), code: it.name.replace(/\.[^.]+$/, '').replace(/\s+/g, ' ').trim(), desc: '', material: '', extras: [], sizes: [], noRow: true }; looks.push(L); photosOnly.push(`${g.name}/${it.name}`); }
      L.img = it; L.G = g.G; L.groupName = g.name; L.folder = g.url;
    }
    const noPhoto = [];
    for (const L of looks) if (!L.img) { const G = collG(L.gender); L.G = G[0] !== 'other' ? G : collG(L.code); L.groupName = L.G[2]; noPhoto.push(L.code); }
    const order = (L) => COLL_GROUPS.indexOf(L.G);
    looks.sort((a, b) => order(a) - order(b) || a.code.localeCompare(b.code, undefined, { numeric: true }));
    looks.forEach((L, i) => { L.i = i; });
    if (photosOnly.length) warns.push(`Photos with no row in the sheet: ${photosOnly.join(', ')}. Name the model in the sheet like the photo (e.g. "Boy 5 (…)" for "Boy 5.jpeg").`);
    if (noPhoto.length) warns.push(`Models with no photo yet: ${noPhoto.join(', ')}.`);
    if (!(s.sheets || []).length) warns.push('This season has no sheet yet: add one with a "Model" column, size columns (0-3, 3-6…) and a fabric column.');
    return { looks, sizes: [...sizes.values()].sort((a, b) => a.at - b.at || a.hi - b.hi), warns };
  }
  function collModel(biz, s) {
    const P = collState(biz); P.model = P.model || {};
    return P.model[s.id] || (P.model[s.id] = collParse(s));
  }
  /** the fabrics named across a season, split at "/", "+", "،" and "or", with the looks that use each */
  function collFabrics(looks) {
    const m = new Map();
    for (const L of looks) {
      const parts = String(L.material || '').replace(/\([^)]*\)/g, ' ').split(/\s*(?:\/|\+|،|,|\bor\b|\sأو\s)\s*/i)
        .map((x) => x.replace(/\d+\s*%/g, '').replace(/\s+/g, ' ').trim()).filter((x) => x.length > 1);
      for (const p of new Set(parts)) { if (!m.has(p)) m.set(p, []); m.get(p).push(L); }
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }
  /** "6m – 3y": from the first size a look comes in to the last */
  const collSpan = (L, sizes) => {
    const on = sizes.filter((z) => L.sizes.includes(z.key));
    if (!on.length) return '';
    if (on.length === 1) return sizeTxt(on[0]);
    const a = on[0], b = on[on.length - 1];
    return `${a.lo}${a.u === b.u && on.length > 1 ? '' : a.u} – ${b.hi}${b.u}`;
  };

  /* photos: fetched through the connector (it checks they are in the folder), resized by Drive, kept on this device */
  const COLL_IMG = new Map(), COLL_PENDING = new Map(), COLL_CACHE = 'bpu-coll-v1';
  let collRunning = 0; const collWaiting = [];
  const collSlot = () => new Promise((r) => { if (collRunning < 4) { collRunning++; r(); } else collWaiting.push(r); });
  const collFree = () => { const n = collWaiting.shift(); if (n) n(); else collRunning--; };
  const collImgKey = (id, v, sz) => `${id}:${v}:${sz}`;
  function collImg(biz, id, v, sz) {
    const k = collImgKey(id, v, sz);
    if (COLL_IMG.has(k)) return Promise.resolve(COLL_IMG.get(k));
    if (COLL_PENDING.has(k)) return COLL_PENDING.get(k);
    const req = new Request(`${location.origin}/__coll/${encodeURIComponent(id)}/${v}/${sz}`);
    const p = (async () => {
      let cache = null;
      try { cache = window.caches ? await caches.open(COLL_CACHE) : null; const hit = cache && await cache.match(req); if (hit) { const u = await hit.text(); COLL_IMG.set(k, u); return u; } } catch (e) { cache = null; }
      await collSlot();
      try {
        const d = await api('collimg', { biz, id, size: sz });
        const u = `data:${d.mime || 'image/jpeg'};base64,${d.data}`;
        COLL_IMG.set(k, u);
        try { if (cache) await cache.put(req, new Response(u)); } catch (e) { /* storage full: memory only */ }
        return u;
      } finally { collFree(); }
    })();
    COLL_PENDING.set(k, p);
    p.finally(() => COLL_PENDING.delete(k)).catch(() => {});
    return p;
  }
  function collForget() { COLL_IMG.clear(); try { window.caches?.delete(COLL_CACHE); } catch (e) { /* nothing kept */ } }
  /** the <img> of a look; src filled at once when the photo is already here, otherwise by collHydrate */
  function collPic(L, sz, cls = '') {
    if (!L.img) return `<div class="look-img none ${cls}"><span>${ic('image')}No photo yet</span></div>`;
    const u = COLL_IMG.get(collImgKey(L.img.id, L.img.v, sz));
    return `<div class="look-img ${u ? 'ready' : ''} ${cls}"><img alt="${esc(L.code)}" data-coll-img="${esc(L.img.id)}" data-v="${L.img.v}" data-sz="${sz}" ${u ? `src="${u}"` : ''}></div>`;
  }
  function collHydrate(root) {
    const biz = UI.tab;
    $$('img[data-coll-img]:not([src])', root).forEach((img) => {
      const box = img.parentElement;
      collImg(biz, img.dataset.collImg, img.dataset.v, img.dataset.sz)
        .then((u) => { img.src = u; box.classList.add('ready'); })
        .catch((e) => { if (!e.stale) { box.classList.add('failed'); box.title = e.message; } });
    });
  }

  function collView(b) {
    const P = collState(b.id), D = P.data;
    const bar = (extra = '') => `<div class="coll-top">${extra}<span class="spacer"></span>
      ${D?.url ? `<a class="btn sm ghost" href="${esc(D.url)}" target="_blank" rel="noopener">${ic('folder')} ${esc(D.name)}</a>` : ''}
      <button class="btn sm" data-act="coll-refresh" ${P.loading ? 'disabled' : ''}>${ic('refresh')} ${P.loading ? 'Reading…' : 'Refresh'}</button></div>`;
    if (!D) return bar() + `<div class="card connect"><div class="hero-icon">${ic(P.error ? 'alert' : 'image')}</div>
      <h3>${P.error ? 'Collections could not be read' : 'Reading the collections folder…'}</h3>
      <p class="muted">${P.error ? esc(P.error) : 'Seasons, photos and the sheet of models, straight from Drive.'}</p></div>`;
    const seasons = collSeasons(D);
    if (!seasons.length) return bar() + `<div class="card connect"><div class="hero-icon">${ic('folder')}</div><h3>No season yet</h3>
      <p class="muted">In ${esc(D.name)}, add a folder per season (e.g. Summer 2027) with a folder of photos per group (Boys, Girls, Unisex) and a sheet of the models.</p></div>`;
    const pick = (UI.collSeason || {})[b.id], s = seasons.find((x) => x.id === pick) || seasons[seasons.length - 1];
    const M = collModel(b.id, s), all = M.looks, sizes = M.sizes;
    const groups = COLL_GROUPS.map((G) => ({ G, n: all.filter((L) => L.G === G).length })).filter((x) => x.n);
    const g = groups.some((x) => x.G[0] === UI.collG) ? UI.collG : '';
    const sz = sizes.some((z) => z.key === UI.collSz) ? UI.collSz : '';
    const shown = all.filter((L) => (!g || L.G[0] === g) && (!sz || L.sizes.includes(sz)));
    UI.collShown = shown.map((L) => L.i);
    const sheet = (s.sheets || [])[0];
    const fabrics = collFabrics(all);
    const strip = seasons.map((x) => {
      const n = collModel(b.id, x).looks.length;
      return `<button class="season ${x.id === s.id ? 'on' : ''}" style="--sea:${x.info.color}" data-act="coll-season" data-id="${esc(x.id)}">
        <span class="season-ic">${ic(x.info.icon)}</span><span><b>${esc(x.name)}</b><small>${plural(n, 'look')}</small></span></button>`;
    }).join('');
    // the hero's fan of photos: taken in turn from each group, so every group shows
    const byG = groups.map((x) => all.filter((L) => L.G === x.G && L.img)), mosaic = [];
    for (let r = 0; mosaic.length < 5 && byG.some((q) => q.length > r); r++) byG.forEach((q) => { if (q[r] && mosaic.length < 5) mosaic.push(q[r]); });
    return `<div class="coll" style="--sea:${s.info.color}">
      ${bar(`<div class="seasons" role="tablist" aria-label="Seasons">${strip}</div>`)}
      <section class="card coll-hero">
        <div class="coll-hero-txt">
          <div class="coll-kicker">${ic(s.info.icon)} Collection${s.info.year ? ` · ${s.info.year}` : ''}</div>
          <h2>${esc(s.name)}</h2>
          <p>${plural(all.length, 'look')} · ${groups.map((x) => `${x.n} ${esc(x.G[2].toLowerCase())}`).join(' · ')}${sizes.length ? ` · sizes ${sizes[0].lo}${sizes[0].u} to ${sizes[sizes.length - 1].hi}${sizes[sizes.length - 1].u}` : ''}${fabrics.length ? ` · ${plural(fabrics.length, 'fabric')}` : ''}</p>
          <div class="coll-mix" aria-hidden="true">${groups.map((x) => `<i style="flex:${x.n};background:${x.G[3]}"></i>`).join('')}</div>
          <div class="coll-legend">${groups.map((x) => `<span><i style="background:${x.G[3]}"></i>${esc(x.G[2])} <b>${x.n}</b></span>`).join('')}</div>
          <div class="coll-links">
            <a class="btn sm" href="${esc(s.url)}" target="_blank" rel="noopener">${ic('folder')} Season folder</a>
            ${sheet ? `<a class="btn sm" href="${esc(sheet.url)}" target="_blank" rel="noopener">${ic('file')} ${esc(sheet.name)}</a>` : ''}
          </div>
        </div>
        <div class="coll-fan" aria-hidden="true">${mosaic.map((L, i) => `<div class="fan" style="--k:${i - (mosaic.length - 1) / 2}">${collPic(L, 400)}</div>`).join('')}</div>
      </section>
      <div class="coll-filters">
        <div class="seg">${[['', 'All', all.length], ...groups.map((x) => [x.G[0], x.G[2], x.n])].map(([k, l, n]) =>
          `<button class="${g === k ? 'on' : ''}" data-act="coll-group" data-id="${k}">${k ? `<i class="dot" style="background:${COLL_GROUPS.find((G) => G[0] === k)[3]}"></i>` : ''}${l} <span class="muted">${n}</span></button>`).join('')}</div>
        ${sizes.length ? `<div class="size-pick" role="group" aria-label="Filter by size"><span class="small muted">Size</span>${sizes.map((z) => {
          const n = all.filter((L) => (!g || L.G[0] === g) && L.sizes.includes(z.key)).length;
          return `<button class="szc ${sz === z.key ? 'on' : ''}" data-act="coll-size" data-id="${z.key}" title="${n} look${n === 1 ? '' : 's'} in ${sizeTxt(z)}">${sizeTxt(z)}<small>${n}</small></button>`; }).join('')}</div>` : ''}
      </div>
      ${shown.length ? `<div class="look-grid">${shown.map((L) => `
        <button class="look" style="--g:${L.G[3]}" data-act="coll-open" data-id="${L.i}">
          ${collPic(L, 640)}
          <span class="look-tag">${esc(L.groupName)}</span>
          ${L.noRow ? '<span class="look-flag" title="This photo has no row in the sheet">not in sheet</span>' : ''}
          <span class="look-body">
            <span class="look-code">${esc(L.code)}</span>
            ${L.desc ? `<span class="look-desc" dir="auto">${esc(L.desc)}</span>` : ''}
            ${sizes.length ? `<span class="ladder" title="${esc(sizes.filter((z) => L.sizes.includes(z.key)).map(sizeTxt).join(', ') || 'no sizes ticked')}">${sizes.map((z) => `<i class="${L.sizes.includes(z.key) ? 'on' : ''} ${z.key === sz ? 'hit' : ''}"></i>`).join('')}<em>${esc(collSpan(L, sizes))}</em></span>` : ''}
            ${L.material ? `<span class="look-fab" dir="auto">${esc(L.material)}</span>` : ''}
          </span>
        </button>`).join('')}</div>` : `<div class="card empty muted">No look in ${esc(sizes.find((z) => z.key === sz) ? sizeTxt(sizes.find((z) => z.key === sz)) : 'this filter')}${g ? ` for ${esc(groups.find((x) => x.G[0] === g).G[2].toLowerCase())}` : ''}.</div>`}
      <div class="grid two-col mt">
        ${sizes.length ? `<div class="card">
          <div class="card-head"><h3>Size map</h3><span class="sub">which look comes in which size · the bottom row counts looks per size</span></div>
          <div class="table-wrap"><table class="sizemap"><thead><tr><th>Look</th>${sizes.map((z) => `<th class="${z.key === sz ? 'hit' : ''}">${sizeTxt(z)}</th>`).join('')}</tr></thead>
          <tbody>${shown.map((L) => `<tr><td><button class="link-btn" data-act="coll-open" data-id="${L.i}"><i class="dot" style="background:${L.G[3]}"></i>${esc(L.code)}</button></td>${sizes.map((z) => `<td class="${z.key === sz ? 'hit' : ''}">${L.sizes.includes(z.key) ? '<b class="sm-on"></b>' : '<b class="sm-off"></b>'}</td>`).join('')}</tr>`).join('')}</tbody>
          <tfoot><tr><td>Looks</td>${sizes.map((z) => `<td class="num">${shown.filter((L) => L.sizes.includes(z.key)).length}</td>`).join('')}</tr></tfoot></table></div>
        </div>` : ''}
        ${fabrics.length ? `<div class="card">
          <div class="card-head"><h3>Fabrics</h3><span class="sub">as the sheet names them · how many looks use each</span></div>
          <div class="fabrics">${fabrics.slice(0, 8).map(([f, ls]) => `<div class="fab-row"><span class="fab-name" dir="auto">${esc(f)}</span>
            <span class="fab-bar"><i style="width:${Math.round(100 * ls.length / fabrics[0][1].length)}%"></i></span><span class="num small">${ls.length}</span>
            <span class="fab-who">${ls.map((L) => `<i class="dot" style="background:${L.G[3]}" title="${esc(L.code)}"></i>`).join('')}</span></div>`).join('')}</div>
          ${fabrics.length > 8 ? `<div class="fab-more"><span class="small muted">Also named</span>${fabrics.slice(8).map(([f, ls]) => `<span class="fab-chip" dir="auto" title="${esc(ls.map((L) => L.code).join(', '))}">${esc(f)}${ls.length > 1 ? ` <b>${ls.length}</b>` : ''}</span>`).join('')}</div>` : ''}
        </div>` : ''}
      </div>
      ${M.warns.length ? `<div class="card mt coll-checks"><div class="card-head"><h3>${ic('info')} Checks</h3><span class="sub">so the sheet and the photos match</span></div><ul class="check-list">${M.warns.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      <p class="small muted mt">Read ${D.readAt ? new Date(D.readAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''} from Drive, read only. A new season folder appears here by itself.</p>
    </div>`;
  }

  /* the viewer: one look full size, ← → between the looks the filters show */
  function collCurrent(biz) {
    const D = collState(biz).data, seasons = collSeasons(D), pick = (UI.collSeason || {})[biz];
    const s = seasons.find((x) => x.id === pick) || seasons[seasons.length - 1];
    return s ? { s, M: collModel(biz, s) } : null;
  }
  function collOpen(biz, i) {
    const C = collCurrent(biz); if (!C) return;
    const L = C.M.looks[+i]; if (!L) return;
    UI.collLb = +i;
    const sizes = C.M.sizes, list = UI.collShown || [], at = list.indexOf(+i);
    const rowUrl = L.sheet ? `${L.sheet.url}#gid=${L.sheet.gid}&range=A${L.sheet.row}` : '';
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><div class="lb" style="--g:${L.G[3]};--sea:${C.s.info.color}" role="dialog" aria-label="${esc(L.code)}">
      <div class="lb-stage">${collPic(L, 1400, 'big')}
        ${list.length > 1 ? `<button class="lb-nav prev" data-act="coll-step" data-id="-1" aria-label="Previous look">${ic('chevron')}</button>
        <button class="lb-nav next" data-act="coll-step" data-id="1" aria-label="Next look">${ic('chevron')}</button>` : ''}
      </div>
      <div class="lb-side">
        <div class="flex"><span class="look-tag static">${esc(L.groupName)}</span><span class="spacer"></span>
          ${at >= 0 ? `<span class="small muted num">${at + 1} / ${list.length}</span>` : ''}
          <button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
        <div class="lb-kicker">${ic(C.s.info.icon)} ${esc(C.s.name)}</div>
        <h2>${esc(L.code)}</h2>
        ${L.desc ? `<p class="lb-desc" dir="auto">${esc(L.desc)}</p>` : ''}
        ${sizes.length ? `<div class="lb-label">Sizes</div><div class="lb-sizes">${sizes.map((z) => `<span class="${L.sizes.includes(z.key) ? 'on' : ''}">${sizeTxt(z)}</span>`).join('')}</div>` : ''}
        ${L.material ? `<div class="lb-label">${esc(L.fabricLabel || 'Fabric')}</div><p dir="auto" class="lb-fab">${esc(L.material)}</p>` : ''}
        ${L.extras.map(([k, v]) => `<div class="lb-label" dir="auto">${esc(k)}</div><p dir="auto">${esc(v)}</p>`).join('')}
        ${L.noRow ? '<p class="small muted">This photo has no row in the season sheet yet.</p>' : ''}
        <div class="lb-links">
          ${L.img ? `<a class="btn sm" href="https://drive.google.com/file/d/${esc(L.img.id)}/view" target="_blank" rel="noopener">${ic('image')} Photo in Drive</a>` : ''}
          ${rowUrl ? `<a class="btn sm" href="${esc(rowUrl)}" target="_blank" rel="noopener">${ic('file')} Row ${L.sheet.row} in the sheet</a>` : ''}
        </div>
        <p class="small muted lb-hint">← → next look · Esc closes</p>
      </div>
    </div></div>`;
    collHydrate($('#modal-root'));
  }
  function collStep(d) {
    const list = UI.collShown || [], at = list.indexOf(UI.collLb);
    if (!$('.lb') || list.length < 2 || at < 0) return;
    collOpen(UI.tab, list[(at + d + list.length) % list.length]);
  }

  /* ================= operations sheet ("ops"): a venture's operating workbook, read live and read-only =================
     One tab each for Dashboard, Monthly, Sales, Products, Production, Warehouse, Materials, Purchases, Expenses,
     Suppliers and Factories. Every total shown is the workbook's own (its Dashboard and Monthly formulas); the app
     adds only counts and plain sums of rows. Tabs, headers and Dashboard labels are found by name, never by cell. */
  const OPS_SUBS = [['overview', 'Overview'], ['sales', 'Sales'], ['products', 'Products'], ['production', 'Production'], ['materials', 'Materials'], ['money', 'Money'], ['partners', 'Partners']];
  const hasOps = (biz) => { const b = BIZ(biz); return !!(b && b.kind !== 'job' && b.ops); };
  const sheetId = (u) => (/\/d\/([a-zA-Z0-9_-]{20,})/.exec(String(u || '')) || [])[1] || '';
  /** the operations files a business can switch between: its "Name | link" lines, plus the link in use if it is not listed */
  /** "Name | link" pairs (or bare links) found anywhere in a text, in order */
  const linkPairs = (text) => [...String(text || '').matchAll(/(?:([^|\n]*?)\s*\|\s*)?(https?:\/\/\S*\/d\/[a-zA-Z0-9_-]{20,}\S*)/g)].map((m) => ({ name: (m[1] || '').trim(), url: m[2] }));
  function opsFiles(b) {
    const out = [], add = (name, url) => {
      const id = sheetId(url);
      if (id && !out.some((f) => f.id === id)) out.push({ id, url: `https://docs.google.com/spreadsheets/d/${id}/edit`, name: String(name || '').trim() });
    };
    (Array.isArray(b?.opsFiles) ? b.opsFiles : linkPairs(b?.opsFiles)).forEach((f) => add(f.name, f.url));
    linkPairs(b?.ops).forEach((f) => add(f.name, f.url)); // the link in use, or several pasted into it
    const cur = sheetId(b?.ops), P = b?.id ? opsState(b.id) : null;
    out.forEach((f, i) => { if (!f.name) f.name = f.id === cur && P?.data?.name ? P.data.name : `Sheet ${i + 1}`; });
    return out;
  }
  function opsFilePick(b) {
    const files = opsFiles(b), cur = sheetId(b.ops);
    if (files.length < 2) return '';
    return `<label class="pill ops-file" title="Which operations file the app reads and writes">${ic('file')} File
      <select data-ops-file="${esc(b.id)}" aria-label="Operations file">${files.map((f) => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>`;
  }
  function opsSwitch(biz, id) {
    const b = BIZ(biz), files = opsFiles(b), f = files.find((x) => x.id === id);
    if (!b || !f || sheetId(b.ops) === id) return;
    b.opsFiles = files.map(({ name, url }) => ({ name, url })); // keep the whole list once the link in use is a single sheet
    b.ops = f.url;
    UI.ops[biz] = null; localStorage.removeItem(KEY + '.ops.' + biz);
    commit(biz, `Operations file: ${f.name}`); // the connector reads the link from saved data; loadOps waits for the save
    loadOps(biz, true);
    toast(`Now reading and writing ${f.name}`);
  }
  function opsState(biz) {
    UI.ops = UI.ops || {};
    if (!UI.ops[biz]) UI.ops[biz] = { data: readJSON(KEY + '.ops.' + biz), link: BIZ(biz)?.ops };
    return UI.ops[biz];
  }
  async function loadOps(biz, force) {
    const P = opsState(biz);
    if (P.loading || !hasOps(biz)) return;
    if (!force && Date.now() - (P.at || 0) < 120000) return; // at most every 2 minutes, and not in a loop after a failure
    if (Cloud.dirty || Cloud.pushing) { setTimeout(() => loadOps(biz, force), 1200); return; } // the server reads the link from saved data
    if (!CLOUD || !Cloud.session) { P.error = 'Sign in to read the operations sheet.'; return; }
    P.loading = true; P.at = Date.now(); P.error = '';
    try {
      const d = await api('plan', { biz, which: 'ops' });
      if (d.linked === false) throw new Error('The connector sent no operations sheet. With the link saved on this business, this means the connector is older than the app: paste the latest Code.gs into Apps Script and deploy a new version.');
      P.data = d; P.model = null; P.link = BIZ(biz)?.ops;
      try { localStorage.setItem(KEY + '.ops.' + biz, JSON.stringify(d)); } catch (e) { /* too big for the local copy: memory only */ }
      if (force) toast(`${d.name} read`);
    } catch (e) { if (!e.stale) { P.error = e.message; if (force) toast(e.message, true); } }
    finally { P.loading = false; if (UI.tab === biz) render(); else renderSidebar(); }
  }
  function opsOf(biz) {
    const P = opsState(biz);
    if (!P.data?.sheets) return null;
    if (!P.model) { try { P.model = opsParse(P.data); } catch (e) { console.error(e); P.error = 'The operations sheet could not be read: ' + e.message; return null; } }
    return P.model;
  }

  const oNum = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = monTxt(v); if (!s) return 0;
    const n = parseFloat(s.replace(/[^\d.\-]/g, ''));
    return isNaN(n) ? 0 : /^\(.*\)$/.test(s) ? -Math.abs(n) : n;
  };
  // a phone kept as a number loses its leading 0 (Egyptian mobiles: 01x… → 1x…)
  const oPhone = (v) => (typeof v === 'number' ? (String(v).length === 10 ? '0' + v : String(v)) : monTxt(v));
  const sumBy = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  const groupBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
  const plural = (n, w, ws) => `${n.toLocaleString('en-US')} ${n === 1 ? w : ws || w + 's'}`;
  const listText = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  // the Dashboard's figures, found by the label on their left (the first one with a number beside it)
  const OPS_DASH = {
    revenue: 'Revenue (Delivered orders)', orders: 'Orders Delivered', units: 'Units Sold', aov: 'Average Order Value', cogs: 'COGS (cost of items sold)',
    fees: 'Shopify / Payment Fees', gross: 'Gross Profit', opex: 'Operating Expenses', net: 'NET PROFIT', margin: 'Net Margin',
    cod: 'Cash Pending', returns: 'Return Rate', purchases: 'Spent on Purchases', expenses: 'All Expenses Paid', out: 'Total Money Out',
    finished: 'Finished Products Stock Value', matValue: 'Materials Stock Value', openValue: 'Open Production Value', produced: 'Units Produced',
    inStock: 'Units in Stock', cogsSpend: 'Total COGS Spend', lowProducts: 'Products LOW stock', outProducts: 'Products OUT of stock',
    lowMaterials: 'Materials LOW', openOrders: 'Open Production Orders', lateOrders: 'Overdue Production Orders', pending: 'Orders Pending Delivery',
    unknownIds: 'Unknown Product IDs', unpaidPurchases: 'Unpaid Purchases', unpaidExpenses: 'Unpaid Expenses',
  };
  function numBeside(values, label) {
    const l = label.toLowerCase();
    for (const row of values || []) for (let i = 0; i < row.length; i++) {
      if (!monTxt(row[i]).toLowerCase().startsWith(l)) continue;
      for (let j = i + 1; j < Math.min(row.length, i + 4); j++) { const x = row[j]; if (typeof x === 'number') return x; if (monTxt(x)) break; }
    }
    return null;
  }

  function opsParse(D) {
    const warns = [], T = {};
    const tabOf = (name) => (D.sheets || []).find((s) => s.title.trim().toLowerCase() === name.toLowerCase());
    const table = (name, first, keep) => {
      const s = tabOf(name);
      if (!s) { warns.push(`No "${name}" tab.`); return []; }
      const v = s.values || [], h = v.findIndex((r) => monTxt(r[0]).toLowerCase() === first.toLowerCase());
      // the tab's own instructions: the longer text line above its header row
      T[name] = { gid: s.gid, values: v, note: monTxt((v.slice(1, Math.max(h, 1)).find((r) => monTxt(r[0]).length > 40) || [])[0]) };
      if (h < 0) { warns.push(`${name}: header "${first}" not found in column A.`); return []; }
      const head = v[h].map(monTxt), rows = [];
      T[name].head = head;
      for (let i = h + 1; i < v.length; i++) {
        const r = v[i] || [], o = { _row: i + 1, _ex: [r[0] ?? '', r[1] ?? ''] };
        head.forEach((k, j) => { if (k) o[k] = r[j] ?? ''; });
        if (keep(o)) rows.push(o);
      }
      T[name].rows = rows;
      return rows;
    };
    // a row counts once it has one of these filled (template rows hold only formulas that give 0)
    const any = (...ks) => (r) => ks.some((k) => monTxt(r[k]) !== '' && r[k] !== 0);
    const dashV = tabOf('Dashboard')?.values;
    if (!dashV) warns.push('No "Dashboard" tab: totals are not shown.');
    else T.Dashboard = { gid: tabOf('Dashboard').gid };
    const dash = Object.fromEntries(Object.entries(OPS_DASH).map(([k, l]) => [k, numBeside(dashV, l)]));

    const products = table('Products', 'Product ID', any('Product ID', 'Product Name')).map((r) => {
      const price = oNum(r['Selling Price']);
      return { id: monTxt(r['Product ID']), name: monTxt(r['Product Name']) || monTxt(r['Product ID']), cat: monTxt(r.Category), size: monTxt(r.Size), color: monTxt(r.Color),
        price, priced: price > 0, cost: oNum(r['Total Unit Cost']), opening: oNum(r['Opening Stock']), stock: oNum(r['Current Stock']), status: monTxt(r.Status), value: oNum(r['Stock Value']),
        parts: [['Fabric', oNum(r['Fabric Cost'])], ['Factory', oNum(r['Factory Cost'])], ['Accessories', oNum(r['Accessories Cost'])], ['Packaging', oNum(r['Packaging Cost'])], ['Inbound shipping', oNum(r['Inbound Shipping'])]] };
    });
    const lowAt = numBeside(T.Products?.values, 'Low-stock alert');
    const prodById = new Map(products.map((p) => [p.id, p]));
    const suppliers = table('Suppliers', 'Supplier ID', any('Supplier Name')).map((r) => ({ id: monTxt(r['Supplier ID']), name: monTxt(r['Supplier Name']), type: monTxt(r['Material Type']), phone: oPhone(r.Phone), note: monTxt(r.Note || r.Notes), loc: monTxt(r.Location) }));
    const factories = table('Factories', 'Factory ID', any('Factory Name')).map((r) => ({ id: monTxt(r['Factory ID']), name: monTxt(r['Factory Name']), loc: monTxt(r.Location), contact: monTxt(r['Contact Person']), phone: oPhone(r.Phone), type: monTxt(r['Product Type']), notes: monTxt(r.Notes || r.Note) }));
    const supName = new Map(suppliers.map((s) => [s.id, s.name])), facName = new Map(factories.map((f) => [f.id, f.name]));
    const production = table('Production', 'Production ID', any('Product ID', 'Qty Ordered')).map((r) => {
      const pid = monTxt(r['Product ID']), pr = prodById.get(pid), qty = oNum(r['Qty Ordered']), done = oNum(r['Qty Completed']), status = monTxt(r.Status);
      return { id: monTxt(r['Production ID']), pid, name: monTxt(r['Product Name']) || pr?.name || pid, size: pr?.size || '', fid: monTxt(r['Factory ID']),
        date: monDate(r['Order Date']), due: monDate(r['Due Date']), qty, done, status, cost: oNum(r['Production Cost']),
        open: !/complet|done|deliver|receiv|cancel/i.test(status) && done < qty };
    });
    const sales = table('Sales', 'Order Date', any('Order No', 'Product ID')).map((r) => ({
      date: monDate(r['Order Date']), order: monTxt(r['Order No']), pid: monTxt(r['Product ID']), name: monTxt(r['Product Name']) || prodById.get(monTxt(r['Product ID']))?.name || monTxt(r['Product ID']),
      size: monTxt(r.Size), qty: oNum(r.Qty), price: oNum(r['Unit Price']), disc: oNum(r.Discount), ship: oNum(r['Shipping Charged']), status: monTxt(r.Status),
      method: monTxt(r['Payment Method']), fees: oNum(r['Shopify / Payment Fees'] ?? r.Fees), value: oNum(r['Order Value']), cost: oNum(r['Product Cost']), profit: oNum(r.Profit), notes: monTxt(r.Notes) }));
    const warehouse = table('Warehouse', 'Movement ID', any('Item ID', 'Item Name', 'Qty In', 'Qty Out')).map((r) => ({
      id: monTxt(r['Movement ID']), item: monTxt(r['Item ID']), name: monTxt(r['Item Name']), type: monTxt(r.Type), date: monDate(r.Date), qin: oNum(r['Qty In']), qout: oNum(r['Qty Out']),
      unit: oNum(r['Unit Cost']), change: oNum(r['Value Change']), reason: monTxt(r.Reason) }));
    const materials = table('Materials', 'Material ID', any('Material Name')).map((r) => ({
      id: monTxt(r['Material ID']), sid: monTxt(r['Supplier ID']), name: monTxt(r['Material Name']), type: monTxt(r.Type) || 'Other', unit: monTxt(r.Unit), unitCost: oNum(r['Unit Cost']),
      date: monDate(r.Date), opening: oNum(r['Opening Qty']), qty: oNum(r['Current Qty']), reorder: monTxt(r['Reorder Level']) === '' ? null : oNum(r['Reorder Level']), status: monTxt(r.Status), value: oNum(r['Stock Value']) }));
    const purchases = table('Purchases', 'Purchase ID', any('Material ID', 'Qty', 'Total Cost')).map((r) => ({
      id: monTxt(r['Purchase ID']), date: monDate(r.Date), sid: monTxt(r['Supplier ID']), mid: monTxt(r['Material ID']), name: monTxt(r['Material Name']),
      qty: oNum(r.Qty), price: oNum(r['Unit Price']), total: oNum(r['Total Cost']), pay: monTxt(r['Payment Status']), notes: monTxt(r.Notes) }));
    const expenses = table('Expenses', 'Expense ID', any('Category', 'Amount')).map((r) => ({
      id: monTxt(r['Expense ID']), date: monDate(r.Date), cat: monTxt(r.Category) || 'Other', sub: monTxt(r['Sub-Category']), desc: monTxt(r.Description), method: monTxt(r['Payment Method']),
      amount: oNum(r.Amount), pay: monTxt(r['Payment Status']), notes: monTxt(r.Notes) }));
    // Monthly: one row per month in the workbook's 12-month window, then its TOTAL row
    const mrows = table('Monthly', 'Month', any('Month')), head = T.Monthly?.head || [];
    const col = (re) => head.find((h) => re.test(h));
    const mk = { rev: col(/^revenue/i), opex: col(/operating/i), net: col(/^net/i), purch: col(/purchase/i), gross: col(/^gross/i), orders: col(/^orders/i) };
    const month = (r) => ({ label: typeof r.Month === 'number' ? new Date(monDate(r.Month) + 'T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : monTxt(r.Month),
      rev: oNum(r[mk.rev]), opex: oNum(r[mk.opex]), net: oNum(r[mk.net]), purch: oNum(r[mk.purch]), cells: head.map((h) => r[h]) });
    const monthly = { head, rows: mrows.filter((r) => !/^total/i.test(monTxt(r.Month))).map(month), total: mrows.filter((r) => /^total/i.test(monTxt(r.Month))).map(month)[0] || null };
    // links between tabs that do not resolve
    production.forEach((p) => { if (p.pid && !prodById.has(p.pid)) warns.push(`Production ${p.id}: product ${p.pid} is not in Products.`); if (p.fid && factories.length && !facName.has(p.fid)) warns.push(`Production ${p.id}: factory ${p.fid} is not in Factories.`); });
    materials.forEach((m) => { if (m.sid && suppliers.length && !supName.has(m.sid)) warns.push(`Materials ${m.id}: supplier ${m.sid} is not in Suppliers.`); });
    // every record knows its sheet row, so the app can edit it in place
    [['Products', products], ['Suppliers', suppliers], ['Factories', factories], ['Production', production], ['Sales', sales], ['Warehouse', warehouse], ['Materials', materials], ['Purchases', purchases], ['Expenses', expenses]]
      .forEach(([t, arr]) => arr.forEach((x, k) => { const r = T[t]?.rows?.[k]; if (r) { x.row = r._row; x.ex = r._ex; } }));
    // the Dashboard counts unpaid rows; the amounts are the plain sums of those rows (Partial counts as not fully paid)
    const owing = (xs) => xs.filter((x) => /unpaid|partial/i.test(x.pay));
    const unpaid = { purchases: sumBy(owing(purchases), (p) => p.total), purchasesN: owing(purchases).length, expenses: sumBy(owing(expenses), (e) => e.amount), expensesN: owing(expenses).length };
    return { warns, T, dash, unpaid, monthly, products, lowAt, production, sales, warehouse, materials, purchases, expenses, suppliers, factories, supName, facName, prodById };
  }

  /* ---- display helpers ---- */
  const oCur = () => S.settings.baseCurrency || 'EGP';
  const eM = (v, d = 0) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })} ${oCur()}`);
  const eK = (v) => (v == null ? '—' : money(v, oCur(), 1).replace(/^-/, '−'));
  const n0 = (v) => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const pctOf = (f) => (f == null || !isFinite(f) ? '—' : `${Math.round(f * 1000) / 10}%`);
  const prodLate = (p) => p.open && p.due && p.due < todayISO();
  const oCls = (s) => /out of stock|overdue|cancel|return|late/i.test(s) ? 'bad' : /^(ok|in stock|paid|delivered|completed?|done|received)$/i.test(s) ? 'good'
    : /low|pending|partial|waiting|unpaid|draft/i.test(s) ? 'warn' : /production|progress|shipped|ordered|sent|cutting|sewing/i.test(s) ? 'info' : '';
  const oPill = (s) => (s ? `<span class="pill ${oCls(s)}">${esc(s)}</span>` : '');
  const tel = (p) => (p ? `<a class="tel" href="tel:${esc(p.replace(/[^\d+]/g, ''))}">${esc(p)}</a>` : '');
  const signCls = (v) => (v < 0 ? 'neg' : v > 0 ? 'pos' : '');
  const range = (xs, d = 2) => { const v = xs.filter((x) => x > 0); if (!v.length) return '—'; const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? eM(lo, d) : `${n0(lo)}–${eM(hi, d)}`; };
  function opsLink(b, tab, label = 'Open in Sheets') {
    const url = opsState(b.id).data?.url, g = opsOf(b.id)?.T[tab]?.gid;
    return url ? `<a class="btn" href="${esc(url + (g != null ? '#gid=' + g : ''))}" target="_blank" rel="noopener">${ic('link')} ${esc(label)}</a>` : '';
  }
  const opsHead = (b, title, tab, extra = '') => `<div class="section-head ops-head ${title ? '' : 'bare'}">${title ? `<h3>${title}</h3>` : ''}<div class="tools">${extra}${opsLink(b, tab)}</div></div>`;
  const addBtn = (tab, label, pre, cls = 'primary') => `<button class="btn sm ${cls}" data-act="ops-add" data-tab="${esc(tab)}" ${pre ? `data-pre="${esc(JSON.stringify(pre))}"` : ''}>${ic('plus')} ${esc(label)}</button>`;
  const editBtn = (tab, row, title = 'Edit') => (row ? `<button class="icon-btn ops-ed" data-act="ops-edit" data-tab="${esc(tab)}" data-row="${row}" title="${esc(title)}" aria-label="${esc(title)}">${ic('edit')}</button>` : '');
  /** shown instead of a view while the sheet is being read or could not be read */
  function opsGate(b) {
    const P = opsState(b.id);
    if (P.error && !P.data?.sheets) return `<div class="card connect"><div class="hero-icon">${ic('alert')}</div><h3>Could not read the operations sheet</h3><p class="muted">${esc(P.error)}</p><button class="btn" data-act="store-refresh">${ic('refresh')} Try again</button></div>`;
    return `<div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Reading the operations sheet…</h3><p class="muted">Sales, products, production and stock come live from Google Sheets.</p></div>`;
  }
  function opsPill(b) {
    const P = opsState(b.id), O = opsOf(b.id);
    if (P.error) return `<span class="pill bad" title="${esc(P.error)}">${ic('alert')} Operations sheet not read${P.data ? ' · showing the last copy' : ''}</span>`;
    if (P.loading && !P.data) return `<span class="pill info">${ic('refresh')} Reading operations…</span>`;
    return O?.warns.length ? `<button class="pill warn pill-btn" data-act="ops-checks" title="Rows in the operations sheet to look at">${ic('alert')} ${plural(O.warns.length, 'operations check')}</button>` : '';
  }
  function opsChecks(biz) {
    const w = opsOf(biz)?.warns || [], url = opsState(biz).data?.url;
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><div class="modal">
      <div class="modal-head"><h3>Operations sheet checks <span class="muted small">· ${esc(BIZ(biz)?.name)}</span></h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body"><ul class="check-list">${w.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="modal-foot">${url ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">${ic('edit')} Open the sheet</a>` : ''}<button type="button" class="btn" data-act="close-modal">Close</button></div>
    </div></div>`;
  }
  const isTracked = (biz, title) => S.actions.some((a) => a.biz === biz && !isDone(a) && a.title === title);

  /** what needs attention, worst first: each can become an action in the business sheet with one click */
  function opsAlerts(O) {
    const out = [], t = todayISO(), d = O.dash;
    Object.entries(groupBy(O.production.filter(prodLate), (p) => p.fid)).forEach(([fid, ps]) => {
      const f = O.facName.get(fid) || fid || 'the factory', due = ps.map((p) => p.due).sort()[0], units = sumBy(ps, (p) => p.qty - p.done);
      out.push({ sev: 'bad', title: `${plural(ps.length, 'production order')} overdue at ${f}`, sub: 'production',
        detail: `${n0(units)} units not received yet · due ${fmtDate(due)}, ${daysBetween(due, t)} days ago · ${eM(sumBy(ps, (p) => p.cost))}`,
        track: `Follow up ${f} on ${plural(ps.length, 'overdue production order')}` });
    });
    if (d.unknownIds > 0) out.push({ sev: 'bad', title: `${plural(d.unknownIds, 'sales row')} with an unknown product ID`, detail: 'Those sales are not counted against stock', sub: 'sales', track: 'Fix unknown product IDs in Sales' });
    const outP = O.products.filter((p) => /out/i.test(p.status)), lowP = O.products.filter((p) => /low/i.test(p.status));
    const onOrder = sumBy(O.production.filter((p) => p.open), (p) => p.qty - p.done);
    if (outP.length) out.push({ sev: 'warn', title: `${outP.length} of ${plural(O.products.length, 'product')} out of stock`, sub: 'products', detail: onOrder ? `${n0(onOrder)} units on order in production` : 'Nothing on order in production' });
    if (lowP.length) out.push({ sev: 'warn', title: `${plural(lowP.length, 'product')} low on stock`, sub: 'products', detail: lowP.slice(0, 4).map((p) => `${p.name} ${p.size}`).join(' · '), track: `Restock ${plural(lowP.length, 'low-stock product')}` });
    const mat = O.materials.filter((m) => /out|low/i.test(m.status));
    if (mat.length) out.push({ sev: 'warn', title: `${plural(mat.length, 'material')} low or out of stock`, sub: 'materials', detail: mat.slice(0, 3).map((m) => m.name.split(' - ')[0]).join(' · ') + (mat.length > 3 ? ` +${mat.length - 3} more` : ''), track: `Check reorder of ${plural(mat.length, 'low or out-of-stock material')}` });
    const noPrice = O.products.filter((p) => !p.priced);
    if (noPrice.length) out.push({ sev: 'warn', title: `${plural(noPrice.length, 'product')} without a selling price`, sub: 'products', detail: 'Margin, revenue and stock plans need a price per size', track: `Set selling prices for ${plural(noPrice.length, 'product')}` });
    const gaps = O.products.length ? ['Fabric', 'Accessories', 'Packaging'].filter((k) => O.products.every((p) => !p.parts.find(([n]) => n === k)[1])) : [];
    if (gaps.length) out.push({ sev: 'info', title: `Unit cost leaves out ${listText(gaps).toLowerCase()}`, sub: 'products', detail: `No product has a ${gaps.join(' / ').toLowerCase()} cost yet, so cost per piece and stock value are understated`, track: `Fill ${listText(gaps).toLowerCase()} cost per product` });
    const U = O.unpaid;
    if (U.purchasesN) out.push({ sev: 'warn', title: `${plural(U.purchasesN, 'purchase')} not fully paid: ${eM(U.purchases)}`, sub: 'money', detail: 'Supplier invoices marked Unpaid or Partial', track: 'Pay or settle unpaid supplier purchases' });
    if (U.expensesN) out.push({ sev: 'warn', title: `${plural(U.expensesN, 'expense')} not fully paid: ${eM(U.expenses)}`, sub: 'money', detail: 'Expenses marked Unpaid or Partial', track: 'Settle unpaid expenses' });
    if (d.cod > 0) out.push({ sev: 'info', title: `Cash on delivery still to collect: ${eM(d.cod)}`, sub: 'sales', detail: `${plural(d.pending || 0, 'order')} shipped, cash not received yet`, track: 'Collect pending cash-on-delivery from the courier' });
    if (!O.sales.length) out.push({ sev: 'info', title: 'No sales recorded yet', sub: 'sales', detail: 'Orders entered in the Sales tab show up here, with revenue and profit' });
    const rank = { bad: 0, warn: 1, info: 2 };
    return out.sort((a, c) => rank[a.sev] - rank[c.sev]);
  }
  function alertRow(b, a) {
    return `<div class="row ins"><span class="ins-ic ${a.sev}">${ic(a.sev === 'info' ? 'info' : 'alert')}</span>
      <div class="grow"><div class="title wrap">${esc(a.title)}</div><div class="meta">${esc(a.detail)}</div></div>
      <div class="ins-tools">${a.sub ? `<button class="btn sm ghost" data-act="sub" data-id="${a.sub}">View</button>` : ''}
        ${a.track ? (isTracked(b.id, a.track) ? `<span class="pill good" title="An open action has this title">${ic('check')} Tracked</span>` : `<button class="btn sm" data-act="ops-track" data-title="${esc(a.track)}" data-notes="${esc(a.detail)}" title="Add it as an action">${ic('plus')} Track</button>`) : ''}</div></div>`;
  }

  /** production orders per factory: units received of units ordered */
  function factoryLoad(O) {
    return Object.entries(groupBy(O.production, (p) => p.fid)).map(([fid, ps]) => {
      const open = ps.filter((p) => p.open);
      return { fid, name: O.facName.get(fid) || fid || 'No factory', f: O.factories.find((x) => x.id === fid), orders: ps.length, open: open.length, late: ps.filter(prodLate).length,
        qty: sumBy(ps, (p) => p.qty), done: sumBy(ps, (p) => Math.min(p.done, p.qty)), value: sumBy(open, (p) => p.cost), due: open.map((p) => p.due).filter(Boolean).sort()[0] || '' };
    }).sort((a, c) => c.qty - a.qty);
  }
  function fbarRow(frac, color, tt) { return `<div class="fbar" ${tt ? `data-tt="${esc(tt)}"` : ''}><i style="width:${clamp(frac, 0, 1) * 100}%;background:${color}"></i></div>`; }

  /* ---- editing the operations sheet: one row at a time, only the cells you type in (never a formula) ---- */
  const OPS_OLD = 'Editing the operations sheet needs the latest connector: paste Code.gs into Apps Script and deploy a new version.';
  async function opsSchema(biz) {
    const P = opsState(biz);
    if (P.schema) return P.schema;
    if (!P.schemaP) P.schemaP = api('opsschema', { biz }).then((d) => (P.schema = d.tables || {})).finally(() => { P.schemaP = null; });
    return P.schemaP;
  }
  // the columns a row cannot do without
  const OPS_REQ = /^(product id|product name|qty|qty ordered|material id|material name|supplier name|factory name|item id|amount|category|order date)$/i;
  const opsKind = (c) => (c.list ? 'list' : c.ref ? 'ref' : c.date || /date$/i.test(c.name) ? 'date'
    : /qty|cost|price|amount|stock|level|discount|charged|fees|opening|value/i.test(c.name) ? 'num'
    : /note|description|reason/i.test(c.name) ? 'long' : /phone/i.test(c.name) ? 'tel' : 'text');
  const colIx = (L) => [...L].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  /** a dropdown of another tab's IDs, each shown with its name (and size, colour or unit) */
  function opsRefOptions(O, ref) {
    const t = O.T[ref.tab]; if (!t?.head) return [];
    const j = colIx(ref.col), key = t.head[j];
    const extra = t.head.filter((h, k) => k !== j && (/name$/i.test(h) || /^(size|color|colour|unit)$/i.test(h))).slice(0, 3);
    return (t.rows || []).map((r) => [monTxt(r[key]), [monTxt(r[key]), extra.map((h) => monTxt(r[h])).filter(Boolean).join(' ')].filter(Boolean).join(' · ')]).filter(([x]) => x);
  }
  /** add (row 0) or edit one row of a table of the operations sheet; pre fills (or, on an edit, proposes) values */
  async function opsForm(biz, tab, row, pre = {}) {
    const O = opsOf(biz); if (!O) return;
    let sc, sc0;
    try { sc0 = await opsSchema(biz); sc = sc0[tab]; } catch (e) { toast(/unknown action/i.test(e.message) ? OPS_OLD : e.message, true); return; }
    if (!sc) { toast(`"${tab}" is not a table of the operations sheet.`, true); return; }
    const raw = row ? O.T[tab]?.values?.[row - 1] || [] : [];
    if (row && !raw.length) { toast('That row is no longer in the sheet: refresh.', true); return; }
    const cell = (j) => raw[sc.c0 + j] ?? '';
    const idCol = /\bID$/i.test(sc.cols[0].name) && !sc.cols[0].auto;
    const fields = sc.cols.map((c, j) => ({ c, j, kind: opsKind(c) })).filter((f) => !f.c.auto && f.c.name);
    const shown = (f, v) => (f.kind === 'date' ? (typeof v === 'number' ? monDate(v) : monTxt(v)) : v);
    const before = (f) => (row ? shown(f, cell(f.j)) : '');
    const start = (f) => (pre[f.c.name] !== undefined ? pre[f.c.name] : row ? before(f) : f.kind === 'date' && /^(order )?date$/i.test(f.c.name) ? todayISO() : '');
    const ctl = (f) => {
      const v = start(f), nm = `c${f.j}`;
      if (f.j === 0 && idCol) return `<input class="input" value="${esc(row ? v : 'Next number, given by the sheet')}" disabled>`;
      if (f.kind === 'list' || f.kind === 'ref') {
        const opts = f.kind === 'list' ? f.c.list.map((x) => [x, x]) : opsRefOptions(O, f.c.ref), has = opts.some(([x]) => String(x) === String(v));
        return `<select class="input" name="${nm}"><option value="">—</option>${!has && v !== '' ? `<option value="${esc(v)}" selected>${esc(v)}</option>` : ''}${opts.map(([x, l]) => `<option value="${esc(x)}" ${String(x) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      }
      if (f.kind === 'long') return `<textarea class="input" name="${nm}">${esc(v)}</textarea>`;
      // an ID column with no dropdown in the sheet (a stock movement's Item ID): suggest every ID the other tables hold
      if (f.j > 0 && /\bID$/i.test(f.c.name)) {
        const ids = Object.entries(sc0).filter(([t, x]) => t !== tab && /\bID$/i.test(x.cols[0]?.name || '')).flatMap(([t, x]) => opsRefOptions(O, { tab: t, col: 'A' }).map(([id, l]) => [id, `${l} (${t})`]));
        return `<input class="input" name="${nm}" list="dl-${nm}" value="${esc(v)}" autocomplete="off"><datalist id="dl-${nm}">${ids.map(([id, l]) => `<option value="${esc(id)}">${esc(l)}</option>`).join('')}</datalist>`;
      }
      return `<input class="input" name="${nm}" type="${({ num: 'number', date: 'date', tel: 'tel' })[f.kind] || 'text'}" ${f.kind === 'num' ? 'step="any"' : ''} value="${esc(v)}" autocomplete="off">`;
    };
    const autos = sc.cols.filter((c) => c.auto && c.name).map((c) => c.name);
    const title = row ? `Edit ${esc(tab)} · ${esc(monTxt(cell(0)) || 'row ' + row)}` : `Add to ${esc(tab)}`;
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><form class="modal ops-modal" id="modal-form" novalidate>
      <div class="modal-head"><h3>${title} <span class="muted small">· ${esc(BIZ(biz)?.name)}</span></h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body">
        ${O.T[tab]?.note ? `<div class="field full ops-note">${ic('info')}<span>${esc(O.T[tab].note)}</span></div>` : ''}
        ${fields.map((f) => `<div class="field ${f.kind === 'long' ? 'full' : ''}"><label>${esc(f.c.name)}${OPS_REQ.test(f.c.name) ? ' *' : ''}</label>${ctl(f)}</div>`).join('')}
        ${autos.length ? `<div class="field full ops-auto"><label>Worked out by the sheet</label><div class="small muted">${autos.map(esc).join(' · ')}</div></div>` : ''}
      </div>
      <div class="modal-foot">${row ? `<button type="button" class="btn danger left" data-clear>${ic('trash')} Clear row</button>` : ''}
        <button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">${row ? 'Save to sheet' : 'Add to sheet'}</button></div>
    </form></div>`;
    const form = $('#modal-form'), expect = row ? [cell(0), cell(1)] : null;
    setTimeout(() => form.querySelector('select:not([disabled]),input:not([disabled]),textarea')?.focus(), 20);
    form.querySelector('[data-clear]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.innerHTML = `${ic('alert')} Click again: empties this row's input cells`; return; }
      opsSend(biz, { tab, row, expect, remove: true }, form);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const values = {};
      for (const f of fields) {
        if (f.j === 0 && idCol) continue;
        const el = form.elements[`c${f.j}`]; if (!el) continue;
        let v = el.value.trim();
        if (f.kind === 'num' && v !== '') { v = +v; if (!isFinite(v)) { el.classList.add('err'); el.focus(); toast(`${f.c.name}: a number, please`, true); return; } }
        if (OPS_REQ.test(f.c.name) && v === '' && (!row || before(f) !== '')) { el.classList.add('err'); el.focus(); toast(`${f.c.name} is required`, true); return; }
        if (row ? String(v) !== String(before(f)) : v !== '') values[f.c.name] = v;
      }
      if (row && !Object.keys(values).length) { closeModal(); return; }
      opsSend(biz, { tab, row, expect, values }, form);
    });
  }
  async function opsSend(biz, edit, form) {
    const btns = form ? $$('button', form) : [];
    btns.forEach((x) => { x.disabled = true; });
    try {
      const r = await api('opswrite', { biz, edit });
      closeModal();
      const what = `${edit.tab} ${r.id || 'row ' + r.row} ${r.how}`;
      toast(`${what} in the operations sheet`);
      audit(biz, `Operations sheet: ${what}${edit.values ? ' (' + Object.keys(edit.values).join(', ') + ')' : ''}`); save();
      if (r.inserted) opsState(biz).schema = null; // the table grew: its end row changed
      opsState(biz).at = 0; loadOps(biz);
    } catch (e) {
      if (!e.stale) toast(/unknown action/i.test(e.message) ? OPS_OLD : e.message, true);
      btns.forEach((x) => { x.disabled = false; });
    }
  }

  /** Monthly: revenue next to money out (operating expenses + material purchases), one pair of bars per month */
  function opsMonthChart(O, kind = 'full') {
    const rows = O.monthly.rows;
    if (!rows.length) return '<div class="muted small">No Monthly tab in the operations sheet.</div>';
    const W = chartW(kind), H = kind === 'half' ? 150 : 190, L = 44, R = 8, T = 10, B = 22, n = rows.length;
    const max = niceMax(Math.max(1, ...rows.map((r) => Math.max(r.rev, r.opex + r.purch))) * 1.05);
    const bw = (W - L - R) / n, y = (v) => T + (H - T - B) * (1 - v / max), hh = (v) => (H - T - B) * Math.max(0, v) / max;
    const k = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(Math.round(v)));
    const C = { rev: 'var(--good)', opex: 'var(--biz)', purch: 'var(--s4)' };
    return `<div class="legend mb"><span><i style="background:${C.rev}"></i>Revenue</span><span><i style="background:${C.opex}"></i>Operating expenses</span><span><i style="background:${C.purch}"></i>Material purchases</span></div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue and money out per month">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${k(v)}</text>`).join('')}
      ${rows.map((r, i) => {
        const x0 = L + i * bw, w = Math.max(3, bw * 0.3), xr = x0 + bw * 0.17, xo = xr + w + Math.max(1, bw * 0.04);
        const ho = hh(r.opex), hp = hh(r.purch);
        return `${r.rev > 0 ? `<path d="${barPath(xr, y(r.rev), w, hh(r.rev), 3)}" fill="${C.rev}"/>` : ''}
          ${ho ? (hp ? `<rect x="${xo}" y="${y(r.opex)}" width="${w}" height="${ho}" fill="${C.opex}"/>` : `<path d="${barPath(xo, y(r.opex), w, ho, 3)}" fill="${C.opex}"/>`) : ''}
          ${hp ? `<path d="${barPath(xo, y(r.opex + r.purch), w, hp, 3)}" fill="${C.purch}"/>` : ''}
          ${n <= 12 || i % 2 === 0 ? `<text class="axis-text" x="${x0 + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(r.label.split(' ')[0])}</text>` : ''}
          <rect x="${x0}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(r.label, [['Revenue', eM(r.rev)], ['Operating expenses', eM(r.opex)], ['Material purchases', eM(r.purch)], ['Net profit', eM(r.net)]]))}"/>`;
      }).join('')}</svg></div>`;
  }

  /* ---- Overview: operations (the operations sheet) above, business development (the business sheet) below ---- */
  function secTitle(icon, title, src, url) {
    return `<div class="sec-title"><span class="st-ic">${ic(icon)}</span><h3>${title}</h3><small>${src}</small><span class="spacer"></span>${url ? `<a class="btn sm ghost" href="${esc(url)}" target="_blank" rel="noopener">${ic('link')} Open sheet</a>` : ''}</div>`;
  }
  function opsOverview(b, m) {
    const O = opsOf(b.id);
    if (!O) return opsGate(b) + `<div class="mt">${overviewView(b, m)}</div>`;
    const d = O.dash, alerts = opsAlerts(O), fl = factoryLoad(O), next = nextActions(b.id);
    const open = O.production.filter((p) => p.open), late = O.production.filter(prodLate);
    const outP = O.products.filter((p) => /out/i.test(p.status)).length;
    const BS = storeState(b.id).data;
    const ms = of('milestones', b.id), msDone = ms.filter((x) => x.status === 'done').length;
    return `
      <div class="grid kpis">
        ${kpi('Revenue (delivered)', eK(d.revenue), d.orders ? `${plural(d.orders, 'order')} · ${plural(d.units || 0, 'unit')}` : 'no delivered orders yet')}
        ${kpi('Net profit', eK(d.net), d.revenue ? `net margin ${pctOf(d.margin)}` : 'all time, before any sale', signCls(d.net))}
        ${kpi('Money out', eK(d.out), `purchases ${eK(d.purchases)} · expenses ${eK(d.expenses)}`)}
        ${kpi('Stock value', eK((d.matValue || 0) + (d.finished || 0)), `materials ${eK(d.matValue)} · products ${eK(d.finished)}`)}
        ${kpi('Open production', open.length, open.length ? `${n0(sumBy(open, (p) => p.qty - p.done))} units to receive · ${late.length} overdue` : 'nothing in production', late.length ? 'alert' : '')}
        ${kpi('Out of stock', `${outP}<small> / ${O.products.length}</small>`, 'products (sizes)', outP ? 'warnv' : '')}
      </div>
      <div class="grid two-col mt">
        <div class="card">
          <div class="card-head"><h3>Needs attention</h3><span class="sub">worst first · Track turns it into an action</span></div>
          <div class="list">${alerts.length ? alerts.map((a) => alertRow(b, a)).join('') : '<div class="muted small">Nothing needs attention: production, stock and payments are on track.</div>'}</div>
        </div>
        <div class="stack">
          <div class="card">
            <div class="card-head"><h3>Production by factory</h3><button class="btn sm ghost" data-act="sub" data-id="production">All orders</button></div>
            ${fl.length ? `<div class="list">${fl.map((x) => `<div class="row fac-row"><div class="grow">
              <div class="flex"><b>${esc(x.name)}</b>${x.late ? `<span class="pill bad">${x.late} overdue</span>` : x.open ? '<span class="pill info">in production</span>' : '<span class="pill good">received</span>'}<span class="spacer"></span><span class="small num muted">${n0(x.done)} / ${n0(x.qty)} units</span></div>
              ${fbarRow(x.qty ? x.done / x.qty : 0, x.late ? 'var(--bad)' : 'var(--biz)', ttRows(x.name, [['Orders', String(x.orders)], ['Open', String(x.open)], ['Units received', `${n0(x.done)} of ${n0(x.qty)}`], ['Open value', eM(x.value)]]))}
              <div class="meta"><span>${plural(x.orders, 'order')}</span>${x.due ? `<span>due ${dueText(x.due)}</span>` : ''}${x.value ? `<span>${eK(x.value)} open</span>` : ''}</div></div></div>`).join('')}</div>` : '<div class="muted small">No production orders yet.</div>'}
          </div>
          <div class="card">
            <div class="card-head"><h3>Revenue and money out</h3><button class="btn sm ghost" data-act="sub" data-id="money">Money</button></div>
            ${opsMonthChart(O, 'half')}
          </div>
        </div>
      </div>
      ${secTitle('flag', 'Business development', `tracked in ${esc(BS?.name || 'the business sheet')}`, BS?.url)}
      <div class="grid kpis">
        ${kpi('Progress', m.progress + '%', `${m.done} of ${plural(m.total, 'action')} done`)}
        ${kpi('Open actions', m.open, `${m.overdue} overdue · ${m.blocked} blocked`, m.overdue ? 'warnv' : '')}
        ${kpi('Milestones', `${msDone}<small> / ${ms.length}</small>`, m.nextMs ? `next: ${esc(m.nextMs.title)}` : 'none open')}
        ${kpi('Decisions to make', m.pendingDecisions, 'pending')}
        ${kpi('Waiting on', m.waiting, 'open dependencies', m.waiting ? 'warnv' : '')}
        ${kpi('This week', fmtMin(m.weekMin), 'time logged and timed')}
      </div>
      <div class="grid two-col mt">
        <div class="stack">
          <div class="card">
            <div class="card-head"><h3>Next best actions</h3><span class="sub">unblocked · by urgency & priority</span></div>
            <div class="list">${next.length ? next.map((a) => actionRow(a)).join('') : '<div class="empty"><strong>Nothing actionable</strong>Add an action, or Track an item above.</div>'}</div>
            <form class="quick mt" data-form="quick-action"><input class="input" name="title" placeholder="Quick add a next step and press Enter…" autocomplete="off"><button class="btn primary">${ic('plus')}</button></form>
          </div>
          ${timeCard(b)}
        </div>
        <div class="stack">
          ${roadmapCard(b)}
          ${waitingCard(b)}
        </div>
      </div>`;
  }

  /* ---- Sales ---- */
  function opsSales(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const d = O.dash, sc = 'osl', f = wfOf(sc);
    const head = opsHead(b, '', 'Sales', addBtn('Sales', 'Order line')) + `<div class="grid kpis">
      ${kpi('Revenue (delivered)', eK(d.revenue), 'orders marked Delivered')}
      ${kpi('Orders delivered', n0(d.orders), `${plural(d.units || 0, 'unit')} sold`)}
      ${kpi('Average order', eK(d.aov), 'per delivered order')}
      ${kpi('Gross profit', eK(d.gross), `after product cost ${eK(d.cogs)} and fees ${eK(d.fees)}`, signCls(d.gross))}
      ${kpi('Cash on delivery', eK(d.cod), `${plural(d.pending || 0, 'order')} pending delivery`, d.cod ? 'warnv' : '')}
      ${kpi('Return rate', pctOf(d.returns), 'of units')}
    </div>`;
    if (!O.sales.length) return head + `<div class="empty mt"><strong>No orders yet</strong>Add the first order line here, or type it in the Sales tab of the sheet.<div class="mt">${addBtn('Sales', 'Order line')}</div></div>`;
    const orders = Object.values(groupBy(O.sales, (s) => s.order || `${s.date}·${s.pid}`)).map((ls) => ({
      order: ls[0].order, date: ls.map((x) => x.date).sort()[0], lines: ls, qty: sumBy(ls, (x) => x.qty), value: sumBy(ls, (x) => x.value), profit: sumBy(ls, (x) => x.profit),
      status: uniqOf(ls.map((x) => x.status)).join(' / '), method: uniqOf(ls.map((x) => x.method)).join(' / ') }));
    const shown = orders.filter((o) => (!f.status || o.lines.some((x) => x.status === f.status)) && (!f.method || o.lines.some((x) => x.method === f.method)) && (!f.product || o.lines.some((x) => x.name === f.product))
      && wq(sc, o.order, o.lines.map((x) => [x.name, x.size, x.pid, x.notes]))).sort((a, c) => c.date.localeCompare(a.date));
    const top = Object.entries(groupBy(O.sales.filter((x) => /deliver/i.test(x.status)), (x) => x.name)).map(([n, ls]) => [n, sumBy(ls, (x) => x.qty), sumBy(ls, (x) => x.value)]).sort((a, c) => c[1] - a[1]).slice(0, 8);
    const tmax = Math.max(1, ...top.map((x) => x[1]));
    return head + `<div class="fin-grid mt">
      <div class="card span-8">
        ${filterBar(sc, [['status', 'Any status', uniqOf(O.sales.map((x) => x.status))], ['method', 'Any payment', uniqOf(O.sales.map((x) => x.method))], ['product', 'Any product', uniqOf(O.sales.map((x) => x.name))]], shown.length, orders.length, 'Search orders, products…')}
        ${shown.length ? `<div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Date</th><th>Order</th><th>Items</th><th class="r">Units</th><th class="r">Value</th><th class="r">Profit</th><th>Payment</th><th>Status</th></tr></thead><tbody>
          ${shown.map((o) => `<tr><td class="num nowrap">${fmtDate(o.date)}</td><td><b>${esc(o.order || '—')}</b></td>
            <td>${o.lines.map((x) => `<div class="line-ed">${esc(x.name)}${x.size ? ` <span class="muted">${esc(x.size)}</span>` : ''} × ${n0(x.qty)}${x.status && o.lines.length > 1 ? ` ${oPill(x.status)}` : ''}${editBtn('Sales', x.row, 'Edit this line')}</div>`).join('')}</td>
            <td class="r num">${n0(o.qty)}</td><td class="r num">${eM(o.value)}</td><td class="r num ${signCls(o.profit)}">${eM(o.profit)}</td><td class="small">${esc(o.method)}</td><td>${o.status.split(' / ').map(oPill).join(' ')}</td></tr>`).join('')}
        </tbody></table></div>` : noMatch(sc)}
      </div>
      <div class="card span-4"><div class="card-head"><h3>Top products</h3><span class="sub">delivered units</span></div>
        ${top.length ? `<div class="hbars">${top.map(([n, u, v]) => `<div class="hbar"><div class="hbar-l"><span class="title">${esc(n)}</span><small class="muted">${eK(v)}</small></div><div class="hbar-t"><i style="width:${100 * u / tmax}%;background:var(--biz)"></i></div><div class="hbar-v num">${n0(u)}</div></div>`).join('')}</div>` : '<div class="muted small">No delivered orders yet.</div>'}
      </div></div>`;
  }

  /* ---- Products: one card per style, its sizes as chips with stock ---- */
  function opsProducts(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const sc = 'opr', f = wfOf(sc), all = O.products, d = O.dash;
    const st = (p) => (/out/i.test(p.status) ? 'out' : /low/i.test(p.status) ? 'low' : 'ok');
    const list = all.filter((p) => (!f.cat || p.cat === f.cat) && (!f.st || st(p) === f.st) && (!f.price || (f.price === 'set') === p.priced) && wq(sc, p.id, p.name, p.cat, p.size, p.color, p.status));
    const styles = Object.values(groupBy(list, (p) => p.name + '|' + p.cat));
    const openBy = groupBy(O.production.filter((p) => p.open), (p) => p.pid);
    const onOrder = (ps) => sumBy(ps, (p) => sumBy(openBy[p.id] || [], (x) => x.qty - x.done));
    const priced = all.filter((p) => p.priced).length, outN = all.filter((p) => st(p) === 'out').length, lowN = all.filter((p) => st(p) === 'low').length;
    const stTxt = { out: 'Out of stock', low: 'Low', ok: 'In stock' };
    return opsHead(b, '', 'Products', addBtn('Products', 'Product')) + `<div class="grid kpis">
        ${kpi('Styles', uniqOf(all.map((p) => p.name)).length, `${plural(all.length, 'size')} (SKUs)`)}
        ${kpi('Units in stock', n0(d.inStock ?? sumBy(all, (p) => p.stock)), `${eK(d.finished ?? sumBy(all, (p) => p.value))} at cost`)}
        ${kpi('Out of stock', outN, `${lowN} low${O.lowAt != null ? ` · alert at ${n0(O.lowAt)} units` : ''}`, outN ? 'warnv' : '')}
        ${kpi('On order', n0(onOrder(all)), 'units in open production')}
        ${kpi('Priced', `${priced}<small> / ${all.length}</small>`, priced < all.length ? `${all.length - priced} without a selling price` : 'every size has a price', priced < all.length ? 'warnv' : '')}
        ${kpi('Unit cost', range(all.map((p) => p.cost), 0), 'full cost per piece')}
      </div>
      ${all.length ? filterBar(sc, [['cat', 'Any category', uniqOf(all.map((p) => p.cat))], ['st', 'Any stock', Object.entries(stTxt).filter(([k]) => all.some((p) => st(p) === k))], ['price', 'Price set or not', [['set', 'Price set'], ['none', 'No price yet']]]], list.length, all.length, 'Search products, sizes, IDs…') : ''}
      ${styles.length ? `<div class="cgrid style-grid">${styles.map((ps) => {
        const p0 = ps[0], pr = ps.filter((p) => p.priced), oo = onOrder(ps);
        const margin = pr.length ? sumBy(pr, (p) => (p.price - p.cost) / p.price) / pr.length : null;
        const parts = ['Fabric', 'Factory', 'Accessories', 'Packaging', 'Inbound shipping'].map((k) => [k, Math.max(...ps.map((p) => p.parts.find(([n]) => n === k)[1]))]).filter(([, v]) => v > 0);
        return `<div class="card style-card">
          <div class="flex"><span class="mtitle">${esc(p0.name)}</span><span class="spacer"></span>${p0.cat ? `<span class="pill">${esc(p0.cat)}</span>` : ''}</div>
          <div class="sizes">${ps.map((p) => `<button type="button" class="sz ${st(p)}" data-act="ops-edit" data-tab="Products" data-row="${p.row}" data-tt="${esc(ttRows(`${p.name} · ${p.size || p.id}`, [['ID', p.id], ['In stock', n0(p.stock)], ['Status', p.status || '—'], ['Unit cost', eM(p.cost, 2)], ['Selling price', p.priced ? eM(p.price, 2) : 'not set'], ['On order', n0(sumBy(openBy[p.id] || [], (x) => x.qty - x.done))]]))}"><b>${esc(p.size || p.id)}</b><em class="num">${n0(p.stock)}</em></button>`).join('')}${addBtn('Products', 'Size', { 'Product Name': p0.name, Category: p0.cat, Color: p0.color }, 'ghost sz-add')}</div>
          <div class="krow two"><span>Unit cost</span><b class="num">${range(ps.map((p) => p.cost))}</b></div>
          <div class="krow two"><span>Selling price</span><b class="num ${pr.length ? '' : 'muted'}">${pr.length ? range(pr.map((p) => p.price)) : 'not set'}</b></div>
          <div class="krow two"><span>Margin per piece</span><b class="num">${margin == null ? '—' : pctOf(margin)}</b></div>
          <div class="krow two"><span>On order</span><b class="num">${oo ? `${n0(oo)} units` : '—'}</b></div>
          ${parts.length ? `<div class="small muted">Cost: ${parts.map(([k, v]) => `${esc(k)} ${n0(v)}`).join(' + ')}</div>` : ''}
        </div>`;
      }).join('')}</div>` : all.length ? noMatch(sc) : `<div class="empty"><strong>No products yet</strong>${esc(O.T.Products?.note || '')}</div>`}`;
  }

  /* ---- Production: orders grouped by factory ---- */
  function opsProduction(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const sc = 'opd', f = wfOf(sc), all = O.production, d = O.dash;
    const open = all.filter((p) => p.open), late = all.filter(prodLate), qty = sumBy(all, (p) => p.qty), done = sumBy(all, (p) => Math.min(p.done, p.qty));
    const nextDue = open.map((p) => p.due).filter(Boolean).sort()[0];
    const list = all.filter((p) => (!f.fac || p.fid === f.fac) && (!f.status || p.status === f.status) && (!f.late || prodLate(p)) && wq(sc, p.id, p.pid, p.name, p.size, O.facName.get(p.fid)));
    const groups = Object.entries(groupBy(list, (p) => p.fid));
    return opsHead(b, '', 'Production', addBtn('Production', 'Production order')) + `<div class="grid kpis">
        ${kpi('Open orders', open.length, `${n0(sumBy(open, (p) => p.qty - p.done))} units still to receive`)}
        ${kpi('Units received', `${n0(done)}<small> / ${n0(qty)}</small>`, qty ? `${pctOf(done / qty)} of units ordered` : 'nothing ordered')}
        ${kpi('Open value', eK(d.openValue ?? sumBy(open, (p) => p.cost)), 'cost of open orders')}
        ${kpi('Overdue', late.length, late.length ? `oldest due ${fmtDate(late.map((p) => p.due).sort()[0])}` : 'none', late.length ? 'alert' : '')}
        ${kpi('Next due', nextDue ? fmtDate(nextDue) : '—', nextDue ? (nextDue < todayISO() ? `${daysBetween(nextDue, todayISO())} days ago` : `in ${daysBetween(todayISO(), nextDue)} days`) : 'no open orders', nextDue && nextDue < todayISO() ? 'alert' : '')}
        ${kpi('Factories', uniqOf(open.map((p) => p.fid)).length, `with open orders · ${O.factories.length} listed`)}
      </div>
      ${all.length ? filterBar(sc, [['fac', 'Any factory', uniqOf(all.map((p) => p.fid)).map((id) => [id, O.facName.get(id) || id])], ['status', 'Any status', uniqOf(all.map((p) => p.status))], ['late', 'On time or late', [['1', 'Overdue only']]]], list.length, all.length, 'Search orders, products…') : ''}
      ${groups.length ? groups.map(([fid, ps]) => {
        const fc = O.factories.find((x) => x.id === fid), q = sumBy(ps, (p) => p.qty), dn = sumBy(ps, (p) => Math.min(p.done, p.qty)), lt = ps.filter(prodLate).length;
        return `<div class="card mt"><div class="card-head"><div><h3>${esc(fc?.name || fid || 'No factory')}</h3>
            <div class="small muted">${esc([fc?.loc, fc?.contact].filter(Boolean).join(' · '))}${fc?.phone ? ' · ' + tel(fc.phone) : ''}</div></div>
            <div class="flex">${lt ? `<span class="pill bad">${lt} overdue</span>` : ''}<span class="small num muted">${n0(dn)} / ${n0(q)} units received</span></div></div>
          ${fbarRow(q ? dn / q : 0, lt ? 'var(--bad)' : 'var(--biz)')}
          <div class="table-wrap mt"><table class="tbl ftbl"><thead><tr><th>Order</th><th>Product</th><th>Ordered</th><th>Due</th><th class="r">Qty</th><th class="w-bar">Received</th><th>Status</th><th class="r">Cost</th><th></th></tr></thead><tbody>
          ${ps.sort((a, c) => (a.due || '9').localeCompare(c.due || '9') || a.id.localeCompare(c.id)).map((p) => `<tr class="${prodLate(p) ? 'flag' : ''}"><td class="num"><b>${esc(p.id)}</b></td><td>${esc(p.name)}${p.size ? ` <span class="muted">${esc(p.size)}</span>` : ''}</td>
            <td class="num nowrap">${fmtDate(p.date)}</td><td class="num nowrap">${p.open ? dueText(p.due) : fmtDate(p.due)}</td><td class="r num">${n0(p.qty)}</td>
            <td class="w-bar">${fbarRow(p.qty ? p.done / p.qty : 0, 'var(--good)', `${n0(p.done)} of ${n0(p.qty)} received`)}</td><td>${oPill(prodLate(p) ? 'Overdue' : p.status)}</td><td class="r num">${eM(p.cost)}</td>
            <td class="r nowrap act">${p.open ? `<button class="btn sm ghost" data-act="ops-receive" data-row="${p.row}" data-qty="${p.qty}" title="Record the goods received">${ic('check')} Receive</button>` : ''}${editBtn('Production', p.row)}</td></tr>`).join('')}
          </tbody><tfoot><tr><td colspan="4"><b>${plural(ps.length, 'order')}</b></td><td class="r num"><b>${n0(q)}</b></td><td></td><td></td><td class="r num"><b>${eM(sumBy(ps, (p) => p.cost))}</b></td><td></td></tr></tfoot></table></div></div>`;
      }).join('') : all.length ? noMatch(sc) : `<div class="empty"><strong>No production orders yet</strong>${esc(O.T.Production?.note || '')}<div class="mt">${addBtn('Production', 'Production order')}</div></div>`}`;
  }

  /* ---- Materials: stock by type, and manual warehouse movements ---- */
  function opsMaterials(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const sc = 'omt', f = wfOf(sc), all = O.materials, d = O.dash;
    const lowOut = all.filter((m) => /out|low/i.test(m.status));
    const list = all.filter((m) => (!f.type || m.type === f.type) && (!f.status || m.status === f.status) && (!f.sup || m.sid === f.sup) && wq(sc, m.id, m.name, m.type, O.supName.get(m.sid)));
    const groups = Object.entries(groupBy(list, (m) => m.type)).sort((a, c) => sumBy(c[1], (m) => m.value) - sumBy(a[1], (m) => m.value));
    return opsHead(b, '', 'Materials', addBtn('Materials', 'Material') + addBtn('Warehouse', 'Stock movement', null, '')) + `<div class="grid kpis">
        ${kpi('Materials', all.length, `${plural(uniqOf(all.map((m) => m.type)).length, 'type')} · ${plural(uniqOf(all.map((m) => m.sid)).length, 'supplier')}`)}
        ${kpi('Stock value', eK(d.matValue ?? sumBy(all, (m) => m.value)), 'at unit cost')}
        ${kpi('Low or out', d.lowMaterials ?? lowOut.length, lowOut.length ? esc(lowOut.slice(0, 2).map((m) => m.name.split(' - ')[0]).join(', ')) : 'all in stock', lowOut.length ? 'warnv' : '')}
        ${kpi('Bought', eK(d.purchases ?? sumBy(O.purchases, (p) => p.total)), plural(O.purchases.length, 'purchase line'))}
        ${kpi('Not fully paid', eK(O.unpaid.purchases), O.unpaid.purchasesN ? `${plural(O.unpaid.purchasesN, 'purchase')} Unpaid or Partial` : 'every purchase is paid', O.unpaid.purchasesN ? 'warnv' : '')}
        ${kpi('Warehouse moves', O.warehouse.length, 'manual stock changes')}
      </div>
      ${all.length ? filterBar(sc, [['type', 'Any type', uniqOf(all.map((m) => m.type))], ['status', 'Any status', uniqOf(all.map((m) => m.status))], ['sup', 'Any supplier', uniqOf(all.map((m) => m.sid)).map((id) => [id, O.supName.get(id) || id])]], list.length, all.length, 'Search materials…') : ''}
      ${groups.length ? `<div class="card"><div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Material</th><th>Supplier</th><th class="r">Unit cost</th><th class="r">In stock</th><th class="r">Reorder at</th><th>Status</th><th class="r">Value</th><th></th></tr></thead>
        ${groups.map(([type, ms]) => `<tbody><tr class="grp-row"><td colspan="6"><b>${esc(type)}</b> <span class="muted small">${ms.length}</span></td><td class="r num"><b>${eM(sumBy(ms, (m) => m.value))}</b></td><td></td></tr>
          ${ms.map((m) => `<tr class="${/out|low/i.test(m.status) ? 'flag' : ''}"><td>${esc(m.name)}<div class="small muted">${esc(m.id)}${m.date ? ' · since ' + fmtDate(m.date) : ''}</div></td><td>${esc(O.supName.get(m.sid) || m.sid)}</td>
            <td class="r num">${eM(m.unitCost, 2)}</td><td class="r num nowrap">${n0(m.qty)} <span class="muted small">${esc(m.unit)}</span></td><td class="r num">${m.reorder == null ? '<span class="muted">—</span>' : n0(m.reorder)}</td>
            <td>${oPill(m.status)}</td><td class="r num">${eM(m.value)}</td><td class="r act">${editBtn('Materials', m.row)}</td></tr>`).join('')}</tbody>`).join('')}
        </table></div></div>` : all.length ? noMatch(sc) : `<div class="empty"><strong>No materials yet</strong>${esc(O.T.Materials?.note || '')}</div>`}
      <div class="card mt"><div class="card-head"><div><h3>Warehouse movements</h3><div class="small muted">manual stock changes only: fabric sent to a factory, damage, samples, count corrections</div></div><div class="flex">${addBtn('Warehouse', 'Stock movement', null, '')}${opsLink(b, 'Warehouse', 'Warehouse tab')}</div></div>
        ${O.warehouse.length ? `<div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Date</th><th>Movement</th><th>Item</th><th>Type</th><th class="r">In</th><th class="r">Out</th><th class="r">Value change</th><th>Reason</th><th></th></tr></thead><tbody>
          ${O.warehouse.slice().sort((a, c) => (c.date || '').localeCompare(a.date || '')).map((w) => `<tr><td class="num nowrap">${fmtDate(w.date)}</td><td class="num">${esc(w.id)}</td><td>${esc(w.name || w.item)}</td><td>${esc(w.type)}</td>
            <td class="r num">${w.qin ? n0(w.qin) : ''}</td><td class="r num">${w.qout ? n0(w.qout) : ''}</td><td class="r num ${signCls(w.change)}">${w.change ? eM(w.change) : ''}</td><td class="small">${esc(w.reason)}</td><td class="r act">${editBtn('Warehouse', w.row)}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="muted small">${esc(O.T.Warehouse?.note || 'No manual stock changes yet.')}</div>`}</div>`;
  }

  /* ---- Money: monthly summary, expenses and purchases ---- */
  function opsMoney(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const d = O.dash, seg = ['monthly', 'expenses', 'purchases'].includes(UI.opsSeg) ? UI.opsSeg : 'monthly';
    const hbars = (rows, total) => `<div class="hbars">${rows.map(([n, v, c]) => `<div class="hbar"><div class="hbar-l"><span class="title">${esc(n)}</span><small class="muted">${esc(c)}</small></div><div class="hbar-t"><i style="width:${total ? 100 * v / total : 0}%;background:var(--biz)"></i></div><div class="hbar-v num">${eM(v)}</div></div>`).join('')}</div>`;
    let body = '';
    if (seg === 'monthly') {
      const M = O.monthly, fmt = (v, h) => (typeof v === 'number' ? (/orders|units/i.test(h) ? n0(v) : eM(v)) : esc(monTxt(v)));
      body = `<div class="card"><div class="card-head"><h3>Revenue and money out per month</h3>${opsLink(b, 'Monthly', 'Monthly tab')}</div>${opsMonthChart(O)}</div>
        ${M.rows.length ? `<div class="card mt"><div class="table-wrap"><table class="tbl ftbl"><thead><tr>${M.head.filter(Boolean).map((h, i) => `<th class="${i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>
          ${M.rows.map((r) => `<tr class="${r.rev || r.opex || r.purch ? '' : 'future'}"><td class="nowrap">${esc(r.label)}</td>${r.cells.slice(1, M.head.filter(Boolean).length).map((v, j) => `<td class="r num ${/net|profit/i.test(M.head[j + 1]) ? signCls(v) : ''}">${v === 0 || v === '' ? '<span class="muted">—</span>' : fmt(v, M.head[j + 1])}</td>`).join('')}</tr>`).join('')}
        </tbody>${M.total ? `<tfoot><tr><td><b>${esc(M.total.label)}</b></td>${M.total.cells.slice(1, M.head.filter(Boolean).length).map((v, j) => `<td class="r num ${/net|profit/i.test(M.head[j + 1]) ? signCls(v) : ''}"><b>${v === 0 || v === '' ? '—' : fmt(v, M.head[j + 1])}</b></td>`).join('')}</tr></tfoot>` : ''}</table></div></div>` : ''}`;
    } else if (seg === 'expenses') {
      const sc = 'oex', f = wfOf(sc), all = O.expenses, total = sumBy(all, (e) => e.amount);
      const byCat = Object.entries(groupBy(all, (e) => e.cat)).map(([k, es]) => [k, sumBy(es, (e) => e.amount), plural(es.length, 'expense')]).sort((a, c) => c[1] - a[1]);
      const bySub = Object.entries(groupBy(all, (e) => `${e.sub || '—'} · ${e.cat}`)).map(([k, es]) => [k, sumBy(es, (e) => e.amount), plural(es.length, 'expense')]).sort((a, c) => c[1] - a[1]);
      const list = all.filter((e) => (!f.cat || e.cat === f.cat) && (!f.sub || e.sub === f.sub) && (!f.method || e.method === f.method) && (!f.pay || e.pay === f.pay) && wq(sc, e.id, e.cat, e.sub, e.desc, e.notes)).sort((a, c) => (c.date || '').localeCompare(a.date || ''));
      body = `<div class="fin-grid"><div class="card span-6"><div class="card-head"><h3>By category</h3><span class="sub">${eM(total)} in ${plural(all.length, 'expense')}</span></div>${hbars(byCat, byCat[0]?.[1])}</div>
        <div class="card span-6"><div class="card-head"><h3>By sub-category</h3>${opsLink(b, 'Expenses', 'Expenses tab')}</div><div class="scroll-y tall">${hbars(bySub, bySub[0]?.[1])}</div></div></div>
        <div class="card mt"><div class="card-head"><h3>Expenses</h3><div class="flex">${addBtn('Expenses', 'Expense')}</div></div>${all.length ? filterBar(sc, [['cat', 'Any category', uniqOf(all.map((e) => e.cat))], ['sub', 'Any sub-category', uniqOf(all.map((e) => e.sub))], ['method', 'Any method', uniqOf(all.map((e) => e.method))], ['pay', 'Any payment status', uniqOf(all.map((e) => e.pay))]], list.length, all.length, 'Search expenses…') : ''}
          ${list.length ? `<div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Description</th><th>Method</th><th>Status</th><th class="r">Amount</th><th></th></tr></thead><tbody>
            ${list.map((e) => `<tr><td class="num nowrap">${fmtDate(e.date)}</td><td class="num">${esc(e.id)}</td><td>${esc(e.cat)}${e.sub ? `<div class="small muted">${esc(e.sub)}</div>` : ''}</td><td>${esc(e.desc)}${e.notes ? `<div class="small muted">${esc(e.notes)}</div>` : ''}</td><td class="small">${esc(e.method)}</td><td>${oPill(e.pay)}</td><td class="r num">${eM(e.amount, 2)}</td><td class="r act">${editBtn('Expenses', e.row)}</td></tr>`).join('')}
          </tbody><tfoot><tr><td colspan="6"><b>Total shown</b></td><td class="r num"><b>${eM(sumBy(list, (e) => e.amount), 2)}</b></td><td></td></tr></tfoot></table></div>` : all.length ? noMatch(sc) : `<div class="muted small">${esc(O.T.Expenses?.note || 'No expenses yet.')}</div>`}</div>`;
    } else {
      const sc = 'opu', f = wfOf(sc), all = O.purchases, total = sumBy(all, (p) => p.total);
      const bySup = Object.entries(groupBy(all, (p) => p.sid)).map(([k, ps]) => [O.supName.get(k) || k || '—', sumBy(ps, (p) => p.total), plural(ps.length, 'line')]).sort((a, c) => c[1] - a[1]);
      const byType = Object.entries(groupBy(all, (p) => O.materials.find((m) => m.id === p.mid)?.type || 'Other')).map(([k, ps]) => [k, sumBy(ps, (p) => p.total), plural(ps.length, 'line')]).sort((a, c) => c[1] - a[1]);
      const list = all.filter((p) => (!f.sup || p.sid === f.sup) && (!f.pay || p.pay === f.pay) && wq(sc, p.id, p.name, p.notes, O.supName.get(p.sid))).sort((a, c) => (c.date || '').localeCompare(a.date || ''));
      body = `<div class="fin-grid"><div class="card span-6"><div class="card-head"><h3>By supplier</h3><span class="sub">${eM(total)} in ${plural(all.length, 'line')}</span></div><div class="scroll-y tall">${hbars(bySup, bySup[0]?.[1])}</div></div>
        <div class="card span-6"><div class="card-head"><h3>By material type</h3>${opsLink(b, 'Purchases', 'Purchases tab')}</div>${hbars(byType, byType[0]?.[1])}</div></div>
        <div class="card mt"><div class="card-head"><h3>Purchases</h3><div class="flex">${addBtn('Purchases', 'Purchase')}</div></div>${all.length ? filterBar(sc, [['sup', 'Any supplier', uniqOf(all.map((p) => p.sid)).map((id) => [id, O.supName.get(id) || id])], ['pay', 'Any payment status', uniqOf(all.map((p) => p.pay))]], list.length, all.length, 'Search purchases…') : ''}
          ${list.length ? `<div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Date</th><th>Purchase</th><th>Supplier</th><th>Material</th><th class="r">Qty</th><th class="r">Unit price</th><th>Status</th><th class="r">Total</th><th></th></tr></thead><tbody>
            ${list.map((p) => `<tr><td class="num nowrap">${fmtDate(p.date)}</td><td class="num">${esc(p.id)}</td><td>${esc(O.supName.get(p.sid) || p.sid)}</td><td>${esc(p.name || p.mid)}${p.notes ? `<div class="small muted">${esc(p.notes)}</div>` : ''}</td><td class="r num">${n0(p.qty)}</td><td class="r num">${eM(p.price, 2)}</td><td>${oPill(p.pay)}</td><td class="r num">${eM(p.total, 2)}</td><td class="r act">${editBtn('Purchases', p.row)}</td></tr>`).join('')}
          </tbody><tfoot><tr><td colspan="7"><b>Total shown</b></td><td class="r num"><b>${eM(sumBy(list, (p) => p.total), 2)}</b></td><td></td></tr></tfoot></table></div>` : all.length ? noMatch(sc) : `<div class="muted small">${esc(O.T.Purchases?.note || 'No purchases yet.')}</div>`}</div>`;
    }
    return opsHead(b, '', 'Dashboard', '') + `<div class="grid kpis">
        ${kpi('Money out', eK(d.out), 'purchases + expenses paid')}
        ${kpi('Material purchases', eK(d.purchases), 'fabric, accessories, packaging')}
        ${kpi('Expenses paid', eK(d.expenses), 'including production costs')}
        ${kpi('Operating expenses', eK(d.opex), 'not product cost')}
        ${kpi('Gross profit', eK(d.gross), `revenue ${eK(d.revenue)}`, signCls(d.gross))}
        ${kpi('Net profit', eK(d.net), d.revenue ? `net margin ${pctOf(d.margin)}` : 'no revenue yet', signCls(d.net))}
      </div>
      <div class="plan-bar"><nav class="seg">${[['monthly', 'Monthly'], ['expenses', `Expenses · ${O.expenses.length}`], ['purchases', `Purchases · ${O.purchases.length}`]].map(([k, l]) => `<button class="${seg === k ? 'on' : ''}" data-act="ops-seg" data-id="${k}">${l}</button>`).join('')}</nav></div>${body}`;
  }

  /* ---- Partners: factories and suppliers, with what was ordered from each ---- */
  function opsPartners(b) {
    const O = opsOf(b.id); if (!O) return opsGate(b);
    const sc = 'osp', f = wfOf(sc), fl = new Map(factoryLoad(O).map((x) => [x.fid, x]));
    const bought = groupBy(O.purchases, (p) => p.sid), mats = groupBy(O.materials, (m) => m.sid);
    const sups = O.suppliers.filter((s) => (!f.type || s.type === f.type) && (!f.loc || s.loc === f.loc) && (!f.used || (f.used === 'yes') === !!bought[s.id]) && wq(sc, s.id, s.name, s.type, s.note, s.loc, s.phone));
    return opsHead(b, 'Factories', 'Factories', addBtn('Factories', 'Factory')) + `
      ${O.factories.length ? `<div class="cgrid">${O.factories.map((x) => { const L = fl.get(x.id); return `<div class="card mcard fac-card">
        <div class="flex"><span class="avatar" style="width:34px;height:34px">${initials(x.name)}</span><div class="grow"><div class="mtitle">${esc(x.name)}</div><div class="small muted">${esc([x.loc, x.type].filter(Boolean).join(' · '))}</div></div><span class="mtag">${esc(x.id)}</span>${editBtn('Factories', x.row)}</div>
        <div class="small">${esc(x.contact || '')}${x.contact && x.phone ? ' · ' : ''}${tel(x.phone)}</div>
        ${x.notes ? `<div class="mdesc">${esc(x.notes)}</div>` : ''}
        ${L ? `<div class="flex small"><span class="pill">${plural(L.orders, 'order')}</span><span class="pill">${n0(L.done)} / ${n0(L.qty)} units</span>${L.late ? `<span class="pill bad">${L.late} overdue</span>` : ''}${L.value ? `<span class="pill">${eK(L.value)} open</span>` : ''}</div>` : '<div class="small muted">No production orders.</div>'}
      </div>`; }).join('')}</div>` : `<div class="empty"><strong>No factories yet</strong>${esc(O.T.Factories?.note || '')}</div>`}
      ${opsHead(b, 'Suppliers', 'Suppliers', addBtn('Suppliers', 'Supplier')).replace('section-head ops-head', 'section-head ops-head mt')}
      <div class="card">${O.suppliers.length ? filterBar(sc, [['type', 'Any material type', uniqOf(O.suppliers.map((s) => s.type))], ['loc', 'Any location', uniqOf(O.suppliers.map((s) => s.loc))], ['used', 'Bought from or not', [['yes', 'Bought from'], ['no', 'Not yet']]]], sups.length, O.suppliers.length, 'Search suppliers, notes, phones…') : ''}
        ${sups.length ? `<div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Supplier</th><th>Type</th><th>Phone</th><th>Location</th><th>Notes</th><th class="r">Materials</th><th class="r">Bought</th><th></th></tr></thead><tbody>
          ${sups.map((s) => `<tr><td><b>${esc(s.name)}</b><div class="small muted">${esc(s.id)}</div></td><td>${esc(s.type)}</td><td class="nowrap">${tel(s.phone)}</td><td>${esc(s.loc)}</td><td class="small note">${esc(s.note)}</td>
            <td class="r num">${(mats[s.id] || []).length || ''}</td><td class="r num">${bought[s.id] ? eM(sumBy(bought[s.id], (p) => p.total)) : '<span class="muted">—</span>'}</td><td class="r act">${editBtn('Suppliers', s.row)}</td></tr>`).join('')}
        </tbody></table></div>` : O.suppliers.length ? noMatch(sc) : '<div class="muted small">No suppliers yet.</div>'}</div>`;
  }

  /* ---- plan sheet (read-only, live from Google Sheets through the connector) ---- */
  function planState(biz) {
    UI.plans = UI.plans || {};
    if (!UI.plans[biz]) UI.plans[biz] = { data: readJSON(KEY + '.plan.' + biz) };
    return UI.plans[biz];
  }
  async function loadPlan(biz, force) {
    const P = planState(biz);
    if (P.loading || (P.tried && !force)) return;
    if (Cloud.dirty || Cloud.pushing) { setTimeout(() => loadPlan(biz, force), 1200); return; } // the server reads the link from saved data
    if (!CLOUD || !Cloud.session) { P.error = 'The plan sheet is read through the Drive connection. Sign in to read it.'; return; }
    P.loading = true; P.tried = true; P.error = '';
    if (UI.tab === biz) renderContent();
    try { const d = await api('plan', { biz }); P.data = d; try { localStorage.setItem(KEY + '.plan.' + biz, JSON.stringify(d)); } catch (e) { /* too big for the local copy: keep it in memory */ } }
    catch (e) { P.error = e.message; }
    finally { P.loading = false; if (UI.tab === biz) renderContent(); }
  }
  const planSheet = (D, re) => (D?.sheets || []).find((s) => re.test(s.title));
  function tableAt(values, first) {
    const r = (values || []).findIndex((row) => String(row[0] || '').trim().toLowerCase() === first.toLowerCase());
    if (r < 0) return null;
    const head = values[r].map((h) => String(h).trim()), rows = [];
    for (let i = r + 1; i < values.length; i++) {
      const row = values[i] || [];
      if (!row.some((v) => String(v).trim())) break;
      rows.push(Object.fromEntries(head.map((h, j) => [h, String(row[j] ?? '').trim()])));
    }
    return { head, rows };
  }
  function countBlocks(values) {
    const out = [];
    (values || []).forEach((row, r) => row.forEach((v, c) => {
      if (String(row[c + 1] || '').trim() !== 'Count' || !String(v).trim()) return;
      const items = [];
      for (let i = r + 1; i < values.length; i++) {
        const lab = String((values[i] || [])[c] || '').trim(), n = String((values[i] || [])[c + 1] ?? '').replace(/,/g, '').trim();
        if (!lab || n === '' || isNaN(+n)) break;
        items.push([lab, +n]);
      }
      if (items.length) out.push({ title: String(v).trim(), items });
    }));
    return out;
  }
  const cellRight = (values, label) => { for (const row of values || []) { const i = row.findIndex((v) => String(v).trim() === label); if (i >= 0) return row.slice(i + 1).find((v) => String(v).trim()) || ''; } return ''; };
  const isClosed = (s) => /^(answered|closed|done|resolved|dropped)$/i.test(s || '');
  function planOpen(biz) {
    const D = planState(biz).data; if (!D?.sheets) return null;
    const t = tableAt(planSheet(D, /open.?items/i)?.values, 'ID'); if (!t) return null;
    const open = t.rows.filter((r) => !isClosed(r.Status));
    return { open: open.length, high: open.filter((r) => /high/i.test(r.Priority || '')).length, total: t.rows.length };
  }
  const stCls = (s) => /^(answered|done|validated|built|deployed|mapped|closed|resolved)$/i.test(s) ? 'good' : /block/i.test(s) ? 'bad' : /progress|discovery|requested|defined/i.test(s) ? 'info' : /^open$/i.test(s) ? 'warn' : '';
  const stPill = (s) => (s ? `<span class="pill ${stCls(s)}">${esc(s)}</span>` : '');
  const mTags = (s) => esc(s).replace(/\bM\d\d\b/g, (x) => `<span class="mtag">${x}</span>`);
  const PLAN_SUBS = [['summary', 'Summary'], ['models', 'Models'], ['flow', 'Decision flow'], ['open', 'Open items'], ['tabs', 'All tabs']];

  function planView(b) {
    const P = planState(b.id), D = P.data;
    const head = `<div class="section-head"><h3>${D?.name ? esc(D.name) : 'Data & models plan'}</h3><div class="tools">
      ${D?.url ? `<a class="btn" href="${esc(D.url)}" target="_blank" rel="noopener">${ic('link')} Open in Sheets</a>` : ''}
      ${b.sheet ? `<button class="btn" data-act="plan-refresh" ${P.loading ? 'disabled' : ''}>${ic('refresh')} ${P.loading ? 'Reading…' : 'Refresh'}</button>` : ''}</div></div>`;
    if (!b.sheet || D?.linked === false) return head + `<div class="card connect"><div class="hero-icon">${ic('link')}</div><h3>Link a plan sheet</h3><p class="muted">Edit this business and paste the Google Sheet link in "Plan sheet". It is read live and read-only: the app never changes it.</p><button class="btn primary" data-act="edit-biz">${ic('edit')} Edit business</button></div>`;
    if (!D?.sheets) return head + (P.error ? `<div class="card connect"><div class="hero-icon">${ic('alert')}</div><h3>Could not read the plan sheet</h3><p class="muted">${esc(P.error)}</p></div>` : `<div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Reading the plan sheet…</h3></div>`);
    const sub = UI.planSub || 'summary';
    const body = ({ summary: planSummary, models: planModels, flow: planFlow, open: planOpenItems, tabs: planTabs })[sub](D);
    return head + `<div class="plan-bar"><nav class="seg">${PLAN_SUBS.map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-act="plan-sub" data-id="${k}">${l}</button>`).join('')}</nav>
      ${P.error ? `<span class="small" style="color:var(--bad)">${esc(P.error)} · showing the last copy</span>` : ''}</div>${body}`;
  }

  function planSummary(D) {
    const v = planSheet(D, /^summary/i)?.values;
    if (!v) return '<div class="empty">This sheet has no Summary tab.</div>';
    const blocks = countBlocks(v), find = (re) => { for (const bl of blocks) { const it = bl.items.find(([l]) => re.test(l)); if (it) return it[1]; } return null; };
    const po = (() => { const t = tableAt(planSheet(D, /open.?items/i)?.values, 'ID'); return t ? t.rows.filter((r) => !isClosed(r.Status)) : null; })();
    const raw = find(/^total raw fields/i), mapped = find(/^physical mapping filled/i), days = cellRight(v, 'Calendar days remaining');
    const tiles = [
      ['Deadline', cellRight(v, 'Delivery deadline') || '—', days === '' ? '' : +days < 0 ? `${-days} days past` : `${days} days left`, days !== '' && +days < 0 ? 'warnv' : ''],
      ['Raw fields requested', raw ?? '—', mapped != null && raw ? `${mapped} mapped to tables (${Math.round(100 * mapped / raw)}%)` : '', mapped === 0 ? 'warnv' : ''],
      ['Features', find(/^total catalog rows/i) ?? '—', (() => { const p0 = find(/^tier p0$/i); return p0 != null ? `${p0} in tier P0` : ''; })(), ''],
      ['Models', find(/^models in catalog/i) ?? '—', (() => { const p = [find(/^phase p0/i), find(/^phase p1$/i), find(/^phase p2$/i)]; return p.every((x) => x != null) ? `P0 ${p[0]} · P1 ${p[1]} · P2 ${p[2]}` : ''; })(), ''],
      ['Open items', po ? po.length : find(/^open items total/i) ?? '—', po ? `${po.filter((r) => /high/i.test(r.Priority)).length} high priority open` : '', po && po.length ? 'warnv' : ''],
    ];
    return `<div class="grid kpis five">${tiles.map(([l, val, h, c]) => kpi(l, esc(String(val)), esc(h), c)).join('')}</div>
      <div class="bgrid mt">${blocks.map((bl) => { const top = /^total/i.test(bl.items[0][0]) ? bl.items[0][1] : Math.max(1, ...bl.items.map((x) => x[1])); return `<div class="card"><div class="card-head"><h3>${esc(bl.title)}</h3></div>
        ${bl.items.map(([l, n]) => `<div class="brow"><span class="bl">${esc(l)}</span><span class="bar"><i style="width:${top ? Math.min(100, 100 * n / top) : 0}%"></i></span><span class="num">${n.toLocaleString('en-US')}</span></div>`).join('')}</div>`; }).join('')}</div>`;
  }

  function planModels(D) {
    const t = tableAt(planSheet(D, /model.?catalog/i)?.values, 'Model ID');
    if (!t) return '<div class="empty">No Model_Catalog table found (header "Model ID").</div>';
    const sc = 'pm', f = wfOf(sc), phaseOf = (r) => (r.Phase || '?').slice(0, 2).toUpperCase();
    const rows = t.rows.filter((r) => (!f.phase || phaseOf(r) === f.phase) && (!f.status || (r.Status || '—') === f.status) && (!f.owner || r.Owner === f.owner)
      && (!f.stage || r['Decision-engine stage'] === f.stage) && (!f.serving || r['Serving mode'] === f.serving) && wq(sc, Object.values(r)));
    const ph = {}; t.rows.forEach((r) => { ph[phaseOf(r)] = (ph[phaseOf(r)] || 0) + 1; });
    const st = {}; t.rows.forEach((r) => { st[r.Status || '—'] = (st[r.Status || '—'] || 0) + 1; });
    return `<div class="flex wrap mb quick-pills"><span class="small muted">Phase</span>${Object.entries(ph).sort().map(([k, n]) => fpill(sc, 'phase', k, `${esc(k)} · ${n}`, `phase ${k.toLowerCase()}`)).join('')}
        <span class="sep"></span><span class="small muted">Status</span>${Object.entries(st).map(([k, n]) => fpill(sc, 'status', k, `${esc(k)} · ${n}`, stCls(k))).join('')}</div>
      ${filterBar(sc, [['phase', 'Any phase', Object.keys(ph).sort()], ['status', 'Any status', Object.keys(st)], ['stage', 'Any engine stage', uniqOf(t.rows.map((r) => r['Decision-engine stage']))], ['serving', 'Any serving mode', uniqOf(t.rows.map((r) => r['Serving mode']))], ['owner', 'Any owner', uniqOf(t.rows.map((r) => r.Owner))]], rows.length, t.rows.length, 'Search models, purpose, approach…')}
      ${rows.length ? `<div class="card"><div class="table-wrap"><table class="tbl models"><thead><tr><th>ID</th><th>Model</th><th>Engine stage</th><th>Phase</th><th>Serving</th><th>Owner</th><th>Status</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><span class="mtag">${esc(r['Model ID'])}</span></td><td><b>${esc(r.Model)}</b><div class="small muted">${esc(r.Purpose || '')}</div>${r.Approach ? `<div class="small">${esc(r.Approach)}</div>` : ''}</td>
        <td>${esc(r['Decision-engine stage'] || '')}</td><td><span class="pill phase ${(r.Phase || '').slice(0, 2).toLowerCase()}">${esc(r.Phase || '')}</span></td><td class="small">${esc(r['Serving mode'] || '')}</td><td>${esc(r.Owner || '')}</td><td>${stPill(r.Status || '')}</td></tr>`).join('')}
      </tbody></table></div></div>` : noMatch(sc)}`;
  }

  function planFlow(D) {
    const t = tableAt(planSheet(D, /decision.?flow/i)?.values, 'Step');
    if (!t) return '<div class="empty">No Decision_Flow table found (header "Step").</div>';
    const sc = 'pf', f = wfOf(sc), tags = (r) => String(r['Models / inputs'] || '').match(/\bM\d\d\b/g) || [];
    const rows = t.rows.filter((r) => (!f.model || tags(r).includes(f.model)) && wq(sc, Object.values(r)));
    return `${filterBar(sc, [['model', 'Any model', uniqOf(t.rows.flatMap(tags))]], rows.length, t.rows.length, 'Search stages, outputs, fallbacks…')}
      ${rows.length ? `<div class="flow">${rows.map((r) => `<div class="card fstep"><div class="fnum">${esc(r.Step)}</div><div class="grow">
        <div class="mtitle">${esc(r.Stage || '')}</div><div class="small">${esc(r['What happens'] || '')}</div>
        <div class="fmeta">${r['Models / inputs'] ? `<span><b>Uses</b> ${mTags(r['Models / inputs'])}</span>` : ''}${r.Output ? `<span><b>Output</b> ${esc(r.Output)}</span>` : ''}${r['Fallback if not ready'] ? `<span><b>Fallback</b> ${esc(r['Fallback if not ready'])}</span>` : ''}</div></div></div>`).join('')}</div>` : noMatch(sc)}`;
  }

  function planOpenItems(D) {
    const t = tableAt(planSheet(D, /open.?items/i)?.values, 'ID');
    if (!t) return '<div class="empty">No Open_Items table found (header "ID").</div>';
    const sc = 'po', f = wfOf(sc);
    const fromOf = (r) => String(r['Needed from'] || '').split('/').map((s) => s.trim()).filter(Boolean);
    const rows = t.rows.filter((r) => (!f.status || r.Status === f.status) && (!f.priority || r.Priority === f.priority) && (!f.from || fromOf(r).includes(f.from)) && (!f.topic || r.Topic === f.topic) && wq(sc, Object.values(r)));
    const open = t.rows.filter((r) => !isClosed(r.Status)), hi = open.filter((r) => /high/i.test(r.Priority || ''));
    return `<div class="flex wrap mb quick-pills">${fpill(sc, 'priority', 'High', `High priority · ${t.rows.filter((r) => r.Priority === 'High').length}`, 'bad')}${uniqOf(t.rows.map((r) => r.Status)).map((s) => fpill(sc, 'status', s, `${esc(s)} · ${t.rows.filter((r) => r.Status === s).length}`, stCls(s))).join('')}<span class="spacer"></span><span class="small muted">${open.length} open · ${hi.length} high priority</span></div>
      ${filterBar(sc, [['status', 'Any status', uniqOf(t.rows.map((r) => r.Status))], ['priority', 'Any priority', uniqOf(t.rows.map((r) => r.Priority))], ['from', 'Needed from: anyone', uniqOf(t.rows.flatMap(fromOf))], ['topic', 'Any topic', uniqOf(t.rows.map((r) => r.Topic))]], rows.length, t.rows.length, 'Search questions, answers…')}
      ${rows.length ? `<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Question</th><th>Needed from</th><th>Priority</th><th>Status</th><th>Answer / decision</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td class="num"><b>${esc(r.ID)}</b><div class="small muted">${esc(r.Topic || '')}</div></td><td>${esc(r.Question || '')}${r['Why it matters'] ? `<div class="small muted">${esc(r['Why it matters'])}</div>` : ''}</td>
        <td class="small">${esc(r['Needed from'] || '')}</td><td><span class="pill ${/high/i.test(r.Priority) ? 'bad' : /medium/i.test(r.Priority) ? 'warn' : ''}">${esc(r.Priority || '')}</span></td><td>${stPill(r.Status || '')}</td>
        <td class="small">${esc(r['Answer / decision'] || '')}${r['Date answered'] ? `<div class="muted">${esc(r['Date answered'])}</div>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>` : noMatch(sc)}`;
  }

  function planTabs(D) {
    const titles = D.sheets.map((s) => s.title), cur = titles.includes(UI.planTab) ? UI.planTab : titles[0];
    const s = D.sheets.find((x) => x.title === cur);
    const all = (s?.values || []).filter((r) => r.some((v) => String(v).trim()));
    const w = Math.max(1, ...all.map((r) => { let n = r.length; while (n && !String(r[n - 1]).trim()) n--; return n; }));
    // the header row: the first of the top rows that fills at least half the columns
    const hIdx = all.slice(0, 15).findIndex((r) => r.filter((v) => String(v).trim()).length >= Math.max(2, Math.ceil(w / 2)));
    const head = hIdx >= 0 ? all[hIdx].map((v) => String(v).trim()) : [];
    const sc = 'pt', f = wfOf(sc), col = head.indexOf(f.col);
    const body = all.slice(hIdx + 1);
    const rows = body.filter((r) => (col < 0 || !f.val || String(r[col] ?? '').trim() === f.val) && wq(sc, r));
    const shown = [...(hIdx >= 0 ? all.slice(0, hIdx + 1) : []), ...rows].slice(0, 400);
    return `<div class="flex wrap mb"><select class="input" data-plan="tab" aria-label="Sheet tab">${titles.map((x) => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select><span class="small muted">values as displayed in Sheets</span></div>
      ${filterBar(sc, [['col', 'Filter a column…', head.filter(Boolean)], ...(col >= 0 ? [['val', `Any ${head[col]}`, uniqOf(body.map((r) => r[col])).slice(0, 300)]] : [])], rows.length, body.length, `Search ${cur}…`)}
      <div class="card"><div class="table-wrap raw"><table class="tbl"><tbody>${shown.map((r, i) => `<tr class="${i === hIdx ? 'hrow' : ''}">${Array.from({ length: w }, (_, j) => `<td>${esc(r[j] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
      ${rows.length ? '' : noMatch(sc)}`;
  }

  /* ================= feasibility study ("sheet" on a venture): the study workbook, read live and read-only =================
     Every figure is the workbook's own, shown as the sheet displays it. Tabs are found by their (Arabic) names and
     rows by their labels, never by cell; a tab or row that is not there is simply left out. The study text is
     Arabic and shown right to left; the app's own words stay English. */
  const hasStudy = (biz) => { const b = BIZ(biz); return !!(b && b.kind !== 'job' && b.sheet && !b.ops); };
  const STUDY_SUBS = [['overview', 'Summary'], ['fs-inputs', 'Inputs'], ['fs-market', 'Market'], ['fs-model', 'Business model'], ['fs-ops', 'Operations & costs'],
    ['fs-monthly', 'Monthly model'], ['fs-annual', 'Statements'], ['fs-kpis', 'Indicators'], ['fs-brands', 'Brands'], ['fs-questions', 'Questions & checks'], ['fs-tabs', 'All tabs']];
  // the study's three scenarios: its own words, an English name, and a colour (orange, blue, teal: checked for colour blindness)
  const SCEN = [['متشائم', 'Pessimistic', 'var(--s2)'], ['متوقع', 'Expected', 'var(--s1)'], ['متفائل', 'Optimistic', 'var(--s3)']];
  const FS_TAB = { summary: /^الملخص/, inputs: /^المدخلات/, market: /^السوق/, model: /^نموذج العمل/, ops: /^التشغيل/, monthly: /^النموذج الشهري/,
    annual: /^القوائم/, kpis: /^المؤشرات/, sensMonthly: /^الحساسية\s*-/, checks: /^المراجعات/, questions: /أسئلة/, brandsOk: /^ب\s*-/, brandsCheck: /^ج\s*-/, brandsOut: /^د\s*-/, brandNotes: /^هـ\s*-/ };
  const FS_LISTS = [['ok', 'brandsOk', '100% Egyptian'], ['check', 'brandsCheck', 'Under verification'], ['out', 'brandsOut', 'Excluded'], ['notes', 'brandNotes', 'Notes']];

  const fsScen = () => (UI.fsScen == null ? 1 : UI.fsScen);
  const fsTxt = (v) => String(v ?? '').trim();
  /** a number as the sheet displays it: "-415,038" "37.5%" "-" (zero); null when it is words */
  const fnum = (v) => {
    const s = fsTxt(v).replace(/[−–]/g, '-');
    if (s === '-' || s === '—') return 0;
    if (!/^[-+]?[\d,]*\.?\d+%?$/.test(s)) return null;
    const n = parseFloat(s.replace(/,/g, ''));
    return /%$/.test(s) ? n / 100 : n;
  };
  const isNumTxt = (v) => fnum(v) != null;
  const fsK = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? `${s}${+(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e3 ? `${s}${Math.round(a / 1e3)}K` : `${s}${Math.round(a)}`; };
  const fsMoney = (v) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('en-US')}`);

  function studyState(b) {
    const P = planState(b.id), id = (/\/d\/([a-zA-Z0-9_-]{20,})/.exec(b.sheet || '') || [])[1];
    if (P.data?.url && id && !P.data.url.includes(id)) { P.data = null; P.tried = false; P.error = ''; } // the link changed: read the new study
    if (P.modelOf !== P.data) { P.model = null; P.modelOf = P.data; }
    return P;
  }
  function fsTab(D, key) { return (D?.sheets || []).find((s) => FS_TAB[key].test(fsTxt(s.title))); }
  const fsRows = (values) => (values || []).map((r) => { const x = (r || []).map(fsTxt); while (x.length && !x[x.length - 1]) x.pop(); return x; });

  /** a tab as title, note and sections: a section starts at a short one-cell row after an empty row */
  function fsSections(values) {
    const v = fsRows(values), out = { title: v[0]?.[0] || '', note: '', secs: [] };
    let i = 1;
    if (v[1] && v[1].length === 1 && v[1][0].length > 25) { out.note = v[1][0]; i = 2; }
    let cur = null, gap = true;
    for (; i < v.length; i++) {
      const r = v[i];
      if (!r.length) { gap = true; continue; }
      if (r.length === 1 && gap && r[0].length < 80 && !/^[•·-]/.test(r[0])) { cur = { head: r[0], rows: [] }; out.secs.push(cur); }
      else { if (!cur) { cur = { head: '', rows: [] }; out.secs.push(cur); } cur.rows.push(r); }
      gap = false;
    }
    return out;
  }
  const fsSec = (S0, re) => S0.secs.find((s) => re.test(s.head));
  /** the section's table: its first row is the header when it has 3+ cells and no figure in them */
  function fsTable(sec) {
    if (!sec || !sec.rows.length) return null;
    const h = sec.rows[0];
    if (h.filter(Boolean).length < 3 || h.some((c) => c && isNumTxt(c))) return null;
    return { head: h, rows: sec.rows.slice(1) };
  }
  const fsRow = (rows, label) => (rows || []).find((r) => r[0] && (r[0] === label || r[0].startsWith(label)));
  const fsVal = (T, label, sc = fsScen()) => { const r = fsRow(T?.rows, label), j = T ? T.head.indexOf(SCEN[sc][0]) : -1; return r && j >= 0 ? r[j] || '' : ''; };

  /** text with its links made clickable (the link shows its site) */
  function fsLinks(text) {
    const s = String(text ?? ''), re = /https?:\/\/[^\s<>"']+/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      const url = m[0].replace(/[).,،]+$/, '');
      let host = url; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { /* keep the raw text */ }
      out += esc(s.slice(last, m.index)) + `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" dir="ltr" title="${esc(url)}">${esc(host)}</a>`;
      last = m.index + url.length;
    }
    return out + esc(s.slice(last));
  }
  // the "type" column of the study: where a figure comes from
  const FS_KIND = [[/^مصدر/, 'good', 'Source'], [/^افتراض/, 'warn', 'Assumption'], [/^من المؤسس/, 'info', 'Founder'], [/^قرار/, 'dec', 'Decision'], [/^محسوب/, '', 'Calculated'], [/تقدير/, 'warn', 'Estimate']];
  const fsKind = (t) => { const k = FS_KIND.find(([re]) => re.test(t)); return t ? `<span class="pill ${k ? k[1] : ''}" title="${esc(k ? k[2] : t)}">${esc(t)}</span>` : ''; };
  const FS_TOT = /^(ال)?(إجمالي|مجموع)/;
  function fsCell(c, col, cls = '') {
    if (!c) return `<td class="${cls}"></td>`;
    if (/^(النوع|نوع)$/.test(col || '')) return `<td class="${cls}">${fsKind(c)}</td>`;
    if (isNumTxt(c)) { const n = fnum(c); return `<td class="num fsn ${n < 0 ? 'neg' : ''} ${cls}" dir="ltr">${esc(c === '-' ? '—' : c)}</td>`; }
    return `<td class="${c.length > 60 ? 'note' : ''} ${cls}">${fsLinks(c)}</td>`;
  }
  /** one section of a tab, as a table, a list of fields or paragraphs; filter keeps the rows it accepts */
  function fsSecHtml(sec, filter) {
    const T = fsTable(sec), sc = SCEN[fsScen()][0];
    if (T) {
      const w = Math.max(T.head.length, ...T.rows.map((r) => r.length));
      const rows = T.rows.filter((r) => !filter || filter(r, T.head));
      if (!rows.length) return '';
      const sj = SCEN.map(([ar]) => T.head.indexOf(ar)).filter((j) => j >= 0);
      const multi = (r) => sj.filter((j) => r[j]).length >= Math.min(2, sj.length);
      let row = null; const on = (j) => (T.head[j] === sc && (!row || multi(row)) ? 'sel' : '') + (FS_TOT.test(T.head[j] || '') ? ' totc' : '');
      return `<div class="table-wrap"><table class="tbl fs"><thead><tr>${Array.from({ length: w }, (_, j) => `<th class="${on(j)}">${esc(T.head[j] || '')}</th>`).join('')}</tr></thead><tbody>
        ${rows.map((r) => (r.filter(Boolean).length === 1 && r[0] && w > 2 ? `<tr class="grp"><td colspan="${w}">${esc(r[0])}</td></tr>`
          : (row = r, `<tr class="${FS_TOT.test(r[0] || '') ? 'tot' : ''}">${Array.from({ length: w }, (_, j) => fsCell(r[j] || '', T.head[j], on(j))).join('')}</tr>`))).join('')}
      </tbody></table></div>`;
    }
    const rows = sec.rows.filter((r) => !filter || filter(r, []));
    if (!rows.length) return '';
    return `<div class="fs-kv">${rows.map((r) => {
      if (r.length === 1) return /^[•·]/.test(r[0]) ? `<div class="fs-bullet">${fsLinks(r[0].replace(/^[•·]\s*/, ''))}</div>` : `<div class="fs-para">${fsLinks(r[0])}</div>`;
      const rest = r.slice(1), nums = rest.filter(Boolean).every(isNumTxt);
      return `<div class="fs-kvr"><div class="k">${esc(r[0])}</div><div class="v ${nums ? 'num' : ''}">${rest.map((c) => (!c ? '' : isNumTxt(c) ? `<b class="fsn ${fnum(c) < 0 ? 'neg' : ''}" dir="ltr">${esc(c === '-' ? '—' : c)}</b>`
        : FS_KIND.some(([re]) => re.test(c)) && c.length < 30 ? fsKind(c) : `<span>${fsLinks(c)}</span>`)).join('')}</div></div>`;
    }).join('')}</div>`;
  }
  function fsTabHtml(D, key, opts = {}) {
    const t = fsTab(D, key);
    if (!t) return `<div class="empty">This study has no such tab.</div>`;
    const S0 = fsSections(t.values), body = S0.secs.map((s) => [s, fsSecHtml(s, opts.filter)]).filter(([, h]) => h);
    return `${opts.top || ''}<div class="study" dir="rtl" lang="ar">${S0.note ? `<p class="fs-note">${fsLinks(S0.note)}</p>` : ''}
      ${body.length ? body.map(([s, h]) => `<section class="card fs-card">${s.head ? `<div class="card-head"><h3>${esc(s.head)}</h3></div>` : ''}${h}</section>`).join('') : `<div class="empty" dir="ltr">${opts.filter ? 'Nothing matches these filters.' : 'This tab is empty.'}</div>`}</div>`;
  }

  /* ---- scenario switch, gate and the study model ---- */
  const fsScenSwitch = () => `<nav class="seg fs-scen" aria-label="Scenario">${SCEN.map(([, en, c], i) => `<button class="${fsScen() === i ? 'on' : ''}" data-act="fs-scen" data-id="${i}"><i style="background:${c}"></i>${en}</button>`).join('')}</nav>`;
  function studyHead(b, extra = '') {
    const P = studyState(b), D = P.data;
    return `<div class="plan-bar">${extra}<span class="spacer"></span>${P.error && D?.sheets ? `<span class="small" style="color:var(--bad)">${esc(P.error)} · showing the last copy</span>` : ''}
      ${D?.readAt ? `<span class="small muted">read ${esc(relTime(D.readAt))}</span>` : ''}
      ${D?.url ? `<a class="btn sm" href="${esc(D.url)}" target="_blank" rel="noopener">${ic('link')} Open the study</a>` : ''}
      <button class="btn sm" data-act="plan-refresh" ${P.loading ? 'disabled' : ''}>${ic('refresh')} ${P.loading ? 'Reading…' : 'Refresh'}</button></div>`;
  }
  function studyGate(b) {
    const P = studyState(b);
    if (P.data?.linked === false) return `<div class="card connect"><div class="hero-icon">${ic('alert')}</div><h3>The connector sent no study</h3><p class="muted">Check the "Feasibility study" link in Edit business.</p><button class="btn primary" data-act="edit-biz">${ic('edit')} Edit business</button></div>`;
    if (P.error && !P.data?.sheets) return `<div class="card connect"><div class="hero-icon">${ic('alert')}</div><h3>Could not read the feasibility study</h3><p class="muted">${esc(P.error)}</p><button class="btn" data-act="plan-refresh">${ic('refresh')} Try again</button></div>`;
    return `<div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Reading the feasibility study…</h3><p class="muted">Every tab comes live from Google Sheets, read-only.</p></div>`;
  }
  function studyOf(b) {
    const P = studyState(b), D = P.data;
    if (!D?.sheets) return null;
    if (P.model) return P.model;
    const sum = fsSections(fsTab(D, 'summary')?.values);
    const M = { D, sum, key: fsTable(fsSec(sum, /النتائج الرئيسية/)), yearly: fsTable(fsSec(sum, /صافي الربح سنويًا/)), sens: fsTable(fsSec(sum, /^الحساسية/)), basis: fsSec(sum, /أسس الدراسة/) };
    // the checks tab: every check must read zero
    const chk = fsSections(fsTab(D, 'checks')?.values), ct = fsTable(chk.secs[0]);
    M.checks = ct ? ct.rows.filter((r) => r[0] && r.length > 1 && !/^إجمالي القيم/.test(r[0])).map((r) => ({ label: r[0], vals: r.slice(1), ok: r.slice(1).filter(Boolean).every((c) => fnum(c) === 0) })) : null;
    const tot = chk.secs.flatMap((s) => s.rows).find((r) => /^إجمالي القيم/.test(r[0] || ''));
    M.checksTotal = tot ? fnum(tot[1]) : null;
    M.monthly = fsMonthly(D);
    P.model = M;
    return M;
  }
  function studyChecksPill(b) {
    const P = studyState(b);
    if (P.error && !P.data) return `<span class="pill bad" title="${esc(P.error)}">${ic('alert')} Study not read</span>`;
    if (P.loading && !P.data) return `<span class="pill info">${ic('refresh')} Reading the study…</span>`;
    const M = studyOf(b); if (!M?.checks) return '';
    const bad = M.checks.filter((c) => !c.ok).length;
    return `<button class="pill ${bad ? 'bad' : 'good'} pill-btn" data-act="sub" data-id="fs-questions" title="The study's own checks (Reviews tab): every one should read zero">${ic(bad ? 'alert' : 'check')} ${bad ? `${plural(bad, 'model check')} not zero` : 'Model checks: all zero'}</button>`;
  }

  /* ---- charts: one axis each; the table beside each holds every figure ---- */
  /** grouped bars with negatives below a zero line: groups × series */
  function fsBars(groups, series, aria, half) {
    const W = half && innerWidth > 1080 ? Math.max(280, Math.round(chartW('full') / 2 - 8)) : chartW('full'), H = half ? 200 : 220, L = 50, R = 8, T = 12, B = 24;
    const all = series.flatMap((s) => s.vals.filter((v) => v != null));
    const hi = niceMax(Math.max(0, ...all) * 1.05 || 1), lo = Math.min(0, ...all) < 0 ? -niceMax(-Math.min(...all) * 1.05) : 0;
    const y = (v) => T + (H - T - B) * (hi - v) / (hi - lo), gw = (W - L - R) / groups.length;
    const bw = Math.min(26, (gw * 0.7) / series.length), gap = 2;
    // a half-way tick only on a side long enough to hold it, so labels never crowd the zero line
    const ticks = [lo, -lo >= hi * 0.6 ? lo / 2 : 0, 0, hi >= -lo * 0.6 ? hi / 2 : 0, hi].filter((v, i, a) => a.indexOf(v) === i && (v === 0 || Math.abs(v) >= (hi - lo) * 0.12));
    return `<div class="legend mb">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>
      <div class="chart" dir="ltr"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">
      ${ticks.map((v) => `<line class="gridline ${v === 0 ? 'zero' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fsK(v)}</text>`).join('')}
      ${groups.map((g, i) => {
        const x0 = L + i * gw, start = x0 + (gw - series.length * bw - (series.length - 1) * gap) / 2;
        return `${series.map((s, j) => {
          const v = s.vals[i]; if (v == null || v === 0) return '';
          const x = start + j * (bw + gap), h = Math.abs(y(v) - y(0));
          return v > 0 ? `<path d="${barPath(x, y(v), bw, h)}" fill="${s.color}"/>` : `<path d="${barPath(x, y(0), bw, h)}" transform="translate(0 ${2 * y(0) + h}) scale(1 -1)" fill="${s.color}"/>`;
        }).join('')}
          <text class="axis-text" x="${x0 + gw / 2}" y="${H - 6}" text-anchor="middle">${esc(g)}</text>
          <rect x="${x0}" y="${T}" width="${gw}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(g, series.map((s) => [s.name, fsMoney(s.vals[i]), s.color])))}"/>`;
      }).join('')}</svg></div>`;
  }
  /** lines over the months, with a hover column per month; refs: dashed reference lines (zero is always drawn) */
  function fsLines(labels, series, aria, refs = []) {
    const W = chartW('full'), H = 230, L = 54, R = 10, T = 12, B = 24, n = labels.length;
    const all = series.flatMap((s) => s.vals.filter((v) => v != null)).concat(refs.map((r) => r.v));
    const hi = niceMax(Math.max(0, ...all) * 1.05 || 1), lo = Math.min(0, ...all) < 0 ? -niceMax(-Math.min(...all) * 1.05) : 0;
    const x = (i) => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0.5), y = (v) => T + (H - T - B) * (hi - v) / (hi - lo);
    const ticks = [lo, 0, hi].concat(lo < 0 && hi > 0 ? [] : [(hi + lo) / 2]).filter((v, i, a) => a.indexOf(v) === i);
    const cw = (W - L - R) / Math.max(1, n - 1);
    const tick = (i) => { const m = /^(\d{4})-(\d{2})$/.exec(labels[i]); return m && m[2] === '07' ? `Jul ${m[1]}` : ''; };
    return `<div class="legend mb">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}${refs.map((r) => `<span><i class="dash"></i>${esc(r.label)}</span>`).join('')}</div>
      <div class="chart" dir="ltr"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">
      ${ticks.map((v) => `<line class="gridline ${v === 0 ? 'zero' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fsK(v)}</text>`).join('')}
      ${refs.map((r) => `<line class="refline" x1="${L}" x2="${W - R}" y1="${y(r.v)}" y2="${y(r.v)}"/>`).join('')}
      ${labels.map((l, i) => (tick(i) ? `<text class="axis-text" x="${x(i)}" y="${H - 6}" text-anchor="middle">${tick(i)}</text>` : '')).join('')}
      ${series.map((s) => `<path d="${s.vals.map((v, i) => (v == null ? '' : `${i && s.vals[i - 1] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
      ${labels.map((l, i) => `<g class="xcol"><line class="xh" x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}"/>${series.map((s) => (s.vals[i] == null ? '' : `<circle class="xd" cx="${x(i)}" cy="${y(s.vals[i])}" r="4" fill="${s.color}"/>`)).join('')}
        <rect x="${x(i) - cw / 2}" y="${T}" width="${cw}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(i ? `Month ${i} · ${l}` : 'Before launch', series.map((s) => [s.name, fsMoney(s.vals[i]), s.color])))}"/></g>`).join('')}
      </svg></div>`;
  }

  /* ---- Summary ---- */
  /* ---- Summary: the study's question first (does it stay within the money?), then the three scenarios side by side ---- */
  /** the study's money limits: the loss limit and all funding available (Inputs / Operations & costs) */
  function fsLimits(D) {
    const rows = [...fsRows(fsTab(D, 'inputs')?.values), ...fsRows(fsTab(D, 'ops')?.values)];
    const val = (re) => { const r = rows.find((x) => re.test(x[0] || '') && fnum(x[1]) != null); return r ? fnum(r[1]) : null; };
    const parts = rows.filter((x) => /^تمويل:/.test(x[0] || '') && fnum(x[1]) != null).reduce((s, x) => s + fnum(x[1]), 0);
    return { limit: val(/^حد الخسارة/), funding: val(/^إجمالي التمويل المتاح/) || parts || null };
  }
  /** each scenario's peak funding need on one scale, against the loss limit and all the funding there is */
  function fsFunding(M, L) {
    const K = M.key, peaks = SCEN.map((_, i) => fnum(fsVal(K, 'أقصى احتياج تمويل', i)));
    if (!peaks.some((p) => p != null)) return '';
    const top = Math.max(L.funding || 0, L.limit || 0, ...peaks.filter((p) => p != null)) * 1.08;
    const pc = (v) => `${(100 * v / top).toFixed(2)}%`;
    const mark = (v, label, cls) => (v ? `<div class="fg-mark ${cls}" style="left:${pc(v)}"><span>${label} <b class="num">${fsMoney(v)}</b></span></div>` : '');
    return `<div class="card fs-fund"><div class="card-head"><h3>Peak funding need</h3><span class="sub">The most cash in before the business pays for itself, in EGP</span></div>
      <div class="fg" dir="ltr">
        <div class="fg-scale" aria-hidden="true">${L.limit ? `<i class="z-ok" style="width:${pc(L.limit)}"></i>` : ''}${L.funding && L.limit ? `<i class="z-res" style="left:${pc(L.limit)};width:${pc(L.funding - L.limit)}"></i>` : ''}${L.funding ? `<i class="z-out" style="left:${pc(L.funding)}"></i>` : ''}
          ${mark(L.limit, 'Loss limit', 'm-limit')}${mark(L.funding, 'All funding', 'm-fund')}</div>
        ${SCEN.map(([, en, c], i) => { const p = peaks[i]; if (p == null) return ''; const when = fsVal(K, 'الشهر الذي يحدث فيه', i);
          const st = L.funding && p > L.funding ? ['bad', 'more than all the funding'] : L.limit && p > L.limit ? ['warn', 'over the loss limit'] : ['good', 'within the loss limit'];
          return `<button class="fg-row ${fsScen() === i ? 'on' : ''}" data-act="fs-scen" data-id="${i}" data-tt="${esc(ttRows(en, [['Peak funding need', fsMoney(p), c], ['Reached in month', when || '—'], ['Loss limit', fsMoney(L.limit)], ['All funding', fsMoney(L.funding)]]))}">
            <span class="fg-name">${en}</span><span class="fg-track"><i style="width:${pc(p)};background:${c}"></i></span>
            <span class="fg-val"><b class="num">${fsMoney(p)}</b><small class="${st[0]}">${ic(st[0] === 'good' ? 'check' : 'alert')} ${st[1]}</small></span></button>`; }).join('')}
      </div></div>`;
  }
  function studySummary(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const K = M.key, L = fsLimits(M.D);
    // one column per scenario: the figures a funding decision turns on, in the sheet's own words and numbers
    const cell = (label, i) => fsVal(K, label, i);
    const shown = (t) => (t === '' ? '—' : isNumTxt(t) ? `<span class="num" dir="ltr">${esc(t)}</span>` : `<span dir="rtl" lang="ar">${esc(t)}</span>`);
    const ROWS = [['Net profit, year 1', 'صافي الربح — السنة 1'], ['First month in profit', 'أول شهر نتيجته التشغيلية موجبة'], ['Payback month', 'شهر الاسترداد'],
      ['Break-even, orders a month', 'نقطة التعادل'], ['Orders a month at month 12', 'الطلبات المسلّمة شهريًا في الشهر 12'], ['NPV', 'صافي القيمة الحالية'], ['Real IRR', 'معدل العائد الداخلي'], ['Free cash, end of year 5', 'الرصيد الحر آخر السنة 5']];
    const board = K ? `<div class="fs-board">${SCEN.map(([, en, c], i) => {
      const net = cell('صافي الربح في 5 سنوات', i), nn = fnum(net);
      return `<button class="fs-sc ${fsScen() === i ? 'on' : ''}" data-act="fs-scen" data-id="${i}" style="--sc:${c}" aria-pressed="${fsScen() === i}">
        <span class="sc-name"><i></i>${en}</span>
        <span class="sc-big num ${nn < 0 ? 'neg' : ''}" dir="ltr">${esc(net || '—')}</span><span class="sc-cap">net profit over 5 years</span>
        <span class="sc-rows">${ROWS.map(([l, ar]) => { const t = cell(ar, i); return `<span class="sc-r"><span>${l}</span><b class="${(fnum(t) ?? 0) < 0 ? 'neg' : ''}">${shown(t)}</b></span>`; }).join('')}</span></button>`;
    }).join('')}</div>` : '<div class="empty">The Summary tab has no "النتائج الرئيسية" table.</div>';
    const Y = M.yearly;
    const yrs = Y ? Y.rows.filter((r) => r[0]) : [];
    const chart = Y ? fsBars(yrs.map((r, i) => `Year ${i + 1}`), SCEN.map(([ar, en, c]) => ({ name: en, color: c, vals: yrs.map((r) => fnum(r[Y.head.indexOf(ar)])) })), 'Net profit per year, three scenarios', 1) : '';
    const caseName = (t) => { const p = (t.match(/\d+(\.\d+)?%/) || [''])[0]; return /الأساس/.test(t) ? 'As planned' : /المبيعات/.test(t) ? `Sales ${p} lower` : /التكاليف/.test(t) ? `Costs ${p} higher` : t; };
    const sens = M.sens ? fsBars(M.sens.rows.filter((r) => r[0]).map((r) => caseName(r[0])),
      SCEN.map(([ar, en, c]) => ({ name: en, color: c, vals: M.sens.rows.filter((r) => r[0]).map((r) => fnum(r[M.sens.head.indexOf(ar)])) })), 'Five-year net profit if sales are lower or costs higher', 1) : '';
    const keySec = fsSec(M.sum, /النتائج الرئيسية/), ySec = fsSec(M.sum, /صافي الربح سنويًا/), sSec = fsSec(M.sum, /^الحساسية/);
    return studyHead(b, M.sum.title ? `<div class="fs-doc" dir="rtl" lang="ar" title="${esc(M.sum.note)}">${esc(M.sum.title)}</div>` : '') + `
      ${fsFunding(M, L)}
      ${board}
      <div class="fin-grid mt">
        ${chart ? `<div class="card span-6"><div class="card-head"><h3>Net profit per year</h3><span class="sub">EGP, at December 2026 prices</span></div>${chart}</div>` : ''}
        ${sens ? `<div class="card span-6"><div class="card-head"><h3>What if sales fall or costs rise</h3><button class="btn sm ghost" data-act="sub" data-id="fs-kpis">All indicators</button></div>${sens}</div>` : ''}
      </div>
      ${M.basis ? `<section class="card mt study" dir="rtl" lang="ar"><div class="card-head"><h3>${esc(M.basis.head)}</h3></div><div class="fs-basis">${fsSecHtml(M.basis)}</div></section>` : ''}
      ${keySec || ySec || sSec ? `<details class="card mt fs-more"><summary>${ic('chevron')} The study's tables, as in the sheet</summary>
        <div class="study" dir="rtl" lang="ar">${[keySec, ySec, sSec].filter(Boolean).map((s) => `<h4>${esc(s.head)}</h4>${fsSecHtml(s)}`).join('')}</div></details>` : ''}`;
  }

  /* ---- Inputs: every assumption with its type and source, filterable ---- */
  function studyInputs(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const t = fsTab(M.D, 'inputs'), S0 = fsSections(t?.values), sc = 'fsin', f = wfOf(sc);
    const rows = S0.secs.flatMap((s) => (fsTable(s) ? fsTable(s).rows : s.rows));
    const kinds = uniqOf(rows.map((r) => r[5]).filter((k) => k && k.length < 30));
    let shown = 0, total = 0;
    const filter = (r) => { if (!r[0]) return false; total++; const ok = (!f.kind || r[5] === f.kind) && wq(sc, r); if (ok) shown++; return ok; };
    // the Inputs tab has its header once at the top; every section reuses it
    const head = fsRows(t?.values).find((r) => r[0] === 'البند');
    const secs = S0.secs.filter((s) => s.head).map((s) => ({ head: s.head, rows: [head || [], ...s.rows] }));
    const body = secs.map((s) => [s, fsSecHtml(s, filter)]).filter(([, h]) => h);
    const counts = Object.fromEntries(kinds.map((k) => [k, rows.filter((r) => r[5] === k).length]));
    return studyHead(b, fsScenSwitch()) + `<div class="flex wrap mb quick-pills">${kinds.map((k) => fpill(sc, 'kind', k, `${esc(k)} · ${counts[k]}`, (FS_KIND.find(([re]) => re.test(k)) || [])[1] || '')).join('')}</div>
      ${filterBar(sc, [['kind', 'Any type', kinds]], shown, total, 'Search inputs, sources…')}
      <div class="study" dir="rtl" lang="ar">${S0.note ? `<p class="fs-note">${esc(S0.note)}</p>` : ''}${body.length ? body.map(([s, h]) => `<section class="card fs-card"><div class="card-head"><h3>${esc(s.head)}</h3></div>${h}</section>`).join('') : ''}</div>${body.length ? '' : noMatch(sc)}`;
  }

  /* ---- Business model: canvas, competitors, SWOT in four quadrants ---- */
  function studyModel(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const t = fsTab(M.D, 'model'); if (!t) return studyHead(b) + '<div class="empty">This study has no business model tab.</div>';
    const S0 = fsSections(t.values);
    const swot = S0.secs.find((s) => /SWOT/i.test(s.head)), sw = fsTable(swot);
    const quad = sw ? `<div class="fs-swot" dir="rtl" lang="ar">${sw.head.map((h, j) => `<div class="card fs-q q${j}"><div class="card-head"><h3>${esc(h)}</h3></div><ul>${sw.rows.map((r) => r[j]).filter(Boolean).map((x) => `<li>${fsLinks(x)}</li>`).join('')}</ul></div>`).join('')}</div>` : '';
    return studyHead(b) + `<div class="study" dir="rtl" lang="ar">${S0.note ? `<p class="fs-note">${esc(S0.note)}</p>` : ''}
      ${S0.secs.filter((s) => s !== swot).map((s) => `<section class="card fs-card ${/Canvas/i.test(s.head) ? 'fs-canvas' : ''}"><div class="card-head"><h3>${esc(s.head)}</h3></div>${fsSecHtml(s)}</section>`).join('')}
      ${swot ? `<div class="card-head mt"><h3>${esc(swot.head)}</h3></div>` : ''}</div>${quad}`;
  }

  /* ---- Monthly model: 60 months × 3 scenarios ---- */
  function fsMonthly(D) {
    const v = fsRows(fsTab(D, 'monthly')?.values);
    const lab = v.find((r) => r[0] === 'الشهر الميلادي');
    if (!lab) return null;
    const months = lab.slice(1), blocks = [];
    let cur = null;
    v.forEach((r) => {
      if (/^السيناريو/.test(r[0] || '') && r.length === 1) { const i = SCEN.findIndex(([ar]) => r[0].includes(ar)); cur = { i, head: r[0], rows: [] }; blocks.push(cur); return; }
      if (cur && r.length) cur.rows.push(r);
    });
    const get = (blk, label) => { const r = fsRow(blk?.rows, label); return r ? months.map((_, j) => fnum(r[j + 1])) : null; };
    return { months, blocks, get, head: v.slice(0, 6).filter((r) => r.length > 1 && r[0] !== 'الشهر الميلادي') };
  }
  function studyMonthly(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const Mo = M.monthly;
    if (!Mo) return studyHead(b) + '<div class="empty">No monthly model tab (row "الشهر الميلادي" not found).</div>';
    const si = fsScen(), blk = Mo.blocks.find((x) => x.i === si) || Mo.blocks[0];
    const cash = SCEN.map(([, en, c], i) => ({ name: en, color: c, vals: Mo.get(Mo.blocks.find((x) => x.i === i), 'الرصيد الحر التراكمي') })).filter((s) => s.vals);
    const limit = fnum((fsRow(fsRows(fsTab(M.D, 'inputs')?.values), 'حد الخسارة') || fsRow(fsRows(fsTab(M.D, 'ops')?.values), 'حد الخسارة') || [])[1]);
    const rev = Mo.get(blk, 'إجمالي الإيراد'), cost = Mo.get(blk, 'إجمالي التكاليف التشغيلية');
    const short = Mo.months.filter(Boolean).length < 61;
    const w = Mo.months.length;
    const yearOf = (j) => { const r = fsRow(Mo.head, 'السنة'); return r ? r[j + 1] : ''; };
    return studyHead(b, fsScenSwitch()) + `
      ${short ? `<div class="card fs-warn">${ic('alert')} The connector read ${Mo.months.filter(Boolean).length - 1} of the 60 months. Paste the latest Code.gs into Apps Script and deploy a new version to read them all.</div>` : ''}
      <div class="card"><div class="card-head"><h3>Cumulative free cash balance</h3><span class="sub">EGP · lowest point = peak funding need</span></div>
        ${cash.length ? fsLines(Mo.months, cash, 'Cumulative free cash balance per month, three scenarios', limit ? [{ v: -Math.abs(limit), label: `Loss limit ${fsMoney(-Math.abs(limit))}` }] : []) : '<div class="muted small">No "الرصيد الحر التراكمي" row.</div>'}</div>
      ${rev && cost ? `<div class="card mt"><div class="card-head"><h3>Revenue and operating costs · ${SCEN[si][1]}</h3><span class="sub">EGP per month, before depreciation</span></div>
        ${fsLines(Mo.months, [{ name: 'Revenue (excl. VAT)', color: 'var(--s3)', vals: rev }, { name: 'Operating costs', color: 'var(--s2)', vals: cost }], `Monthly revenue and operating costs, ${SCEN[si][1]} scenario`)}</div>` : ''}
      <div class="card mt study" dir="rtl" lang="ar"><div class="card-head"><h3>${esc(blk?.head || '')}</h3><span class="sub" dir="ltr">${w} columns · scroll sideways</span></div>
        <div class="table-wrap fs-wide"><table class="tbl fs"><thead><tr><th>البند</th>${Mo.months.map((m, j) => `<th class="num ${yearOf(j) !== yearOf(j - 1) ? 'ys' : ''}" dir="ltr">${esc(m)}</th>`).join('')}</tr></thead><tbody>
          ${(blk?.rows || []).map((r) => (r.length === 1 ? `<tr class="grp"><td>${esc(r[0])}</td><td colspan="${w}"></td></tr>`
            : `<tr><td>${esc(r[0])}</td>${Mo.months.map((_, j) => { const c = r[j + 1] || ''; return c ? `<td class="num fsn ${(fnum(c) ?? 0) < 0 ? 'neg' : ''} ${yearOf(j) !== yearOf(j - 1) ? 'ys' : ''}" dir="ltr">${esc(c === '-' ? '—' : c)}</td>` : '<td></td>'; }).join('')}</tr>`)).join('')}
        </tbody></table></div></div>`;
  }

  /* ---- Annual statements ---- */
  function studyAnnual(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const t = fsTab(M.D, 'annual'); if (!t) return studyHead(b) + '<div class="empty">This study has no annual statements tab.</div>';
    const S0 = fsSections(t.values), si = fsScen(), sec = S0.secs.find((s) => s.head.includes(SCEN[si][0])) || S0.secs[0], T = fsTable(sec);
    const yrs = T ? T.head.slice(1).filter((h) => /السنة/.test(h)) : [];
    const row = (l) => { const r = fsRow(T?.rows, l); return r ? yrs.map((_, j) => fnum(r[j + 1])) : null; };
    const series = [['إجمالي الإيراد', 'Revenue (excl. VAT)', 'var(--s3)'], ['إجمالي التكاليف التشغيلية', 'Operating costs', 'var(--s2)'], ['صافي الربح', 'Net profit', 'var(--s1)']]
      .map(([l, name, color]) => ({ name, color, vals: row(l) })).filter((s) => s.vals);
    return studyHead(b, fsScenSwitch()) + `${S0.note ? `<p class="fs-note study" dir="rtl" lang="ar">${esc(S0.note)}</p>` : ''}
      ${series.length ? `<div class="card"><div class="card-head"><h3>Revenue, operating costs and net profit · ${SCEN[si][1]}</h3><span class="sub">EGP per year</span></div>${fsBars(yrs.map((_, i) => `Year ${i + 1}`), series, `Annual revenue, costs and net profit, ${SCEN[si][1]} scenario`)}</div>` : ''}
      <div class="card mt study" dir="rtl" lang="ar"><div class="card-head"><h3>${esc(sec?.head || '')}</h3></div>${sec ? fsSecHtml(sec) : ''}</div>`;
  }

  /* ---- Indicators and sensitivity ---- */
  function studyKpis(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    return fsTabHtml(M.D, 'kpis', { top: studyHead(b, fsScenSwitch()) });
  }

  /* ---- Brands: the three brand lists of the study, one table with filters ---- */
  function studyBrands(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const lists = FS_LISTS.map(([k, key, label]) => { const v = fsRows(fsTab(M.D, key)?.values); return { k, key, label, head: v[0] || [], rows: v.slice(1).filter((r) => r.length) }; });
    const cur = lists.find((l) => l.k === UI.fsList) || lists[0];
    const seg = `<nav class="seg">${lists.map((l) => `<button class="${l === cur ? 'on' : ''}" data-act="fs-list" data-id="${l.k}">${l.label}${l.k === 'notes' ? '' : ` · ${l.rows.length}`}</button>`).join('')}</nav>`;
    if (cur.k === 'notes') return fsTabHtml(M.D, 'brandNotes', { top: studyHead(b, seg) });
    const H = cur.head, col = (re) => H.findIndex((h) => re.test(h)), sc = 'fsb' + cur.k, f = wfOf(sc);
    const cs = { sector: col(/القطاع/), prio: col(/أولوية/), size: col(/الحجم/), origin: col(/المنشأ/), status: col(/حالة/), src: col(/المصدر/) };
    const opts = (j) => (j >= 0 ? uniqOf(cur.rows.map((r) => r[j])) : []);
    const rows = cur.rows.filter((r) => ['sector', 'prio', 'size', 'origin'].every((k) => !f[k] || r[cs[k]] === f[k]) && wq(sc, r));
    const bySector = Object.entries(groupBy(cur.rows, (r) => r[cs.sector] || '—')).map(([k, rs]) => [k, rs.length]).sort((a, c) => c[1] - a[1]);
    const top = bySector[0]?.[1] || 1;
    return studyHead(b, seg) + `<div class="fin-grid">
        <div class="card span-3 study fs-sectors" dir="rtl" lang="ar"><div class="card-head"><h3>حسب القطاع</h3><span class="sub" dir="ltr">${plural(cur.rows.length, 'brand')}</span></div>
          <div class="scroll-y tall">${bySector.map(([k, n]) => `<button class="fs-hbar ${f.sector === k ? 'sel' : ''}" data-act="wf-set" data-id="${esc(sc + ':sector:' + k)}"><span>${esc(k)}</span><i style="width:${100 * n / top}%"></i><b class="num">${n}</b></button>`).join('')}</div></div>
        <div class="card span-9 fs-brands">${filterBar(sc, [['sector', 'Any sector', opts(cs.sector)], ['prio', 'Any priority', opts(cs.prio)], ['size', 'Any size', opts(cs.size)], ['origin', 'Any origin', opts(cs.origin)]], rows.length, cur.rows.length, 'Search brands, products…')}
          ${rows.length ? `<div class="table-wrap study" dir="rtl" lang="ar"><table class="tbl fs sticky"><thead><tr>${H.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>
            ${rows.slice(0, 400).map((r) => `<tr>${H.map((_, j) => (j === cs.src ? `<td class="nowrap">${fsLinks(r[j] || '')}</td>` : j === col(/العلامة/) ? `<td class="fs-bname"><b>${esc(r[j] || '')}</b></td>` : j === cs.status ? `<td class="nowrap"><span class="pill ${/موثّق/.test(r[j] || '') ? 'good' : /تحقق/.test(r[j] || '') ? 'warn' : ''}">${esc(r[j] || '')}</span></td>` : `<td class="${(r[j] || '').length <= 24 ? 'nowrap' : ''}">${esc(r[j] || '')}</td>`)).join('')}</tr>`).join('')}
          </tbody></table></div>` : noMatch(sc)}</div></div>`;
  }

  /* ---- Questions to ask before launch, and the model's own checks ---- */
  function studyQuestions(b) {
    const M = studyOf(b); if (!M) return studyGate(b);
    const bad = (M.checks || []).filter((c) => !c.ok).length;
    const checks = M.checks ? `<div class="card mt"><div class="card-head"><h3>Model checks</h3><span class="pill ${bad ? 'bad' : 'good'}">${ic(bad ? 'alert' : 'check')} ${bad ? `${bad} not zero` : `all ${M.checks.length} read zero`}</span></div>
      <p class="small muted">The study's Reviews tab: each check compares two ways of reaching the same figure, so every cell should be zero.${M.checksTotal != null ? ` Sum of all checks: <b class="num">${fsMoney(M.checksTotal)}</b>.` : ''}</p>
      <div class="table-wrap study" dir="rtl" lang="ar"><table class="tbl fs"><thead><tr><th></th><th>المراجعة</th>${SCEN.map(([ar]) => `<th class="num">${ar}</th>`).join('')}</tr></thead><tbody>
        ${M.checks.map((c) => `<tr><td>${c.ok ? `<span class="pill good">${ic('check')}</span>` : `<span class="pill bad">${ic('alert')}</span>`}</td><td>${esc(c.label)}</td>${c.vals.slice(0, 3).map((x) => `<td class="num fsn" dir="ltr">${esc(x === '-' ? '0' : x)}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div></div>` : '';
    return fsTabHtml(M.D, 'questions', { top: studyHead(b) }) + checks;
  }

  function studyTabsView(b) { const M = studyOf(b); if (!M) return studyGate(b); return studyHead(b) + `<div class="study-raw" dir="auto">${planTabs(M.D)}</div>`; }

  /** once: Mirsal and Dawa' were put on hold (14 Dec 2026); reactivating either later is kept */
  function holdOnce() {
    if (S.settings.heldOnce) return false;
    const hit = S.businesses.filter((b) => /mirsal|مرسال|dawa|دواء/i.test(`${b.name} ${b.short || ''}`));
    if (!hit.length) return false;
    hit.forEach((b) => { if (!b.hold) { b.hold = true; b.holdSince = todayISO(); audit(b.id, 'Put on hold'); } });
    S.settings.heldOnce = true;
    return true;
  }

  /** starter samples (IDs with "_seed") of a business that has its feasibility study linked: dropped, the study replaces them */
  function dropStudySamples() {
    let n = 0;
    S.businesses.filter((b) => hasStudy(b.id)).forEach((b) => {
      Object.keys(S).forEach((k) => {
        if (k === 'businesses' || !Array.isArray(S[k])) return;
        const before = S[k].length;
        S[k] = S[k].filter((x) => !(x && x.biz === b.id && /_seed/.test(String(x.id || ''))));
        n += before - S[k].length;
      });
    });
    return n;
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

  /* ================= Financial Manager: the Fin Tracking workbook, as it is =================
     Every number here is one the workbook computes (Dashboard, Monthly, Wealth) or holds (Transactions,
     Budget, Reference). Status labels, thresholds and bar colours follow the workbook's own rules. */
  const FE = window.FinEngine;
  const sar = (v, dec = 0) => `${masked() ? PV : (+v || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })} SAR`;
  const sar2 = (v) => sar(v, 2);
  const num0 = (v) => (masked() ? PV : (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }));
  const num2 = (v) => (masked() ? PV : (+v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const axK = (v, s) => (masked() && v ? '•••' : s); // chart axis amounts
  const pctf = (v) => `${Math.round((v || 0) * 100)}%`;
  const fdt = (s, o = { day: 'numeric', month: 'short' }) => (s ? new Date(s + 'T12:00:00').toLocaleDateString('en-GB', o) : '—');
  const fdtY = (s) => fdt(s, { day: 'numeric', month: 'short', year: 'numeric' });
  const periodLabel = (p) => `${fdt(p.start)} – ${fdtY(p.last)}`;
  // Dashboard!H7: Over Budget / Near Limit (≥85%) / On Track. Colours = its sparkline colours, as status tokens.
  const ST = { ok: ['good', 'On Track', 'check'], near: ['warn', 'Near Limit', 'alert'], over: ['bad', 'Over Budget', 'alert'] };
  const statusPill = (st) => `<span class="pill ${ST[st][0]}">${ic(ST[st][2])}${ST[st][1]}</span>`;
  const sign = (v) => (v < 0 ? 'neg' : 'pos'); // the workbook's red/green conditional formats
  const ttRows = (title, rows) => `<div class='tt-title'>${esc(title)}</div>` + rows.map(([k, v, c]) => `<div class='tt-row'><span>${c ? `<i style='background:${c}'></i>` : ''}${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
  const catColor = (i) => `var(--s${(i % 6) + 1})`;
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
    const per = FE.period(S.fin, UI.finPeriod || FE.periodStartOf(S.fin, t), t);
    const mon = FE.monthly(S.fin, t);
    return { t, per, mon, wl: FE.wealth(S.fin, t, mon) };
  }

  const FIN_SUBS = [['dashboard', 'Dashboard'], ['tx', 'Transactions'], ['savings', 'Savings plan'], ['wealth', 'Wealth & Zakat'], ['reference', 'Reference']];

  function financeView() {
    if (!FIN_SUBS.some(([k]) => k === UI.finSub)) UI.finSub = 'dashboard';
    const sub = UI.finSub;
    const M = finModel();
    const src = S.fin && S.fin.source;
    const showPeriod = M && (sub === 'dashboard' || sub === 'tx');
    const used = M ? M.per.used : null, alerts = M ? M.per.categories.filter((c) => c.status === 'over' && c.spent > 0).length : 0;
    const per = M?.per, F = M ? periodFacts(per, M.t) : null;
    const meter = used == null ? '' : `<div class="fs-meter ${used > 1 ? 'over' : used >= 0.85 ? 'near' : ''}">
        <div class="fs-bar" data-tt="${esc(ttRows('Budget used', [['Spent', sar2(per.spent)], ['Budget', sar2(per.budget)], ['Used', pctf(used)]]))}"><i style="width:${(Math.min(1, used) * 100).toFixed(1)}%"></i></div>
        <div class="fs-cap"><b class="num">${pctf(used)}</b> of budget used<span>${per.state === 'current' && F.left > 0 ? `${F.left} day${F.left === 1 ? '' : 's'} left in ${esc(periodLabel(per))}` : esc(periodLabel(per))}</span></div></div>`;
    const head = `<section class="card hero wh fin-wh in-world">
        <div class="wh-art">${wealthArt()}</div>
        <div class="wh-id">
          <span class="wh-logo">${ic('wallet')}</span>
          <div class="wh-text">
            <div class="wh-kicker">Personal finance · SAR</div>
            <h2 class="wh-name">Financial Manager</h2>
            <div class="tagline">Budget, spending, savings and wealth</div>
          </div>
        </div>
        ${M ? `<div class="fin-statement">
          <div class="fs-item"><span>Spent</span><b class="num">${sar2(per.spent)}</b></div>
          <div class="fs-item"><span>Budget</span><b class="num">${sar(per.budget)}</b></div>
          <div class="fs-item"><span>Remaining</span><b class="num ${per.remaining < 0 ? 'neg' : ''}">${sar2(per.remaining)}</b></div>
          <div class="fs-item"><span>Income</span><b class="num">${sar(per.income)}</b></div>
          ${meter}
        </div>` : ''}
          <div class="hero-meta">
            ${M ? `<span class="pill ${alerts ? 'bad' : 'good'}">${ic(alerts ? 'alert' : 'check')} ${alerts ? `${alerts} ${alerts === 1 ? 'category' : 'categories'} over budget` : 'All categories within budget'}</span>
            ${showPeriod ? '' : `<span class="pill">${ic('clock')} ${periodLabel(M.per)}</span>`}` : ''}
          </div>
        <div class="hero-actions">
          ${showPeriod ? periodSwitch(M.per) : ''}
          ${src ? `<a class="btn" href="${esc(src.url)}" target="_blank" rel="noopener" title="Open ${esc(src.name)} · last read ${esc(new Date(src.importedAt).toLocaleString('en-GB'))}">${ic('file')} Open sheet</a>` : ''}
          ${S.fin ? `<button class="btn ${UI.finLoading ? 'busy' : ''}" data-act="fin-refresh" title="Re-read the sheet from Drive" ${UI.finLoading ? 'disabled' : ''}>${ic('refresh')} ${UI.finLoading ? 'Reading…' : 'Refresh'}</button>` : ''}
        </div>
      </section>
      <nav class="subtabs">${FIN_SUBS.map(([k, l]) => `<button class="subtab ${sub === k ? 'active' : ''}" data-act="fin-sub" data-id="${k}">${l}${k === 'tx' && M ? `<span class="c">${M.per.tx.length}</span>` : ''}</button>`).join('')}</nav>`;
    if (!M) return head + finConnect();
    return head + ({ dashboard: finDashboard, tx: finTx, savings: finSavings, wealth: finWealth, reference: finReference })[sub](M);
  }

  function finRange() {
    const f = S.fin, t = todayISO();
    const first = f.ref.settlement ? FE.addDays(f.ref.settlement, 1) : (f.tx.map((x) => x.date).sort()[0] || t);
    const last = f.ref.planEnd && f.ref.planEnd > t ? f.ref.planEnd : t;
    return { min: FE.periodStartOf(f, first), max: FE.periodStartOf(f, last) };
  }
  function periodSwitch(p) {
    const rg = finRange();
    return `<div class="period-switch" role="group" aria-label="Budget month (Dashboard period start)">
      <button class="icon-btn" data-act="fin-period" data-dir="-1" aria-label="Previous month" ${p.start <= rg.min ? 'disabled' : ''}>${ic('chevron')}</button>
      <button class="period-label num" data-act="fin-period" data-dir="0" title="Back to the current month">${periodLabel(p)}${p.state === 'current' ? '' : `<span class="pill ${p.state === 'future' ? 'info' : ''}">${p.state === 'future' ? 'upcoming' : 'closed'}</span>`}</button>
      <button class="icon-btn flip" data-act="fin-period" data-dir="1" aria-label="Next month" ${p.start >= rg.max ? 'disabled' : ''}>${ic('chevron')}</button></div>`;
  }

  function finConnect() {
    return Cloud.finError ? `<div class="card connect">
      <div class="hero-icon" style="background:var(--warn)">${ic('alert')}</div>
      <h3>Fin Tracking isn't connected yet</h3>
      <p class="muted">${esc(Cloud.finError)}</p>
      <button class="btn primary" data-act="fin-refresh">${ic('refresh')} Try again</button>
    </div>` : `<div class="card connect"><div class="hero-icon">${ic('cloud')}</div><h3>Reading Fin Tracking from Drive…</h3></div>`;
  }

  /** plain arithmetic on the period's rows: days, spend per day, largest items */
  function periodFacts(per, t) {
    const exp = per.tx.filter((x) => x.type === 'Expense');
    const elapsed = per.state === 'future' ? 0 : per.state === 'closed' ? per.days : FE.diffDays(per.start, t) + 1;
    const days = [];
    for (let i = 0; i < per.days; i++) {
      const day = FE.addDays(per.start, i), list = exp.filter((x) => x.date === day);
      const refunds = per.tx.filter((x) => x.type === 'Refund' && x.date === day).reduce((s, x) => s + x.amount, 0);
      // spent that day the way the sheet nets it: Expense − Refund
      days.push({ day, spent: list.reduce((s, x) => s + x.amount, 0) - refunds, refunds, count: list.length, past: i < elapsed });
    }
    const top = days.slice().sort((a, b) => b.spent - a.spent)[0];
    const big = exp.slice().sort((a, b) => b.amount - a.amount)[0];
    return { exp, days, elapsed, left: per.days - elapsed, avg: elapsed ? per.spent / elapsed : 0, active: days.filter((d) => d.spent > 0).length, top: top && top.spent ? top : null, big };
  }

  /* a horizontal bar: track = 100%, fill capped at 100% */
  const bar = (frac, color, tt) => `<div class="fbar" ${tt ? `data-tt="${esc(tt)}"` : ''}><i style="width:${clamp(frac, 0, 1) * 100}%;background:${color}"></i></div>`;
  const stColor = (st) => `var(--${ST[st][0]})`;

  /* ---------- Dashboard sheet ---------- */
  function finDashboard(M) {
    const { per } = M, F = periodFacts(per, M.t);
    const plannedNow = per.categories.reduce((s, c) => s + c.planned, 0);
    const kp = (label, value, hint, cls = '') => `<div class="card kpi ${cls}"><div class="label">${label}</div><div class="value num">${value}</div><div class="hint">${hint}</div></div>`;
    return `
      <div class="grid kpis fin-kpis">
        ${kp('Total Income', sar(per.income), 'this period')}
        ${kp('Total Budget', sar(per.budget), plannedNow ? `incl. ${sar(plannedNow)} planned extras` : `${per.categories.length} categories`)}
        ${kp('Total Spent This Period', sar2(per.spent), F.elapsed ? `${sar(F.avg)}/day avg · ${F.exp.length} expenses` : `${F.exp.length} expenses`)}
        ${kp('Net Balance', sar2(per.net), 'income − spent', sign(per.net))}
        ${kp('Budget Remaining', sar2(per.remaining), per.state === 'current' && F.left > 0 ? `${sar(Math.max(0, per.remaining) / F.left)}/day for ${F.left} days left` : 'budget − spent', sign(per.remaining))}
        <div class="card kpi"><div class="label">Overall % Used</div><div class="value num">${pctf(per.used)}</div>${bar(per.used, 'var(--accent)')}</div>
      </div>
      <div class="fin-grid mt">
        <div class="card span-8">${categoryTable(per)}</div>
        <div class="card span-4 donut-card">${spentDonut(per)}</div>
        <div class="card span-12">${dailyChart(per, F)}</div>
        <div class="card span-6">${sourceTable(per)}</div>
        <div class="card span-6">${subTable(per)}</div>
      </div>`;
  }

  // Dashboard B6:H13 + the "Monthly Budget vs. Actual Spending" chart, in one table
  function categoryTable(per) {
    const cats = per.categories;
    return `<div class="card-head"><h3>Budget by category</h3><span class="sub">monthly budget vs spent this period</span></div>
      <div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Category</th><th class="w-bar">Spent of budget</th><th class="r">Budget</th><th class="r">Spent</th><th class="r">Remaining</th><th class="r">% Used</th><th>Status</th></tr></thead><tbody>
      ${cats.map((c, i) => `<tr>
        <td><span class="dot" style="background:${catColor(i)}"></span>${esc(c.name)}${c.planned ? `<span class="small muted"> +${num0(c.planned)} planned</span>` : ''}</td>
        <td class="w-bar">${bar(c.budget ? c.spent / c.budget : c.spent > 0 ? 1 : 0, stColor(c.status), ttRows(c.name, [['Budget', sar2(c.budget)], ['Spent', sar2(c.spent)], ['Remaining', sar2(c.remaining)], ['Transactions', String(c.count)]]))}</td>
        <td class="r num">${num0(c.budget)}</td><td class="r num">${num2(c.spent)}</td>
        <td class="r num ${c.remaining < 0 ? 'neg' : ''}">${num2(c.remaining)}</td>
        <td class="r num">${pctf(c.pct)}</td><td>${statusPill(c.status)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td><b>Total</b></td><td class="w-bar">${bar(per.used, 'var(--accent)')}</td><td class="r num"><b>${num0(per.budget)}</b></td><td class="r num"><b>${num2(per.spent)}</b></td><td class="r num ${per.remaining < 0 ? 'neg' : ''}"><b>${num2(per.remaining)}</b></td><td class="r num"><b>${pctf(per.used)}</b></td><td></td></tr></tfoot></table></div>`;
  }

  // Spending per day: one bar per day of the budget month, with the average and the even budget line
  function dailyChart(per, F) {
    const W = chartW('full'), H = innerWidth <= 720 ? 150 : 140, L = 40, R = 12, T = 12, B = 20, n = F.days.length;
    const even = per.budget / per.days;
    const max = niceMax(Math.max(even, ...F.days.map((d) => d.spent), 1) * 1.08);
    const bw = (W - L - R) / n, y = (v) => T + (H - T - B) * (1 - v / max);
    const step = W < 520 ? 7 : W < 900 ? 4 : 2;
    return `<div class="card-head"><h3>Spending per day</h3>
        <div class="legend"><span><i style="background:var(--accent)"></i>Spent</span><span><i class="dash"></i>Even budget ${sar(even)}/day</span>${F.elapsed ? `<span><i class="dash avg"></i>Average ${sar(F.avg)}/day</span>` : ''}${F.top ? `<span class="muted">Highest: ${fdt(F.top.day)} · ${sar2(F.top.spent)}</span>` : ''}</div></div>
      <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending per day this budget month">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${axK(v, v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'K' : Math.round(v))}</text>`).join('')}
      ${F.days.map((d, i) => {
        const h = d.spent > 0 ? Math.max(2, y(0) - y(d.spent)) : 0, x = L + i * bw + bw * 0.18, w = Math.max(2, bw * 0.64);
        return `${h ? `<path d="M${x},${y(0)}v${-(h - 4)}q0,-4 4,-4h${w - 8}q4,0 4,4v${h - 4}z" fill="var(--accent)"/>` : ''}
          ${i % step === 0 || i === n - 1 ? `<text class="axis-text" x="${x + w / 2}" y="${H - 5}" text-anchor="middle">${fdt(d.day)}</text>` : ''}
          <rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(fdt(d.day, { weekday: 'short', day: 'numeric', month: 'short' }), [['Spent', sar2(d.spent)], ['Expenses', String(d.count)], ...(d.refunds ? [['Refunds', '−' + sar2(d.refunds)]] : [])]))}"/>`;
      }).join('')}
      <line x1="${L}" x2="${W - R}" y1="${y(even)}" y2="${y(even)}" stroke="var(--text-muted)" stroke-dasharray="4 4"/>
      ${F.elapsed ? `<line x1="${L}" x2="${L + F.elapsed * bw}" y1="${y(F.avg)}" y2="${y(F.avg)}" stroke="var(--s2)" stroke-width="1.5" stroke-dasharray="2 3"/>` : ''}
      ${per.state === 'current' ? `<line x1="${L + F.elapsed * bw}" x2="${L + F.elapsed * bw}" y1="${T}" y2="${y(0)}" stroke="var(--border-strong)"/><text class="axis-text" x="${L + F.elapsed * bw + 4}" y="${T + 8}">today</text>` : ''}
      </svg></div>`;
  }

  // the "Spent This Period" doughnut
  function spentDonut(per) {
    const cats = per.categories.map((c, i) => ({ ...c, color: catColor(i) }));
    const total = per.spent, R = 62, r = 42, C = 76;
    let a0 = -Math.PI / 2;
    const arcs = total > 0 ? cats.filter((c) => c.spent > 0).map((c) => {
      const a1 = a0 + (c.spent / total) * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, rad) => `${(C + rad * Math.cos(a)).toFixed(2)},${(C + rad * Math.sin(a)).toFixed(2)}`;
      const d = a1 - a0 >= Math.PI * 2 - 1e-6
        ? `M${C - R},${C}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0M${C - r},${C}a${r},${r} 0 1,1 ${2 * r},0a${r},${r} 0 1,1 ${-2 * r},0`
        : `M${p(a0, R)}A${R},${R} 0 ${large} 1 ${p(a1, R)}L${p(a1, r)}A${r},${r} 0 ${large} 0 ${p(a0, r)}Z`;
      a0 = a1;
      return `<path d="${d}" fill="${c.color}" stroke="var(--surface-1)" stroke-width="2" data-tt="${esc(ttRows(c.name, [['Spent', sar2(c.spent)], ['Share', pctf(c.spent / total)]]))}"/>`;
    }).join('') : `<circle cx="${C}" cy="${C}" r="${(R + r) / 2}" fill="none" stroke="var(--surface-3)" stroke-width="${R - r}"/>`;
    return `<div class="card-head"><h3>Spent this period</h3><span class="sub">by category</span></div>
      <div class="donut-wrap">
        <div class="donut"><svg viewBox="0 0 ${2 * C} ${2 * C}" role="img" aria-label="Spent this period by category">${arcs}</svg>
          <div class="donut-c"><b class="num">${num0(total)}</b><span>SAR spent</span></div></div>
        <div class="donut-legend">${cats.map((c) => `<div class="${c.spent ? '' : 'muted'}"><i style="background:${c.color}"></i><span>${esc(c.name)}</span><b class="num">${num0(c.spent)}</b><em class="num">${total ? pctf(c.spent / total) : '—'}</em></div>`).join('')}</div>
      </div>`;
  }

  // Dashboard B15:H20 + the "Income vs. Spending by Source" chart
  function sourceTable(per) {
    const S2 = per.sources, ti = S2.reduce((s, x) => s + x.income, 0), ts = S2.reduce((s, x) => s + x.spent, 0);
    const tt = S2.reduce((s, x) => s + x.transfers, 0), tb = S2.reduce((s, x) => s + x.balance, 0);
    // Dashboard!H16: spent ÷ income, red if spent > income, amber at ≥85%, green otherwise
    const svi = (x) => { const f = x.income === 0 ? (x.spent > 0 ? 1 : 0) : x.spent / x.income; const c = x.spent > x.income ? 'bad' : x.spent >= 0.85 * x.income && x.spent > 0 ? 'warn' : 'good'; return bar(f, `var(--${c})`, ttRows(x.name, [['Income', sar2(x.income)], ['Spent', sar2(x.spent)], ['Spent vs income', x.income ? pctf(x.spent / x.income) : '—']])); };
    return `<div class="card-head"><h3>Accounts</h3><span class="sub">income &amp; spending this period · balance all time</span></div>
      <div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Source</th><th class="r">Income</th><th class="r">Spent</th><th class="r">Transfers</th><th class="r">Balance</th><th class="r">% of Income</th><th class="w-bar">Spent vs income</th></tr></thead><tbody>
      ${S2.map((x) => `<tr><td>${esc(x.name)}</td><td class="r num">${num2(x.income)}</td><td class="r num">${num2(x.spent)}</td><td class="r num ${x.transfers < 0 ? 'neg' : ''}">${x.transfers ? (x.transfers > 0 ? '+' : '') + num2(x.transfers) : '—'}</td><td class="r num ${sign(x.balance)}"><b>${num2(x.balance)}</b></td><td class="r num">${pctf(x.share)}</td><td class="w-bar">${svi(x)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td><b>Total</b></td><td class="r num"><b>${num2(ti)}</b></td><td class="r num"><b>${num2(ts)}</b></td><td class="r num">${tt ? num2(tt) : '—'}</td><td class="r num"><b>${num2(tb)}</b></td><td class="r num">${ti ? '100%' : '0%'}</td><td></td></tr></tfoot></table></div>`;
  }

  // Dashboard B22:F43
  function subTable(per) {
    const all = per.subs, used = all.filter((s) => s.spent).sort((a, b) => b.spent - a.spent);
    const list = UI.subsAll ? all : used;
    const ci = (name) => per.categories.findIndex((c) => c.name === name);
    return `<div class="card-head"><h3>Subcategories</h3><button class="btn sm ghost" data-act="subs-all">${UI.subsAll ? `Only with spending (${used.length})` : `Show all ${all.length}`}</button></div>
      <div class="table-wrap scroll-y"><table class="tbl ftbl sticky"><thead><tr><th>Subcategory</th><th>Category</th><th class="r">Spent</th><th class="r">% of Total</th><th class="w-bar">Share</th></tr></thead><tbody>
      ${list.length ? list.map((s) => `<tr class="${s.spent ? '' : 'future'}"><td>${esc(s.name)}</td><td><span class="dot" style="background:${catColor(Math.max(0, ci(s.category)))}"></span>${esc(s.category)}</td><td class="r num">${num2(s.spent)}</td><td class="r num">${pctf(s.share)}</td><td class="w-bar">${bar(s.share, 'var(--accent)')}</td></tr>`).join('') : '<tr><td colspan="5" class="muted">No spending this period.</td></tr>'}
      </tbody></table></div>`;
  }

  /* ---------- Transactions sheet ---------- */
  function finTx(M) {
    const f = UI.ftx, fin = S.fin;
    let rows = (f.scope === 'all' ? fin.tx : M.per.tx).slice();
    if (f.type) rows = rows.filter((t) => t.type === f.type);
    if (f.source) rows = rows.filter((t) => t.source === f.source || t.to === f.source);
    if (f.category) rows = rows.filter((t) => t.category === f.category);
    if (f.sub) rows = rows.filter((t) => t.sub === f.sub);
    if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((t) => [t.note, t.category, t.sub, t.source, t.to, String(t.amount)].some((v) => (v || '').toLowerCase().includes(q))); }
    rows.sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row);
    UI.ftxRows = rows;
    const total = (type) => rows.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
    const opt = (k, list, label) => `<select class="input" data-ftx="${k}" aria-label="${label}"><option value="">${label}</option>${list.map((v) => `<option ${f[k] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
    const subs = fin.subcats.filter((s) => !f.category || s.category === f.category).map((s) => s.name);
    const ci = (name) => fin.categories.findIndex((c) => c.name === name);
    return `<div class="card tx-card">
        <div class="tx-tools">
          <input class="input" data-ftx="q" type="search" placeholder="Search notes, amounts…" value="${esc(f.q)}">
          <select class="input" data-ftx="scope" aria-label="Range"><option value="">This period</option><option value="all" ${f.scope === 'all' ? 'selected' : ''}>All time</option></select>
          ${opt('type', ['Income', 'Expense', 'Refund', 'Transfer'], 'All types')}
          ${opt('source', fin.sources, 'All sources')}
          ${opt('category', fin.categories.map((c) => c.name), 'All categories')}
          ${opt('sub', subs, 'All subcategories')}
          <button class="btn" data-act="ftx-csv" title="Export these rows">${ic('down')}<span class="lbl">CSV</span></button>
        </div>
        ${f.scope !== 'all' ? (() => { const F = periodFacts(M.per, M.t); return `<div class="tx-facts">
          <div><span>Expenses</span><b class="num">${F.exp.length}</b></div>
          <div><span>Days with spending</span><b class="num">${F.active} / ${F.elapsed || 0}</b></div>
          <div><span>Average per day</span><b class="num">${sar(F.avg)}</b></div>
          <div><span>Highest day</span><b class="num">${F.top ? `${sar2(F.top.spent)}` : '—'}</b><em>${F.top ? fdt(F.top.day) : ''}</em></div>
          <div><span>Largest expense</span><b class="num">${F.big ? sar2(F.big.amount) : '—'}</b><em dir="auto">${F.big ? esc(F.big.note || F.big.sub) : ''}</em></div>
        </div>`; })() : ''}
        <div class="tx-sum">
          <span class="pill">${rows.length} rows</span>
          <span class="pill ty-income">+${sar2(total('Income'))} income</span>
          <span class="pill ty-expense">−${sar2(total('Expense'))} expense</span>
          ${total('Refund') ? `<span class="pill ty-refund">↩ ${sar2(total('Refund'))} refund</span>` : ''}
          ${total('Transfer') ? `<span class="pill ty-transfer">⇄ ${sar2(total('Transfer'))} transfer</span>` : ''}
        </div>
        <div class="table-wrap tx-scroll"><table class="tbl ftbl sticky"><thead><tr><th>Date</th><th>Type</th><th>Source</th><th>Category</th><th>Subcategory</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>
        ${rows.length ? rows.map((t) => `<tr class="txr ty-${esc(t.type.toLowerCase())}">
            <td class="num nowrap">${fdt(t.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
            <td><span class="pill ty-${esc(t.type.toLowerCase())}">${esc(t.type)}</span></td>
            <td class="nowrap">${esc(t.source)}${t.type === 'Transfer' ? ` → ${t.to ? esc(t.to) : '—'}` : ''}</td>
            <td class="nowrap">${t.category ? `<span class="dot" style="background:${catColor(Math.max(0, ci(t.category)))}"></span>${esc(t.category)}` : '<span class="muted">—</span>'}</td>
            <td class="nowrap">${t.sub ? esc(t.sub) : '<span class="muted">—</span>'}</td>
            <td class="note" dir="auto">${esc(t.note)}</td>
            <td class="r num amount nowrap ty-${esc(t.type.toLowerCase())}">${t.type === 'Income' || t.type === 'Refund' ? '+' : t.type === 'Expense' ? '−' : '⇄ '}${num2(t.amount)}</td></tr>`).join('') : '<tr><td colspan="7" class="muted">No transactions match.</td></tr>'}
        </tbody></table></div>
        <div class="small muted tx-foot">Add or edit transactions in the Fin Tracking sheet. The app picks them up within a minute, or press Refresh.</div>
      </div>`;
  }

  /* ---------- Savings plan: the Monthly sheet + Wealth "Savings Plan vs Actual" ---------- */
  function finSavings(M) {
    const { mon, wl } = M, T = mon.totals, last = mon.rows[mon.rows.length - 1], pl = wl.plan;
    const kp = (label, value, hint, cls = '') => `<div class="card kpi ${cls}"><div class="label">${label}</div><div class="value num">${value}</div><div class="hint">${hint}</div></div>`;
    const cell = (v, cls = '') => (v == null ? '<td class="r"></td>' : `<td class="r num ${cls}">${num2(v)}</td>`);
    return `
      <div class="grid kpis fin-kpis">
        ${kp('SAR Actual (account balances)', sar2(pl.actual), `plan to date ${sar2(pl.toDate)}`)}
        ${kp('Gap (Actual − Plan to date)', `${pl.gap >= 0 ? '+' : ''}${sar2(pl.gap)}`, pl.gap >= 0 ? 'ahead of plan' : 'behind plan', sign(pl.gap))}
        ${kp('SAR Plan at plan end date', sar2(pl.atEnd), last ? `by ${fdtY(last.last)}` : '')}
        ${kp('SAR Actual + Gold', sar2(pl.actualPlusGold), `gold if sold ${sar2(pl.gold)}`)}
        ${kp('Saved so far', sar2(T.saved), 'income − spent, months started', sign(T.saved))}
        ${kp('Opening balances', sar2(mon.opening), `settled on ${fdtY(S.fin.ref.settlement)}`)}
      </div>
      <div class="card mt">
        <div class="card-head"><h3>SAR plan vs SAR actual (cumulative)</h3><div class="legend"><span><i style="background:var(--s2)"></i>Plan</span><span><i style="background:var(--s1)"></i>Actual</span></div></div>
        ${planChart(mon)}
      </div>
      <div class="card mt">
        <div class="table-wrap"><table class="tbl ftbl"><thead><tr><th>Period start</th><th class="r">Expected Income</th><th class="r">Income Received</th><th class="r">Budget</th><th class="r">Spent</th><th class="r">Budget Variance</th><th class="r">Saved</th><th>Status</th><th class="r">Planned Saving</th><th class="r">SAR Plan (cum.)</th><th class="r">SAR Actual (cum.)</th></tr></thead><tbody>
        ${mon.rows.map((r) => `<tr class="${r.current ? 'current' : r.started ? '' : 'future'}">
          <td class="nowrap">${fdt(r.start)} – ${fdt(r.last)}${r.current ? ' <span class="pill info">now</span>' : ''}</td>
          ${cell(r.expected)}${cell(r.income)}${cell(r.budget)}${cell(r.spent)}
          ${cell(r.variance, r.variance == null ? '' : sign(r.variance))}${cell(r.saved, r.saved == null ? '' : sign(r.saved))}
          <td>${r.status ? `<span class="pill ${r.status === 'Under budget' ? 'good' : 'bad'}">${ic(r.status === 'Under budget' ? 'check' : 'alert')}${r.status}</span>` : ''}</td>
          ${cell(r.plannedSaving)}${cell(r.planCum)}${cell(r.actualCum)}</tr>`).join('')}
        </tbody><tfoot><tr><td><b>Total</b></td>${cell(T.expected)}${cell(T.income)}${cell(T.budget)}${cell(T.spent)}${cell(T.variance, sign(T.variance))}${cell(T.saved, sign(T.saved))}<td></td>${cell(T.plannedSaving)}<td></td><td></td></tr>
        <tr><td colspan="3" class="muted">Opening balances (settled on the settlement date)</td><td class="r num" colspan="1">${num2(mon.opening)}</td><td colspan="7"></td></tr></tfoot></table></div>
      </div>`;
  }

  function planChart(mon) {
    const rows = mon.rows; if (!rows.length) return '<div class="empty">No plan months.</div>';
    const W = chartW('full'), H = innerWidth <= 720 ? 170 : 180, L = 44, R = 16, T = 16, B = 22, n = rows.length;
    const max = niceMax(Math.max(...rows.map((r) => Math.max(r.planCum, r.actualCum || 0))) * 1.05);
    const x = (i) => L + ((W - L - R) * (i + 0.5)) / n, y = (v) => T + (H - T - B) * (1 - v / max);
    const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const plan = rows.map((r, i) => [i, r.planCum]);
    const act = rows.map((r, i) => [i, r.actualCum]).filter((p) => p[1] != null);
    // x labels: month + year ("Nov 26"), every Nth month so they never overlap (≈52px each)
    const need = (n * 52) / (W - L - R), step = [1, 2, 3, 4, 6, 12, 24].find((s) => s >= need) || Math.ceil(need);
    const xLabel = (s) => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    const dot = n > 24 ? 2.5 : 4, sw = n > 24 ? 1.5 : 2; // smaller dots when the plan has many months
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative SAR plan against actual">
      ${[0, max / 2, max].map((v) => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-text" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${axK(v, v ? Math.round(v / 1000) + 'K' : '0')}</text>`).join('')}
      ${rows.map((r, i) => (i % step === 0 ? `<text class="axis-text" x="${x(i)}" y="${H - 5}" text-anchor="middle">${xLabel(r.start)}</text>` : '')).join('')}
      <path d="${path(plan)}" stroke="var(--s2)" stroke-width="2" fill="none"/>
      ${plan.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="${dot}" fill="var(--s2)" stroke="var(--surface-1)" stroke-width="${sw}"/>`).join('')}
      ${act.length ? `<path d="${path(act)}" stroke="var(--s1)" stroke-width="2" fill="none"/>${act.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="${dot + 0.5}" fill="var(--s1)" stroke="var(--surface-1)" stroke-width="${sw}"/>`).join('')}
        <text class="axis-text" x="${x(act[act.length - 1][0])}" y="${y(act[act.length - 1][1]) - 10}" text-anchor="middle" style="fill:var(--s1);font-weight:600">${sar(act[act.length - 1][1])}</text>` : ''}
      <text class="axis-text" x="${x(n - 1)}" y="${y(plan[n - 1][1]) - 10}" text-anchor="end">${sar(plan[n - 1][1])}</text>
      ${rows.map((r, i) => `<rect x="${L + ((W - L - R) * i) / n}" y="${T}" width="${(W - L - R) / n}" height="${H - T - B}" fill="transparent" data-tt="${esc(ttRows(`${fdt(r.start)} – ${fdtY(r.last)}`, [['SAR plan', sar2(r.planCum), 'var(--s2)'], ...(r.actualCum != null ? [['SAR actual', sar2(r.actualCum), 'var(--s1)']] : [['SAR actual', 'not started']])]))}"/>`).join('')}
      </svg></div>`;
  }

  /* ---------- Wealth sheet ---------- */
  function finWealth(M) {
    const { wl } = M, r = S.fin.ref, z = wl.zakat, pl = wl.plan;
    const row = (label, amount, value, cls = '') => `<div class="krow ${cls}"><span>${label}</span><em class="num">${amount}</em><b class="num">${value}</b></div>`;
    const kv = (label, value, cls = '') => `<div class="krow two ${cls}"><span>${label}</span><b class="num">${value}</b></div>`;
    const comp = wl.items.filter((x) => !x.gold).concat([{ key: 'gold', label: 'Gold (if sold)', value: wl.gold }]).filter((x) => x.value > 0);
    const unitFmt = (x) => (x.unit === 'g' ? `${num2(x.amount)} g` : `${num2(x.amount)} ${x.unit}`);
    const tot = Math.max(1, wl.total);
    return `<div class="fin-grid">
      <div class="card span-4">
        <div class="card-head"><h3>Wealth</h3><span class="sub">value in SAR</span></div>
        <div class="big num">${sar2(wl.total)}<small>Total wealth I own (zakatable)</small></div>
        <div class="wstack" role="img" aria-label="Wealth by item">${comp.map((x, i) => `<i style="width:${(x.value / tot) * 100}%;background:var(--s${i + 1})" data-tt="${esc(ttRows(x.label, [['Value', sar2(x.value)], ['Share', pctf(x.value / tot)]]))}"></i>`).join('')}</div>
        <div class="legend mb">${comp.map((x, i) => `<span><i style="background:var(--s${i + 1})"></i>${esc(x.label)}</span>`).join('')}</div>
        <div class="klist">
          ${wl.items.map((x) => row(esc(x.label), unitFmt(x), num2(x.value))).join('')}
          ${row(`Total gold if sold (after ${(r.goldLoss * 100).toFixed(1)}% loss)`, '', num2(wl.gold), 'sum')}
          ${row('Total wealth I own (zakatable)', '', num2(wl.total), 'sum strong')}
          ${wl.owed.map((o) => row(`Owed to me: ${esc(o.name)} <span class="muted">(not in zakat)</span>`, `${num2(o.amount)} ${o.currency}`, num2(o.value))).join('')}
          ${row('Total including money owed to me', '', num2(wl.totalWithOwed), 'sum')}
        </div>
      </div>
      <div class="card span-4">
        <div class="card-head"><h3>Zakat</h3><span class="pill ${z.reached ? 'good' : ''}">${ic(z.reached ? 'check' : 'info')}Nisab reached? ${z.reached ? 'Yes' : 'No'}</span></div>
        <div class="big num">${sar2(z.amount)}<small>Zakat amount (2.5%)${z.due ? ` · due ${fdtY(z.due)}` : ''}</small></div>
        ${z.due ? `<div class="hawl">${bar(z.progress, 'var(--accent)')}<div class="small muted"><span>${fdtY(z.start)}</span><span>${z.daysLeft} days remaining</span><span>${fdtY(z.due)}</span></div></div>` : ''}
        <div class="klist">
          ${kv('Silver nisab (grams)', `${num0(z.nisabGrams)} g`)}
          ${kv('Nisab value (EGP)', `${num2(z.nisabEGP)} EGP`)}
          ${kv('Nisab value (SAR)', `${num2(z.nisabSAR)} SAR`)}
          ${kv('Hawl start (Gregorian)', fdtY(z.start))}
          ${kv('Hawl start (Hijri)', esc(z.hijri || '—'))}
          ${kv('Zakat due date (approx.)', fdtY(z.due))}
          ${kv('Days remaining', z.daysLeft == null ? '—' : `${z.daysLeft} days`)}
          ${kv('Set aside per month until due', `${num2(z.perMonth)} SAR`, 'strong')}
        </div>
      </div>
      <div class="card span-4">
        <div class="card-head"><h3>Savings plan vs actual</h3><span class="sub">SAR</span></div>
        <div class="big num ${sign(pl.gap)}">${pl.gap >= 0 ? '+' : ''}${sar2(pl.gap)}<small>Gap (actual − plan to date)</small></div>
        <div class="vs">${bar(pl.toDate ? pl.actual / Math.max(pl.actual, pl.toDate) : 0, 'var(--s1)', ttRows('SAR actual', [['', sar2(pl.actual)]]))}${bar(pl.toDate ? pl.toDate / Math.max(pl.actual, pl.toDate) : 0, 'var(--s2)', ttRows('SAR plan to date', [['', sar2(pl.toDate)]]))}
          <div class="legend"><span><i style="background:var(--s1)"></i>Actual</span><span><i style="background:var(--s2)"></i>Plan to date</span></div></div>
        <div class="klist">
          ${kv('SAR Plan at plan end date', num2(pl.atEnd))}
          ${kv('SAR Plan to date (current period)', num2(pl.toDate))}
          ${kv('SAR Actual (account balances)', num2(pl.actual))}
          ${kv('Gap (Actual − Plan to date)', num2(pl.gap), sign(pl.gap) + ' strong')}
          ${kv('GOLD Actual (if sold)', num2(pl.gold))}
          ${kv('SAR Actual + Gold', num2(pl.actualPlusGold), 'strong')}
        </div>
      </div>
    </div>`;
  }

  /* ---------- Reference + Budget sheets ---------- */
  function finReference() {
    const f = S.fin;
    const val = (x) => (x.kind === 'date' ? fdtY(x.value) : x.kind === 'pct' ? `${(x.value * 100).toFixed(1)}%` : x.kind === 'number' ? (masked() ? PV : (+x.value).toLocaleString('en-US', { maximumFractionDigits: 2 })) : esc(x.value));
    const secs = (f.reference || []).filter((s) => s.rows.length);
    const refCards = secs.length ? secs.map((s) => `<div class="card">
        <div class="card-head"><h3>${esc(s.title && !/^reference/i.test(s.title) ? s.title : 'Rates & settings')}</h3></div>
        <div class="klist">${s.rows.map((x) => `<div class="krow two" ${x.note ? `data-tt="${esc(`<div class='tt-title'>${esc(x.label)}</div>${esc(x.note)}`)}"` : ''}><span>${esc(x.label)}${x.note ? ` <span class="note-dot">${ic('info')}</span>` : ''}</span><b class="num">${val(x)}</b></div>`).join('')}</div>
      </div>`).join('') : `<div class="card"><div class="empty"><strong>Reference not available yet</strong>Paste the latest FinEngine.gs into Apps Script and deploy a new version.</div></div>`;
    const totalBudget = f.categories.reduce((s, c) => s + c.budget, 0);
    const byCat = f.categories.map((c, i) => ({ c, i, subs: f.subcats.filter((s) => s.category === c.name) }));
    return `<div class="ref-grid">
      ${refCards}
      <div class="card">
        <div class="card-head"><h3>Budget</h3><span class="sub">monthly, by category</span></div>
        <div class="klist">${byCat.map(({ c, i, subs }) => `<div class="krow two"><span><span class="dot" style="background:${catColor(i)}"></span>${esc(c.name)}<div class="small muted">${subs.map((s) => esc(s.name)).join(' · ')}</div></span><b class="num">${num0(c.budget)}</b></div>`).join('')}
          <div class="krow two sum strong"><span>Total</span><b class="num">${num0(totalBudget)}</b></div></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Planned budgets</h3><span class="sub">extra budget for a period</span></div>
        ${f.planned.length ? `<div class="klist">${f.planned.map((p) => `<div class="krow two"><span>${esc(p.item)}<div class="small muted">${esc(p.category)} · ${fdtY(p.from)} → ${p.to ? fdtY(p.to) : 'open'}</div></span><b class="num">${num0(p.amount)}/mo</b></div>`).join('')}</div>` : '<div class="empty small">None in the Budget sheet.</div>'}
        <div class="card-head mt"><h3>Sources</h3></div>
        <div class="chips">${f.sources.map((s) => `<span class="pill">${esc(s)}</span>`).join('')}</div>
      </div>
    </div>`;
  }

  function exportFinCSV() {
    const q = csvCell;
    const head = ['date', 'type', 'source', 'to_source', 'category', 'subcategory', 'amount_sar', 'note'];
    const lines = (UI.ftxRows || []).map((t) => [t.date, t.type, t.source, t.to, t.category, t.sub, t.amount, t.note].map(q).join(','));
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
      if (fd.type === 'textarea') ctl = `<textarea class="input${fd.tall ? ' tall' : ''}" name="${fd.k}">${esc(val)}</textarea>`;
      else if (fd.type === 'select') ctl = `<select class="input" name="${fd.k}">${fd.options.map(([o, l]) => `<option value="${esc(o)}" ${String(val) === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      else if (fd.type === 'logo') {
        const u = safeLogo(val), tile = [v.logoBg, v.wb].find((c) => /^#[0-9a-f]{3,8}$/i.test(c || '')) || '#fff';
        ctl = `<div class="logo-field"><span class="logo-prev" style="background:${tile}">${u ? `<img src="${u}" alt="">` : '<span class="muted small">No logo</span>'}</span>
          <input type="hidden" name="${fd.k}" value="${esc(u)}">
          <div class="logo-tools"><label class="btn sm">${ic('plus')} Upload<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-logo-file hidden></label>
            <label class="small logo-key"><input type="checkbox" data-logo-key checked> Make a white background transparent</label>
            <button type="button" class="btn sm ghost" data-logo-remove ${u ? '' : 'hidden'}>${ic('trash')} Remove</button></div></div>`;
      }
      else if (fd.type === 'files') {
        const row = (f = {}) => `<div class="of-row"><input class="input" data-of-name placeholder="Name, e.g. Ons v1.1" value="${esc(f.name || '')}" autocomplete="off"><input class="input" data-of-url placeholder="Google Sheets link" value="${esc(f.url || '')}" autocomplete="off"><button type="button" class="icon-btn" data-act="of-del" title="Remove" aria-label="Remove">${ic('trash')}</button></div>`;
        const files = opsFiles(v);
        ctl = `<div class="of-list" data-of-list>${(files.length ? files : [{}]).map(row).join('')}</div><template data-of-tpl>${row()}</template>
          <button type="button" class="btn sm" data-act="of-add">${ic('plus')} Add sheet</button>`;
      }
      else if (fd.type === 'multi') ctl = fd.options.length ? `<div class="multi">${fd.options.map(([o, l]) => `<label><input type="checkbox" name="${fd.k}" value="${esc(o)}" ${(val || []).includes(o) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>` : `<div class="small muted">${esc(fd.empty || 'No other actions in this business yet.')}</div>`;
      else ctl = `<input class="input" name="${fd.k}" type="${fd.type || 'text'}" value="${esc(val)}" ${fd.type === 'number' ? 'step="any"' : ''} ${fd.list ? `list="dl-${fd.k}"` : ''} autocomplete="off">${fd.list ? `<datalist id="dl-${fd.k}">${fd.list.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
      return `<div class="field ${fd.full ? 'full' : ''}"><label>${esc(fd.label)}${fd.req ? ' *' : ''}</label>${ctl}${fd.help ? `<div class="help">${esc(fd.help)}</div>` : ''}</div>`;
    };
    const editing = !!item;
    $('#modal-root').innerHTML = `<div class="overlay" data-act="close-modal-bg"><form class="modal" id="modal-form" novalidate>
      <div class="modal-head"><h3>${editing ? 'Edit' : 'New'} ${sc.label.toLowerCase()}${type !== 'txn' && type !== 'settings' && type !== 'biz' ? ` <span class="muted small">· ${esc(BIZ(biz)?.name)}</span>` : ''}</h3><button type="button" class="icon-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button></div>
      <div class="modal-body">${fields.map(fieldHtml).join('')}</div>
      <div class="modal-foot">${editing && sc.coll && type !== 'biz' ? `<button type="button" class="btn danger left" data-act="del" data-type="${type}" data-id="${esc(item.id)}">${ic('trash')} Delete</button>` : ''}
        <button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">${editing ? 'Save' : 'Create'}</button></div>
    </form></div>`;
    const form = $('#modal-form');
    setTimeout(() => form.querySelector('input:not([type=checkbox]),textarea,select')?.focus(), 20);
    const lf = form.querySelector('[data-logo-file]');
    if (lf) {
      const hid = form.elements.logo, prev = form.querySelector('.logo-prev'), rm = form.querySelector('[data-logo-remove]');
      const show = (u) => { hid.value = u; prev.innerHTML = u ? `<img src="${u}" alt="">` : '<span class="muted small">No logo</span>'; rm.hidden = !u; };
      lf.addEventListener('change', async () => {
        const f = lf.files[0]; lf.value = ''; if (!f) return;
        try { show(await logoData(f, form.querySelector('[data-logo-key]').checked)); } catch (e) { toast(e.message, true); }
      });
      rm.addEventListener('click', () => show(''));
      const tint = () => { prev.style.background = [form.elements.logoBg?.value.trim(), form.elements.wb?.value.trim()].find((c) => /^#[0-9a-f]{3,8}$/i.test(c || '')) || '#fff'; };
      form.elements.wb?.addEventListener('input', tint); form.elements.logoBg?.addEventListener('input', tint);
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {};
      for (const fd of fields) {
        if (fd.type === 'multi') data[fd.k] = $$(`input[name="${fd.k}"]:checked`, form).map((x) => x.value);
        else if (fd.type === 'files') {
          const rows = $$('.of-row', form).map((r) => ({ name: $('[data-of-name]', r).value.trim(), url: $('[data-of-url]', r).value.trim() })).filter((f) => f.url || f.name);
          const bad = rows.find((f) => !sheetId(f.url));
          if (bad) { toast(`${bad.name || bad.url || 'A row'}: paste the full Google Sheets link`, true); return; }
          const list = opsFiles({ opsFiles: rows });
          const cur = sheetId(item?.ops), keep = list.find((f) => f.id === cur) || list[0];
          data.opsFiles = list.map(({ name, url }) => ({ name, url })); data.ops = keep ? keep.url : '';
        }
        else { const el = form.elements[fd.k]; let val = el ? el.value.trim() : ''; if (fd.type === 'number' || fd.k === 'likelihood' || fd.k === 'impact') val = val === '' ? 0 : +val; data[fd.k] = val; }
        if (fd.req && (fd.type === 'number' ? !data[fd.k] : data[fd.k] === '')) {
          form.elements[fd.k]?.focus(); form.elements[fd.k]?.classList.add('err'); toast(`${fd.label} is required`, true); return;
        }
      }
      saveForm(type, item, biz, data);
      closeModal();
    });
  }

  /**
   * An uploaded logo as a data URL: an SVG as it is; a picture scaled to at most 256 px and, if asked, with its
   * white made transparent (inside letters too); near-white edge pixels keep their colour, partly transparent,
   * so outlines stay smooth.
   */
  async function logoData(file, keyWhite) {
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) throw new Error('Use a PNG, JPG, WebP or SVG image.');
    if (file.size > 2e6) throw new Error('That image is over 2 MB: use a smaller one.');
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Could not read the file.')); r.readAsDataURL(file); });
    if (file.type === 'image/svg+xml') { if (url.length > 400000 || !safeLogo(url)) throw new Error('That SVG cannot be used as a logo.'); return url; }
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
    if (keyWhite) {
      const img = x.getImageData(0, 0, w, h), d = img.data, LO = 200, HI = 245;
      for (let o = 0; o < d.length; o += 4) {
        const m = Math.min(d[o], d[o + 1], d[o + 2]); if (m < LO) continue;
        const a = m >= HI ? 0 : (HI - m) / (HI - LO);
        if (a > 0) for (let ch = 0; ch < 3; ch++) d[o + ch] = clamp(Math.round((d[o + ch] - 255 * (1 - a)) / a), 0, 255); // the colour without the white mixed in
        d[o + 3] = Math.round(d[o + 3] * a);
      }
      x.putImageData(img, 0, 0);
    }
    return c.toDataURL('image/png');
  }

  function defaultsFor(type, biz) {
    const t = todayISO();
    if (type === 'settings') return { theme: themePref(), dayHours: S.settings.dayHours, baseCurrency: S.settings.baseCurrency, fxSAR: S.settings.fx.SAR, fxUSD: S.settings.fx.USD };
    return ({
      milestone: { status: 'planned', owner: 'Me', due: addDays(t, 30) },
      action: { priority: 'P2', status: 'todo', owner: 'Me', estimate: 30, deps: [] },
      decision: { status: 'pending', impact: 'medium', date: t, owner: 'Me' },
      log: { date: t, minutes: 30 },
      dep: { type: 'external', status: 'waiting', expected: addDays(t, 14) },
      risk: { likelihood: 3, impact: 3, status: 'open', owner: 'Me' },
      meeting: { date: t, kind: 'Meeting', attendees: of('people', biz).filter((p) => p.name === 'Me').map((p) => p.id) },
      question: { status: 'open', raised: t },
      note: { kind: 'context', date: t },
      person: isWorkBiz(biz) ? { side: 'client' } : {},
      txn: { date: t, biz, type: 'expense', currency: 'EGP' },
    })[type] || {};
  }

  function saveForm(type, item, biz, data) {
    if (type === 'settings') {
      if (data.theme && data.theme !== themePref()) setTheme(data.theme);
      S.settings.dayHours = data.dayHours || 8; S.settings.baseCurrency = data.baseCurrency;
      S.settings.fx.SAR = data.fxSAR || S.settings.fx.SAR; S.settings.fx.USD = data.fxUSD || S.settings.fx.USD;
      return commit('', 'Settings updated');
    }
    const sc = SCHEMA[type];
    if (type === 'biz') { const was = item.sheet; Object.assign(item, data); if (was !== item.sheet && UI.plans?.[item.id]) { UI.plans[item.id] = { data: null }; localStorage.removeItem(KEY + '.plan.' + item.id); }
      if (UI.mons?.[item.id]) { UI.mons[item.id] = { data: null }; localStorage.removeItem(KEY + '.mon.' + item.id); }
      if (UI.stores?.[item.id] && UI.stores[item.id].link !== item.store) UI.stores[item.id] = null;
      if (UI.ops?.[item.id] && UI.ops[item.id].link !== item.ops) { UI.ops[item.id] = null; localStorage.removeItem(KEY + '.ops.' + item.id); }
      if (UI.coll?.[item.id] && UI.coll[item.id].link !== item.collections) { UI.coll[item.id] = null; localStorage.removeItem(KEY + '.coll.' + item.id); }
      return commit(item.id, `Business details updated`); }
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
      case 'pin': UI.pinned = !UI.pinned; localStorage.setItem(KEY + '.pin', UI.pinned ? '1' : '0'); $('.app').classList.remove('sb-peek', 'sb-open'); render(); break;
      case 'tab': $('.app').classList.remove('sb-open', 'sb-peek'); UI.tab = id; UI.filter = { owner: '', milestone: '' }; localStorage.setItem(KEY + '.tab', id); render(); $('#content').scrollTop = 0; break;
      case 'sub': UI.sub[UI.tab] = id; renderContent(); $('.subtab.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); break;
      case 'add': { const d = {}; if (t.dataset.ms) d.milestoneId = t.dataset.ms; if (t.dataset.meeting) d.meetingId = t.dataset.meeting; if (t.dataset.side) d.side = t.dataset.side; openForm(type, null, d); break; }
      case 'acc': {
        const p = S.people.find((x) => x.id === id); if (!p) break;
        const k = t.dataset.k, v = ACC_NEXT[p['acc_' + k] || ''];
        p['acc_' + k] = v;
        commit(p.biz, `Access · ${p.name} · ${(ACC.find((x) => x[0] === k) || [k, k])[1]}: ${ACC_ST[v][1]}`);
        break;
      }
      case 'plan-sub': UI.planSub = id; renderContent(); break;
      case 'plan-refresh': loadPlan(UI.tab, true); break;
      case 'fs-scen': UI.fsScen = +id; renderContent(); break;
      case 'fs-list': UI.fsList = id; renderContent(); break;
      case 'mon-refresh': loadMonitor(UI.tab, true); break;
      case 'mon-checks': monChecks(UI.tab); break;
      case 'store-refresh': if (isStored(UI.tab)) loadStore(UI.tab, true); if (hasOps(UI.tab)) loadOps(UI.tab, true); break;
      case 'ops-track': openForm('action', null, { title: t.dataset.title || '', notes: t.dataset.notes || '', priority: 'P1' }); break;
      case 'ops-seg': UI.opsSeg = id; renderContent(); break;
      case 'coll-season': UI.collSeason = Object.assign(UI.collSeason || {}, { [UI.tab]: id }); UI.collSz = ''; renderContent(); break;
      case 'coll-group': UI.collG = id; renderContent(); break;
      case 'coll-size': UI.collSz = UI.collSz === id ? '' : id; renderContent(); break;
      case 'coll-open': collOpen(UI.tab, id); break;
      case 'coll-step': collStep(+id); break;
      case 'coll-refresh': loadColl(UI.tab, true); renderContent(); break;
      case 'ops-checks': opsChecks(UI.tab); break;
      case 'ops-add': opsForm(UI.tab, t.dataset.tab, 0, t.dataset.pre ? JSON.parse(t.dataset.pre) : {}); break;
      case 'ops-edit': opsForm(UI.tab, t.dataset.tab, +t.dataset.row); break;
      case 'ops-receive': opsForm(UI.tab, 'Production', +t.dataset.row, { 'Qty Completed': +t.dataset.qty, Status: 'Completed' }); break;
      case 'store-checks': storeChecks(UI.tab); break;
      case 'store-retry': storeState(UI.tab).werror = ''; writeStore(UI.tab); break;
      case 'mon-retry': monState(UI.tab).werror = ''; writeMon(UI.tab); break;
      case 'wf-clear': UI.wf[id] = {}; wfSave(); renderContent(); break;
      case 'wf-set': { const [sc, k, ...v] = id.split(':'), f = wfOf(sc), val = v.join(':'); f[k] = f[k] === val ? '' : val; if (k === 'col') delete f.val; wfSave(); renderContent(); break; }
      case 'edit': { const item = S[SCHEMA[type].coll].find((x) => x.id === id); if (item) openForm(type, item); break; }
      case 'edit-biz': openForm('biz', BIZ(UI.tab)); break;
      case 'held-toggle': UI.heldOpen = !(UI.heldOpen || isHeld(UI.tab)); localStorage.setItem(KEY + '.heldOpen', UI.heldOpen ? '1' : '0'); renderSidebar(); break;
      case 'hold': {
        const b = BIZ(UI.tab); if (!b) break;
        const was = { hold: b.hold, holdSince: b.holdSince };
        if (b.hold) { delete b.hold; delete b.holdSince; } else { b.hold = true; b.holdSince = todayISO(); }
        commit(b.id, b.hold ? 'Put on hold' : 'Reactivated');
        toast(`${b.short || b.name} ${b.hold ? 'is on hold' : 'is active again'}`, false, () => { Object.assign(b, was); if (!was.hold) { delete b.hold; delete b.holdSince; } save(); render(); });
        break;
      }
      case 'settings': $('.app').classList.remove('sb-open'); openForm('settings'); break;
      case 'close-modal': case 'close-modal-bg': closeModal(); break;
      case 'of-add': { const l = $('[data-of-list]'), tp = $('[data-of-tpl]'); if (l && tp) { l.insertAdjacentHTML('beforeend', tp.innerHTML); $('.of-row:last-child [data-of-name]', l)?.focus(); } break; }
      case 'of-del': { const r = t.closest('.of-row'), l = r?.parentElement; r?.remove(); if (l && !l.children.length) $('[data-act="of-add"]')?.click(); break; }
      case 'del': {
        const sc = SCHEMA[type], arr = S[sc.coll], i = arr.findIndex((x) => x.id === id);
        if (i < 0) break;
        const snap = JSON.stringify(S), rec = arr[i];
        arr.splice(i, 1);
        if (type === 'milestone') S.actions.forEach((a) => { if (a.milestoneId === id) a.milestoneId = ''; });
        if (type === 'action') S.actions.forEach((a) => { a.deps = (a.deps || []).filter((d) => d !== id); });
        if (type === 'meeting') ['actions', 'decisions', 'questions'].forEach((c) => S[c].forEach((x) => { if (x.meetingId === id) x.meetingId = ''; }));
        if (type === 'person') S.meetings.forEach((x) => { x.attendees = (x.attendees || []).filter((a) => a !== id); });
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
      case 'theme': { const i = THEMES.findIndex(([k]) => k === themePref()); setTheme(THEMES[(i + 1) % 3][0]); toast(`Theme: ${THEMES[(i + 1) % 3][1]}`); break; }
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
      case 'fin-refresh': finRefresh(); break;
      case 'subs-all': UI.subsAll = !UI.subsAll; renderContent(); break;
      case 'ftx-csv': exportFinCSV(); break;
      case 'signout': signOut(); break;
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.filter) { UI.filter[t.dataset.filter] = t.value; renderContent(); }
    if (t.dataset.fin) { UI.fin[t.dataset.fin] = t.value; renderContent(); }
    if (t.dataset.plan === 'tab') { UI.planTab = t.value; const pt = wfOf('pt'); delete pt.col; delete pt.val; wfSave(); renderContent(); }
    if (t.dataset.wf) { const [sc, k] = t.dataset.wf.split(':'); const f = wfOf(sc); f[k] = t.value; if (k === 'col') delete f.val; wfSave(); renderContent(); }
    if (t.dataset.ftx && t.dataset.ftx !== 'q') { UI.ftx[t.dataset.ftx] = t.value; if (t.dataset.ftx === 'category') UI.ftx.sub = ''; renderContent(); }
    if (t.dataset.opsFile) { opsSwitch(t.dataset.opsFile, t.value); return; }
    if (t.id === 'timer-biz') { S.timer.biz = t.value; save(); }
    if (t.id === 'import-file' && t.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try { const data = JSON.parse(r.result); if (!data.businesses) throw new Error('Not a BPU backup'); const snap = JSON.stringify(S), fin = S.fin; S = migrate(data); S.fin = fin; save(); render(); toast('Backup imported', false, () => { S = JSON.parse(snap); save(); render(); }); }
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

  let wqT = 0;
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.wq) {
      const sc = t.dataset.wq; clearTimeout(wqT);
      wqT = setTimeout(() => {
        const el = $(`[data-wq="${sc}"]`); if (!el) return;
        wfOf(sc).q = el.value; wfSave();
        const pos = el.selectionStart; renderContent();
        const n = $(`[data-wq="${sc}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
      }, 160);
      return;
    }
    if (t.dataset.ftx !== 'q') return;
    // the whole transaction table re-renders: wait for a pause in typing
    clearTimeout(wqT);
    wqT = setTimeout(() => {
      const el = $('[data-ftx="q"]'); if (!el) return;
      UI.ftx.q = el.value;
      const pos = el.selectionStart;
      renderContent();
      const n = $('[data-ftx="q"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    }, 160);
  });

  let resizeT, lastW = innerWidth;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 30) { lastW = innerWidth; renderContent(); } }, 150); });

  // keep data fresh: poll the connector on focus and every minute while visible
  window.addEventListener('focus', () => { if (Date.now() - Cloud.lastSync > 15000) syncNow(); });
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Cloud.dirty) push(); });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); $('.app').classList.remove('sb-open'); }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && $('.lb')) { e.preventDefault(); collStep(e.key === 'ArrowRight' ? 1 : -1); }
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

  /* ---------------- private mode ----------------
     H (or the eye in the top bar) hides every amount; press and hold the eye to peek. */
  function dressMasks(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.includes(PV) && !n.parentElement.closest('svg') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const hits = []; while (tw.nextNode()) hits.push(tw.currentNode);
    hits.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.nodeValue.split(PV).forEach((part, i, all) => {
        if (i < all.length - 1) part = part.replace(/[+−-]\s*$/, ''); // a sign would tell gain from loss
        if (i) { const m = document.createElement('span'); m.className = 'pv-mask'; m.textContent = PV; m.setAttribute('aria-label', 'hidden amount'); frag.append(m); }
        if (part) frag.append(part);
      });
      n.replaceWith(frag);
    });
  }
  function setPrivate(on) {
    if (UI.priv === on) return;
    UI.priv = on; UI.peek = false;
    localStorage.setItem(KEY + '.private', on ? '1' : '0');
    const main = $('.main'), sweep = document.createElement('div');
    sweep.className = `pv-sweep ${on ? 'close' : 'open'}`; main?.appendChild(sweep);
    sweep.innerHTML = `<span class="pv-seal">${ic(on ? 'eyeoff' : 'eye')}</span>`;
    setTimeout(() => { render(); $('.app').classList.toggle('private', on); }, 300);
    setTimeout(() => sweep.remove(), 900);
    toast(on ? 'Private mode on: amounts hidden' : 'Amounts visible');
  }
  function setPeek(on) { if (!UI.priv || UI.peek === on) return; UI.peek = on; $('.app').classList.toggle('peeking', on); renderContent(); }
  (() => {
    let hold = 0, peeked = false;
    const end = () => { clearTimeout(hold); hold = 0; if (UI.peek) setPeek(false); };
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('#pv-btn') || !UI.priv) return;
      peeked = false; hold = setTimeout(() => { peeked = true; setPeek(true); }, 350);
    });
    ['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, end));
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('#pv-btn')) return;
      if (peeked) { peeked = false; return; }
      setPrivate(!UI.priv);
    });
    document.addEventListener('keydown', (e) => {
      if ((e.key !== 'h' && e.key !== 'H') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (UI.tab !== 'finance' || e.target.closest?.('input, textarea, select, [contenteditable]') || document.body.classList.contains('signed-out')) return;
      e.preventDefault(); setPrivate(!UI.priv);
    });
    // leaving the page with amounts showing? they are hidden again by the time you come back
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && UI.peek) setPeek(false); });
    $('.app').classList.toggle('private', UI.priv);
  })();

  /* tooltip — any element with data-tt */
  // data-tt holds markup that was escaped when it was built (esc / ttRows); it is parsed only when the target changes
  const tip = $('#tooltip');
  let tipFor = null;
  document.addEventListener('mousemove', (e) => {
    const t = e.target.closest?.('[data-tt]');
    if (!t) { if (tipFor) { tip.classList.remove('show'); tipFor = null; } return; }
    if (t !== tipFor || !tip.classList.contains('show')) { tip.innerHTML = t.dataset.tt; tip.classList.add('show'); tipFor = t; }
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  /* files */
  // one CSV cell, quoted; text that a spreadsheet would run as a formula (= + - @) is kept as text
  const csvCell = (v) => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  function download(name, text, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportCSV() {
    const q = csvCell;
    const head = ['date', 'business', 'type', 'category', 'amount', 'currency', `amount_${S.settings.baseCurrency}`, 'note'];
    const lines = S.txns.slice().sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, BIZ(t.biz)?.name, t.type, t.category, t.amount, t.currency, toBase(t.amount, t.currency).toFixed(2), t.note].map(q).join(','));
    download(`bpu-transactions-${todayISO()}.csv`, '﻿' + [head.join(','), ...lines].join('\n'), 'text/csv');
  }

  bindSidebarPeek();
  if (!CLOUD) showSignIn('');
  else if (Cloud.session) { render(); bootstrap(); }
  else showSignIn();
})();
