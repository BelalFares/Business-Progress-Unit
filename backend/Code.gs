/**
 * Belal T. Fares · Command center: the connector (Google Apps Script).
 *
 * Bound to the "Command Center Data" Google Sheet. The web app (GitHub Pages) talks only to this.
 *  - Finance: reads the Fin Tracking Google Sheet READ-ONLY and returns its data plus computed stats.
 *    No code path writes to it, and storeWrite_ refuses it by ID. FinEngine.gs (a copy of
 *    docs/js/fin-engine.js) does the maths.
 *  - Linked sheets: a business can link a "plan sheet" (technical plan) and a "monitoring sheet" (the master
 *    copy of its meetings, actions, people...). The plan sheet is read READ-ONLY; the monitoring sheet is read
 *    like the others, and storeWrite_ writes the app's changes back into its own tabs (MON_TABS), row by row.
 *  - Business sheet ("store"): a business can link its own sheet as the master copy of its records. It is
 *    read like the others, and the app writes its changes back row by row (matched on the ID in column A).
 *  - Operations sheet ("ops": sales, products, production, stock, purchases, expenses...): read like the
 *    others; opsWrite_ writes single rows of its tables, and only their input cells. A column that holds the
 *    same formula in most rows is automatic and is never written, so the sheet's own formulas do the maths.
 *    These two are the only sheets the script ever writes to besides this one.
 *  - Collections folder ("collections"): a Drive folder with one folder per season, each holding photo folders
 *    (Boys, Girls, Unisex…) and a sheet of the models. Listed and read only; a photo is sent only if it is inside it.
 *  - For every linked sheet only the link saved on that business in State is used, never a link sent by the browser.
 *  - Businesses: milestones, actions, decisions, logs... are stored as JSON in this sheet's State tab.
 *  - Access: only emails listed in the Access tab can sign in. Google sign-in is verified on the
 *    server, then the browser gets a session that expires (Settings → "Session hours").
 *
 * Setup and deployment: see SETUP.md (kept locally, not in the repo).
 */

const APP_NAME = 'Belal T. Fares · Command center';
const TAB = { access: 'Access', settings: 'Settings', state: 'State', log: 'Log' };
const SET = { fin: 'Fin Tracking sheet', client: 'Google client ID', hours: 'Session hours' };
const CHUNK = 40000;              // characters per State cell (a cell holds at most 50,000)
const CHUNK_TAG = 'json:';        // stored in front of every chunk so Sheets never reads it as a number, date or formula
const MAX_STATE = 3 * 1024 * 1024; // refuse saves above ~3 MB
const LOG_KEEP = 2000;

// ------------------------------------------------------------------ entry points
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (req.action === 'signin') return json_({ ok: true, data: signin_(req.idToken) });
    const user = session_(req.session);
    let data;
    switch (req.action) {
      case 'bootstrap': data = bootstrap_(user); break;
      case 'sync':      data = sync_(req.rev, req.finRev); break;
      case 'fin':       data = finSafe_(''); break;
      case 'plan':      data = plan_(req.biz, ['monitor', 'store', 'ops'].indexOf(req.which) >= 0 ? req.which : 'sheet'); break;
      case 'storewrite': data = storeWrite_(user, req.biz, req.ops, req.kv, req.which === 'monitor' ? 'monitor' : 'store'); break;
      case 'opsschema': data = opsSchema_(req.biz); break;
      case 'opswrite':  data = opsWrite_(user, req.biz, req.edit); break;
      case 'collections': data = collections_(req.biz); break;
      case 'collimg':   data = collImage_(req.biz, req.id, req.size); break;
      case 'save':      data = save_(user, req.rev, req.state); break;
      case 'seed':      data = { state: seed_() }; break;
      case 'signout':   endSession_(req.session); data = true; break;
      default: throw new Error('Unknown action');
    }
    return json_({ ok: true, data: data });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err), auth: !!(err && err.auth) });
  }
}

function doGet() {
  return json_({ ok: true, data: APP_NAME + ' API is running' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ------------------------------------------------------------------ sign-in and sessions
function signin_(idToken) {
  if (!idToken) throw authError_('Please sign in.');
  const clientId = String(setting_(SET.client) || '').trim();
  if (!clientId) throw authError_('Server setup: add the Google client ID in the Settings tab of Command Center Data.');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw authError_('Google sign-in failed or expired. Please try again.');
  const info = JSON.parse(res.getContentText());
  if (info.aud !== clientId) throw authError_('Server setup: the Google client ID in Settings does not match the app.');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(info.iss) < 0) throw authError_('Invalid sign-in token.');
  if (String(info.email_verified) !== 'true') throw authError_('Your Google email is not verified.');
  if (Number(info.exp) * 1000 < Date.now()) throw authError_('Google sign-in expired. Please try again.');
  const email = String(info.email || '').trim().toLowerCase();
  const person = access_().filter(function (p) { return p.email === email; })[0];
  if (!person) {
    log_(email, 'denied', 'Not in the Access tab');
    throw authError_('This Google account (' + email + ') is not approved for this app.');
  }
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const hours = Math.min(24 * 30, Math.max(1, Number(setting_(SET.hours)) || 12));
  const exp = Date.now() + hours * 3600 * 1000;
  const props = PropertiesService.getScriptProperties();
  pruneSessions_(props);
  const me = { email: email, name: person.name || info.name || email };
  props.setProperty('s_' + hash_(token), JSON.stringify({ email: email, name: me.name, exp: exp }));
  log_(email, 'sign-in', 'Session for ' + hours + 'h');
  return { session: token, exp: exp, me: me };
}

function session_(token) {
  if (!token) throw authError_('Please sign in.');
  const props = PropertiesService.getScriptProperties();
  const key = 's_' + hash_(token);
  const raw = props.getProperty(key);
  if (!raw) throw authError_('Your session ended. Please sign in again.');
  const s = JSON.parse(raw);
  if (s.exp < Date.now()) { props.deleteProperty(key); throw authError_('Your session expired. Please sign in again.'); }
  // removing an email from the Access tab locks it out immediately, even mid-session
  if (!access_().some(function (p) { return p.email === s.email; })) { props.deleteProperty(key); throw authError_('This account is no longer approved.'); }
  return s;
}

function endSession_(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('s_' + hash_(token));
}

function pruneSessions_(props) {
  const all = props.getProperties(), now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('s_') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

/** Sign everyone out (run from the editor if a device is lost). */
function signOutEverywhere() {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('s_') === 0) props.deleteProperty(k); });
  log_('', 'sign-out-all', 'All sessions ended from the script editor');
}

function authError_(msg) { const e = new Error(msg); e.auth = true; return e; }

function hash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8));
}

function access_() {
  const sh = tab_(TAB.access);
  if (!sh) throw new Error('Access tab missing: run setup() once from the Apps Script editor.');
  return sh.getDataRange().getValues().slice(1)
    .map(function (r) { return { email: String(r[0]).trim().toLowerCase(), name: String(r[1] || '').trim() }; })
    .filter(function (p) { return /@/.test(p.email); });
}

// ------------------------------------------------------------------ app data
function bootstrap_(user) {
  const st = readState_();
  return { me: { email: user.email, name: user.name }, sessionExp: user.exp, state: st.state, rev: st.rev, fin: finSafe_(''), engine: FinEngine.VERSION };
}

/** Light poll: returns the business state only if it changed, and the finance data only if the sheet changed. */
function sync_(rev, finRev) {
  const cur = readRev_(); // one cell: the whole State is read only when it changed
  const out = { rev: cur, fin: finSafe_(finRev || '') };
  if (Number(rev) !== cur) { const st = readState_(); out.rev = st.rev; out.state = st.state; }
  return out;
}

function readRev_() {
  const sh = tab_(TAB.state);
  if (!sh) throw new Error('State tab missing: run setup() once from the Apps Script editor.');
  return Number(sh.getRange(1, 2).getValue()) || 0;
}

function save_(user, rev, state) {
  if (!state || typeof state !== 'object' || !Array.isArray(state.businesses)) throw new Error('Nothing valid to save.');
  delete state.fin; // finance always comes from Fin Tracking, never stored here
  const text = JSON.stringify(state);
  if (text.length > MAX_STATE) throw new Error('Data is too large to save (' + Math.round(text.length / 1024) + ' KB).');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const cur = readState_();
    if (Number(rev) !== cur.rev) return { conflict: true, state: cur.state, rev: cur.rev };
    return { rev: writeState_(text, user.email, cur.rev + 1) };
  } finally { lock.releaseLock(); }
}

function readState_() {
  const sh = tab_(TAB.state);
  if (!sh) throw new Error('State tab missing: run setup() once from the Apps Script editor.');
  const last = sh.getLastRow();
  const rev = Number(sh.getRange(1, 2).getValue()) || 0;
  if (last < 2) return { state: null, rev: rev };
  const text = sh.getRange(2, 1, last - 1, 1).getValues()
    .map(function (r) { const v = String(r[0]); return v.indexOf(CHUNK_TAG) === 0 ? v.slice(CHUNK_TAG.length) : v; }).join('');
  return { state: text ? JSON.parse(text) : null, rev: rev };
}

function writeState_(text, by, rev) {
  const sh = tab_(TAB.state);
  const chunks = [];
  for (let i = 0; i < text.length; i += CHUNK) chunks.push([CHUNK_TAG + text.slice(i, i + CHUNK)]);
  const last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).clearContent();
  sh.getRange(2, 1, chunks.length, 1).setNumberFormat('@').setValues(chunks);
  sh.getRange(1, 1, 1, 6).setValues([['rev', rev, 'updated', new Date(), 'by', by || '']]);
  return rev;
}

function seed_() {
  return typeof SEED_STATE === 'undefined' ? null : JSON.parse(JSON.stringify(SEED_STATE));
}

// ------------------------------------------------------------------ finance (read-only)
function finSafe_(sinceRev) {
  try { return fin_(sinceRev); } catch (e) { return { error: String((e && e.message) || e) }; }
}

function fin_(sinceRev) {
  const src = readFin_();
  if (sinceRev && sinceRev === src.rev) return { unchanged: true, rev: src.rev };
  const data = FinEngine.fromWorkbook(src.wb);
  return {
    rev: src.rev, readAt: Date.now(), name: src.title, url: 'https://docs.google.com/spreadsheets/d/' + src.id + '/edit',
    data: data, stats: FinEngine.stats(data, today_()),
  };
}

function finSheetId_() {
  const v = String(setting_(SET.fin) || '').trim();
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(v);
  return m ? m[1] : v;
}

/** Reads the sheets the engine needs, as raw values (numbers stay numbers, dates are serial numbers). */
function readFin_() {
  const id = finSheetId_();
  if (!id) throw new Error('Fin Tracking is not linked yet: paste its link in the Settings tab of Command Center Data.');
  let meta;
  try { meta = Sheets.Spreadsheets.get(id, { fields: 'properties.title,sheets.properties.title' }); }
  catch (e) { throw new Error('Cannot open Fin Tracking (' + String(e.message || e) + '). Check the link in Settings.'); }
  const titles = meta.sheets.map(function (s) { return s.properties.title; });
  let wanted = titles.filter(function (t) { return /^(transactions?|budget.*|reference|settings)$/i.test(t.trim()); });
  if (!wanted.length) wanted = titles;
  const res = Sheets.Spreadsheets.Values.batchGet(id, {
    ranges: wanted.map(function (t) { return "'" + t.replace(/'/g, "''") + "'"; }),
    valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER',
  });
  const sheets = {}, raw = [];
  (res.valueRanges || []).forEach(function (vr, i) {
    const values = vr.values || [];
    sheets[wanted[i]] = grid_(wanted[i], values);
    raw.push(values);
  });
  const rev = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(raw), Utilities.Charset.UTF_8));
  return { id: id, title: meta.properties.title, rev: rev, wb: { sheets: sheets, date1904: false } };
}

// ------------------------------------------------------------------ plan sheets (read-only)
const PLAN_MAX_ROWS = 600, PLAN_MAX_COLS = 64, STORE_MAX_ROWS = 3000;
// the business-sheet tabs the app writes, and the ID header in column A of each (as in the app's STORE_TABS)
const STORE_TABS = { Milestones: 'Milestone ID', Actions: 'Action ID', Decisions: 'Decision ID', Log: 'Log ID', Dependencies: 'Dependency ID',
  Risks: 'Risk ID', People: 'Person ID', Transactions: 'Transaction ID', History: 'History ID' };
/** The tabs of a work business's monitoring sheet the app writes, each with the ID header of its column A. */
const MON_TABS = { Meetings: 'Meeting ID', Actions: 'Action ID', Decisions: 'Decision ID', Questions: 'Question ID',
  People: 'Person ID', Knowledge: 'Note ID', Log: 'Log ID' };

/**
 * Every tab of a sheet linked to a business. Filters and hidden rows do not apply.
 * which = 'sheet' (plan sheet, text as displayed), or, as raw values (numbers stay numbers; dates and times
 * as serial numbers, so they read the same whatever their display format): 'monitor' (monitoring sheet),
 * 'store' (business sheet) or 'ops' (operations sheet: sales, products, production, stock… read only).
 */
function plan_(biz, which) {
  const st = readState_().state || {};
  const b = (st.businesses || []).filter(function (x) { return x && x.id === biz; })[0];
  if (!b) throw new Error('Unknown business.');
  const raw = which !== 'sheet';
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(String(({ store: b.store, monitor: b.monitor, ops: b.ops })[which] || (which === 'sheet' ? b.sheet : '') || ''));
  if (!m) return { linked: false };
  const id = m[1];
  if (id === SpreadsheetApp.getActive().getId()) throw new Error('Refused: that link is Command Center Data itself (access list, settings, sign-in log).');
  const maxRows = which === 'store' ? STORE_MAX_ROWS : PLAN_MAX_ROWS; // a business sheet is read as far as it is written
  let meta;
  try { meta = Sheets.Spreadsheets.get(id, { fields: 'properties.title,sheets.properties(title,sheetId)' }); }
  catch (e) { throw new Error('Cannot open the ' + ({ store: 'business', monitor: 'monitoring', sheet: 'plan', ops: 'operations' })[which] + ' sheet (' + String(e.message || e) + '). Check the link on the business.'); }
  const tabs = meta.sheets.map(function (s) { return s.properties; });
  const res = Sheets.Spreadsheets.Values.batchGet(id, {
    ranges: tabs.map(function (t) { return "'" + t.title.replace(/'/g, "''") + "'!A1:" + col_(PLAN_MAX_COLS) + maxRows; }),
    valueRenderOption: raw ? 'UNFORMATTED_VALUE' : 'FORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER',
  });
  const sheets = (res.valueRanges || []).map(function (vr, i) {
    return { title: tabs[i].title, gid: tabs[i].sheetId, values: (vr.values || []).map(function (r) { return raw ? r : r.map(String); }) };
  });
  return { linked: true, name: meta.properties.title, url: 'https://docs.google.com/spreadsheets/d/' + id + '/edit', readAt: Date.now(), sheets: sheets };
}

/**
 * Writes the app's changes into a business's own sheet (the link saved as `store` on the business).
 * ops: [{ tab, id: 'Action ID', upserts: [{ 'Action ID': 'a1', Action: '…', … }], deletes: ['a2'] }]
 * Rows are matched on the ID in column A under the header; only the named columns are written, so
 * columns you add yourself are kept. kv: [['Name', 'My business'], …] updates the Business tab (Field / Value).
 */
function storeWrite_(user, biz, ops, kv, which) {
  const st = readState_().state || {};
  const b = (st.businesses || []).filter(function (x) { return x && x.id === biz; })[0];
  if (!b) throw new Error('Unknown business.');
  const mon = which === 'monitor', TABS = mon ? MON_TABS : STORE_TABS;
  if (mon && b.kind !== 'job') throw new Error('Only a work business has a monitoring sheet.');
  if (mon && kv && kv.length) throw new Error('A monitoring sheet has no Business tab.');
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(String((mon ? b.monitor : b.store) || ''));
  if (!m) throw new Error('No ' + (mon ? 'monitoring' : 'business') + ' sheet is linked to ' + b.name + '.');
  const id = m[1];
  if (id === finSheetId_()) throw new Error('Refused: that link is the Fin Tracking sheet, which is never written to.');
  if (id === SpreadsheetApp.getActive().getId()) throw new Error('Refused: that link is Command Center Data itself.');
  // only the app's own tabs, each with its own ID header: never Access, Settings or any other tab of the linked sheet
  (ops || []).forEach(function (op) {
    if (!op || !TABS.hasOwnProperty(op.tab) || TABS[op.tab] !== op.id) throw new Error('Refused: "' + (op && op.tab) + '" is not a ' + (mon ? 'monitoring' : 'business') + '-sheet tab the app writes.');
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const meta = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(title,sheetId)' });
    const gid = {}; meta.sheets.forEach(function (x) { gid[x.properties.title] = x.properties.sheetId; });
    const q = function (t) { return "'" + t.replace(/'/g, "''") + "'"; };
    const enc = function (v) {
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number' || typeof v === 'boolean') return v;
      const s = String(v);
      return /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(s) ? s : "'" + s; // dates stay dates; everything else is kept as text
    };
    const data = [], drops = [];
    let n = 0;
    (ops || []).forEach(function (op) {
      if (!gid.hasOwnProperty(op.tab)) throw new Error('The ' + (mon ? 'monitoring' : 'business') + ' sheet has no "' + op.tab + '" tab.');
      const vals = Sheets.Spreadsheets.Values.get(id, q(op.tab) + '!A1:' + col_(PLAN_MAX_COLS) + STORE_MAX_ROWS).values || [];
      const h = vals.findIndex(function (r) { return String(r[0] || '').trim() === op.id; });
      if (h < 0) throw new Error(op.tab + ': header "' + op.id + '" not found in column A.');
      const head = vals[h].map(function (x) { return String(x).trim(); });
      const at = {}; let last = h;
      for (let i = h + 1; i < vals.length; i++) { const k = String((vals[i] || [])[0] || '').trim(); if (k) at[k] = i; if ((vals[i] || []).some(function (x) { return String(x).trim(); })) last = i; }
      (op.upserts || []).forEach(function (rec) {
        if (!rec || typeof rec !== 'object') return;
        const key = String(rec[op.id] || '').trim(); if (!key) return;
        const i = at.hasOwnProperty(key) ? at[key] : (at[key] = ++last);
        // only the app's columns are written, in runs of adjacent cells: columns (and formulas) you add yourself are left alone
        let run = null;
        head.forEach(function (hn, j) {
          const mine = hn && rec.hasOwnProperty(hn);
          if (mine && run && run.end === j - 1) { run.vals.push(enc(rec[hn])); run.end = j; return; }
          if (run) { data.push({ range: q(op.tab) + '!' + col_(run.start + 1) + (i + 1), values: [run.vals] }); run = null; }
          if (mine) run = { start: j, end: j, vals: [enc(rec[hn])] };
        });
        if (run) data.push({ range: q(op.tab) + '!' + col_(run.start + 1) + (i + 1), values: [run.vals] });
        n++;
      });
      (op.deletes || []).forEach(function (key) { if (at.hasOwnProperty(key) && at[key] <= h + vals.length) drops.push({ sheetId: gid[op.tab], row: at[key] }); });
    });
    if (kv && kv.length) {
      if (!gid.hasOwnProperty('Business')) throw new Error('The business sheet has no "Business" tab.');
      const bv = Sheets.Spreadsheets.Values.get(id, "'Business'!A1:A60").values || [];
      kv.forEach(function (pair) {
        const i = bv.findIndex(function (r) { return String(r[0] || '').trim() === pair[0]; });
        if (i >= 0) { data.push({ range: "'Business'!B" + (i + 1), values: [[enc(pair[1])]] }); n++; }
      });
    }
    if (data.length) Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'USER_ENTERED', data: data }, id);
    if (drops.length) {
      drops.sort(function (a, c) { return c.row - a.row; }); // bottom first, so row numbers stay valid
      Sheets.Spreadsheets.batchUpdate({ requests: drops.map(function (d) { return { deleteDimension: { range: { sheetId: d.sheetId, dimension: 'ROWS', startIndex: d.row, endIndex: d.row + 1 } } }; }) }, id);
    }
    log_(user.email, mon ? 'monitor' : 'store', b.name + ': ' + n + ' written, ' + drops.length + ' removed');
    return { written: n, removed: drops.length, at: Date.now() };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ operations sheet: tables and row writes
/** The operations sheet linked on a business (never Fin Tracking, never this sheet). */
function opsTarget_(biz) {
  const st = readState_().state || {};
  const b = (st.businesses || []).filter(function (x) { return x && x.id === biz; })[0];
  if (!b) throw new Error('Unknown business.');
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(String(b.ops || ''));
  if (!m) throw new Error('No operations sheet is linked to ' + b.name + '.');
  if (m[1] === finSheetId_()) throw new Error('Refused: that link is the Fin Tracking sheet, which is never written to.');
  if (m[1] === SpreadsheetApp.getActive().getId()) throw new Error('Refused: that link is Command Center Data itself.');
  return { b: b, id: m[1] };
}

/** A formula with its relative row numbers made relative (C4 in row 4 → C R[0]), so the same formula on every row reads the same. */
function rowFree_(f, row) {
  return String(f).replace(/("[^"]*"|'[^']*')|(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(])/g, function (m, str, d1, c, d2, n) {
    return str ? str : d1 + c + (d2 ? '$' + n : 'R[' + (Number(n) - row) + ']');
  });
}

/**
 * Every table of the operations sheet: its header row, last row, and per column whether it is automatic
 * (the same formula on at least half the rows in use) and its dropdown (a list, or the IDs of another tab).
 */
function opsTables_(id, fresh) {
  const cache = CacheService.getScriptCache(), ck = 'opsschema:' + id;
  if (!fresh) { const hit = cache.get(ck); if (hit) return JSON.parse(hit); }
  const meta = Sheets.Spreadsheets.get(id, { fields: 'sheets(properties(title,sheetId),tables(name,tableId,range))' });
  const defs = [];
  meta.sheets.forEach(function (s) {
    (s.tables || []).forEach(function (t) {
      const r = t.range, c0 = r.startColumnIndex || 0;
      defs.push({ title: s.properties.title, gid: s.properties.sheetId, table: t.name, c0: c0, ncol: r.endColumnIndex - c0, head: (r.startRowIndex || 0) + 1, end: r.endRowIndex });
    });
  });
  const out = {};
  if (!defs.length) return out;
  const q = function (t) { return "'" + t.replace(/'/g, "''") + "'"; };
  const got = Sheets.Spreadsheets.get(id, {
    ranges: defs.map(function (d) { return q(d.title) + '!' + col_(d.c0 + 1) + d.head + ':' + col_(d.c0 + d.ncol) + Math.max(d.end, d.head + 1); }),
    includeGridData: true, fields: 'sheets(properties(title),data(startRow,startColumn,rowData(values(userEnteredValue,dataValidation))))',
  });
  got.sheets.forEach(function (s) {
    (s.data || []).forEach(function (blk) {
      const d = defs.filter(function (x) { return x.title === s.properties.title && x.head - 1 === (blk.startRow || 0) && x.c0 === (blk.startColumn || 0); })[0];
      if (!d) return;
      const rows = blk.rowData || [], hv = (rows[0] && rows[0].values) || [];
      const names = []; for (let j = 0; j < d.ncol; j++) { const u = hv[j] && hv[j].userEnteredValue; names.push(u ? String(u.stringValue != null ? u.stringValue : u.numberValue != null ? u.numberValue : '').trim() : ''); }
      const used = rows.slice(1).filter(function (r) { return (r.values || []).some(function (v) { return v && v.userEnteredValue; }); }).length;
      const cols = names.map(function (name, j) {
        const seen = {}; let top = 0, dv = null;
        rows.slice(1).forEach(function (r, i) {
          const v = (r.values || [])[j]; if (!v) return;
          if (!dv && v.dataValidation) dv = v.dataValidation.condition;
          const f = v.userEnteredValue && v.userEnteredValue.formulaValue;
          if (f) { const k = rowFree_(f, d.head + 1 + i); seen[k] = (seen[k] || 0) + 1; top = Math.max(top, seen[k]); }
        });
        const c = { name: name, auto: top > 0 && top >= Math.max(1, used / 2) };
        if (dv && dv.type === 'ONE_OF_LIST') c.list = (dv.values || []).map(function (x) { return String(x.userEnteredValue); });
        if (dv && dv.type === 'ONE_OF_RANGE') { const m = /^=?'?([^'!]+)'?!\$?([A-Z]{1,3})\$?\d+/.exec(String((dv.values || [])[0] && dv.values[0].userEnteredValue || '')); if (m) c.ref = { tab: m[1], col: m[2] }; }
        if (dv && dv.type === 'DATE_IS_VALID') c.date = true;
        return c;
      });
      out[d.title] = { gid: d.gid, table: d.table, c0: d.c0, head: d.head, end: d.end, cols: cols };
    });
  });
  try { cache.put(ck, JSON.stringify(out), 600); } catch (e) { /* too big to cache: read again next time */ }
  return out;
}

function opsSchema_(biz) { return { tables: opsTables_(opsTarget_(biz).id, true), readAt: Date.now() }; }

/**
 * One row of one table of the operations sheet. edit: { tab, row (sheet row; 0 adds one), expect: [col A, col B as the
 * app saw them], values: { header: value }, remove (clears the row's input cells) }. Only input columns are written,
 * as RAW values (text stays text, a phone keeps its leading 0; yyyy-mm-dd becomes a date). A new row takes the first
 * row of the table with no input yet, or a row inserted at the end of the table with the formulas of the row above.
 */
function opsWrite_(user, biz, edit) {
  edit = edit || {};
  const t = opsTarget_(biz), id = t.id;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sc = opsTables_(id, true)[edit.tab];
    if (!sc) throw new Error('Refused: "' + edit.tab + '" is not a table of the operations sheet.');
    const q = "'" + edit.tab.replace(/'/g, "''") + "'", cols = sc.cols, n = cols.length;
    const idCol = /\bID$/i.test(cols[0].name) && !cols[0].auto ? 0 : -1;
    const vals = Sheets.Spreadsheets.Values.get(id, q + '!' + col_(sc.c0 + 1) + (sc.head + 1) + ':' + col_(sc.c0 + n) + sc.end, { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }).values || [];
    const cell = function (i, j) { const r = vals[i] || []; return r[j] === undefined || r[j] === null ? '' : r[j]; };
    const rows = sc.end - sc.head, blank = function (x) { return String(x).trim() === ''; };
    const hasInput = function (i) { return cols.some(function (c, j) { return !c.auto && j !== idCol && !blank(cell(i, j)); }); };
    const values = edit.values || {};
    Object.keys(values).forEach(function (h) {
      const c = cols.filter(function (x) { return x.name === h; })[0];
      if (!c) throw new Error(edit.tab + ': no column "' + h + '".');
      if (c.auto) throw new Error(edit.tab + ': "' + h + '" is worked out by the sheet and is never written.');
    });
    let i, newId = '', inserted = false, how;
    if (Number(edit.row) > 0) {
      i = Number(edit.row) - sc.head - 1;
      if (i < 0 || i >= rows) throw new Error(edit.tab + ': row ' + edit.row + ' is outside the table.');
      const ex = edit.expect || [];
      if (String(cell(i, 0)) !== String(ex[0] == null ? '' : ex[0]) || String(cell(i, 1)) !== String(ex[1] == null ? '' : ex[1]))
        throw new Error(edit.tab + ' changed in the sheet since it was read (row ' + edit.row + '). Refresh and try again.');
      if (idCol === 0 && values.hasOwnProperty(cols[0].name) && String(values[cols[0].name]) !== String(cell(i, 0))) throw new Error('An ID is never changed: other tabs point to it.');
      how = edit.remove ? 'cleared' : 'updated';
    } else {
      if (edit.remove) throw new Error('Nothing to remove.');
      for (i = 0; i < rows && hasInput(i); i++);
      if (i >= rows) { // the table is full: one more row at its end, with the formulas, dropdowns and formats of the row above
        const last = sc.end - 1; // 0-based index of the table's last row
        // a row inserted inside the table grows it; the old last row is then moved back above it, so the new row is the last
        const reqs = [{ insertDimension: { range: { sheetId: sc.gid, dimension: 'ROWS', startIndex: last, endIndex: last + 1 }, inheritFromBefore: true } },
          { moveDimension: { source: { sheetId: sc.gid, dimension: 'ROWS', startIndex: last + 1, endIndex: last + 2 }, destinationIndex: last } }];
        const src = function (c1, c2) { return { sheetId: sc.gid, startRowIndex: last, endRowIndex: last + 1, startColumnIndex: sc.c0 + c1, endColumnIndex: sc.c0 + c2 }; };
        const dst = function (c1, c2) { return { sheetId: sc.gid, startRowIndex: last + 1, endRowIndex: last + 2, startColumnIndex: sc.c0 + c1, endColumnIndex: sc.c0 + c2 }; };
        reqs.push({ copyPaste: { source: src(0, n), destination: dst(0, n), pasteType: 'PASTE_FORMAT' } });
        reqs.push({ copyPaste: { source: src(0, n), destination: dst(0, n), pasteType: 'PASTE_DATA_VALIDATION' } });
        cols.forEach(function (c, j) { if (c.auto) reqs.push({ copyPaste: { source: src(j, j + 1), destination: dst(j, j + 1), pasteType: 'PASTE_FORMULA' } }); });
        Sheets.Spreadsheets.batchUpdate({ requests: reqs }, id);
        vals.push([]); // the new, empty last row
        i = last + 1 - sc.head; inserted = true;
      }
      if (idCol === 0) {
        const taken = {}; let best = null;
        vals.forEach(function (r, k) {
          if (k === i || !hasInput(k)) return;
          const s = String(cell(k, 0)).trim(); taken[s] = 1;
          const m = /^(.*?)(\d+)$/.exec(s);
          if (m && (!best || Number(m[2]) > best.n)) best = { p: m[1], n: Number(m[2]), w: m[2].length };
        });
        const own = String(cell(i, 0)).trim();
        newId = own && !taken[own] ? own : best ? best.p + String(best.n + 1).padStart(best.w, '0') : String(values[cols[0].name] || '').trim();
        if (!newId) throw new Error(edit.tab + ': give the new row an ID.');
        values[cols[0].name] = newId;
      }
      how = 'added';
    }
    const row = sc.head + 1 + i, data = [];
    const enc = function (v) {
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number' || typeof v === 'boolean') return v;
      const s = String(v), d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      return d ? (Date.UTC(+d[1], +d[2] - 1, +d[3]) - Date.UTC(1899, 11, 30)) / 864e5 : s;
    };
    cols.forEach(function (c, j) {
      if (c.auto) return;
      if (edit.remove) { if (!blank(cell(i, j))) data.push({ range: q + '!' + col_(sc.c0 + j + 1) + row, values: [['']] }); return; }
      if (values.hasOwnProperty(c.name)) data.push({ range: q + '!' + col_(sc.c0 + j + 1) + row, values: [[enc(values[c.name])]] });
    });
    if (data.length) Sheets.Spreadsheets.Values.batchUpdate({ valueInputOption: 'RAW', data: data }, id);
    if (inserted) CacheService.getScriptCache().remove('opsschema:' + id);
    log_(user.email, 'ops', t.b.name + ': ' + edit.tab + ' row ' + row + ' ' + how + (newId ? ' (' + newId + ')' : ''));
    return { tab: edit.tab, row: row, id: newId, how: how, inserted: inserted, at: Date.now() };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ collections folder (read-only)
/**
 * A business can link a Drive folder of collections (`collections`). Every folder in it is a season
 * (e.g. "Summer 2027"); in a season, every folder is a group of photos (Boys, Girls, Unisex…) and every
 * Google Sheet lists the models. Nothing in Drive is ever changed: the folder is only listed and read.
 */
const COLL_MAX_ROWS = 400, COLL_MAX_COLS = 40;

function collRoot_(biz) {
  const st = readState_().state || {};
  const b = (st.businesses || []).filter(function (x) { return x && x.id === biz; })[0];
  if (!b) throw new Error('Unknown business.');
  const s = String(b.collections || '');
  const m = /\/folders\/([a-zA-Z0-9_-]{20,})/.exec(s) || /[?&]id=([a-zA-Z0-9_-]{20,})/.exec(s) || /^\s*([a-zA-Z0-9_-]{25,})\s*$/.exec(s);
  if (!m) return null;
  return { b: b, id: m[1] };
}

function collections_(biz) {
  const r = collRoot_(biz);
  if (!r) return { linked: false };
  let root;
  try { root = DriveApp.getFolderById(r.id); root.getName(); }
  catch (e) { throw new Error('Cannot open the collections folder (' + String(e.message || e) + '). Check the link on the business. If the connector was updated, run setup once in Apps Script so it may read Drive.'); }
  const item = function (f) { return { id: f.getId(), name: f.getName(), mime: f.getMimeType(), v: +f.getLastUpdated() }; };
  const images = function (folder, depth, out) { // photos in a group folder, and in its own folders (two levels)
    const fi = folder.getFiles();
    while (fi.hasNext()) { const f = fi.next(); if (/^image\//.test(f.getMimeType())) out.push(item(f)); }
    if (depth > 0) { const gi = folder.getFolders(); while (gi.hasNext()) images(gi.next(), depth - 1, out); }
    return out;
  };
  const seasons = [];
  const si = root.getFolders();
  while (si.hasNext()) {
    const f = si.next();
    const s = { id: f.getId(), name: f.getName(), url: f.getUrl(), created: +f.getDateCreated(), groups: [], sheets: [], loose: [] };
    const gi = f.getFolders();
    while (gi.hasNext()) { const g = gi.next(); s.groups.push({ id: g.getId(), name: g.getName(), url: g.getUrl(), items: images(g, 2, []) }); }
    const fi = f.getFiles();
    while (fi.hasNext()) {
      const x = fi.next(), mt = x.getMimeType();
      if (mt === MimeType.GOOGLE_SHEETS) s.sheets.push(collSheet_(x.getId(), x.getName()));
      else if (/^image\//.test(mt)) s.loose.push(item(x));
    }
    seasons.push(s);
  }
  return { linked: true, name: root.getName(), url: root.getUrl(), readAt: Date.now(), seasons: seasons };
}

/** Every tab of a season's sheet, as displayed (so "3-6" stays "3-6" even where Sheets stored it as a date). */
function collSheet_(id, name) {
  const out = { id: id, name: name, url: 'https://docs.google.com/spreadsheets/d/' + id + '/edit', tabs: [] };
  if (id === finSheetId_() || id === SpreadsheetApp.getActive().getId()) return out;
  try {
    const meta = Sheets.Spreadsheets.get(id, { fields: 'sheets.properties(title,sheetId)' });
    const tabs = meta.sheets.map(function (s) { return s.properties; });
    const res = Sheets.Spreadsheets.Values.batchGet(id, {
      ranges: tabs.map(function (t) { return "'" + t.title.replace(/'/g, "''") + "'!A1:" + col_(COLL_MAX_COLS) + COLL_MAX_ROWS; }),
      valueRenderOption: 'FORMATTED_VALUE',
    });
    out.tabs = (res.valueRanges || []).map(function (vr, i) { return { title: tabs[i].title, gid: tabs[i].sheetId, values: (vr.values || []).map(function (r) { return r.map(String); }) }; });
  } catch (e) { out.error = String(e.message || e); }
  return out;
}

/** True when a file sits somewhere inside the folder (up to 6 levels down). */
function under_(file, rootId) {
  let level = [file];
  const seen = {};
  for (let d = 0; d < 6 && level.length; d++) {
    const next = [];
    for (let i = 0; i < level.length; i++) {
      const it = level[i].getParents();
      while (it.hasNext()) {
        const p = it.next(), pid = p.getId();
        if (pid === rootId) return true;
        if (!seen[pid]) { seen[pid] = 1; next.push(p); }
      }
    }
    level = next;
  }
  return false;
}

/** One photo of the collections folder, resized by Drive (longest side `size` px), as base64. Only files inside the folder. */
function collImage_(biz, id, size) {
  const r = collRoot_(biz);
  if (!r) throw new Error('No collections folder is linked.');
  if (!/^[a-zA-Z0-9_-]{20,}$/.test(String(id || ''))) throw new Error('Bad file id.');
  const f = DriveApp.getFileById(id);
  if (!/^image\//.test(f.getMimeType())) throw new Error('That file is not a picture.');
  if (!under_(f, r.id)) throw new Error('Refused: that file is not in the collections folder.');
  const px = Math.max(120, Math.min(1600, Math.round(+size || 640)));
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  let blob = null;
  try {
    const meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?fields=thumbnailLink', { headers: auth, muteHttpExceptions: true });
    const link = meta.getResponseCode() === 200 ? JSON.parse(meta.getContentText()).thumbnailLink : '';
    if (link) {
      const res = UrlFetchApp.fetch(link.replace(/=s\d+[^/]*$/, '=s' + px), { headers: auth, muteHttpExceptions: true });
      if (res.getResponseCode() === 200) blob = res.getBlob();
    }
  } catch (e) { blob = null; }
  if (!blob) { // no thumbnail yet: the file itself, when it is small enough
    if (f.getSize() > 4 * 1024 * 1024) throw new Error('Drive has no preview of this picture yet; it is too large to send whole.');
    blob = f.getBlob();
  }
  return { id: id, mime: blob.getContentType() || f.getMimeType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/** Same shape the browser's .xlsx reader gives the engine: cells by A1 reference. */
function grid_(name, values) {
  const cells = {};
  let maxRow = 0, maxCol = 0;
  values.forEach(function (row, r) {
    row.forEach(function (v, c) {
      if (v === '' || v === null || v === undefined) return;
      cells[col_(c + 1) + (r + 1)] = v;
      maxRow = Math.max(maxRow, r + 1); maxCol = Math.max(maxCol, c + 1);
    });
  });
  return { name: name, cells: cells, maxRow: maxRow, maxCol: maxCol, get: function (c, r) { const v = cells[(typeof c === 'number' ? col_(c) : c) + r]; return v === undefined ? null : v; } };
}

function col_(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

function today_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Riyadh', 'yyyy-MM-dd'); }

// ------------------------------------------------------------------ sheet helpers
function tab_(name) { return SpreadsheetApp.getActive().getSheetByName(name); }

function setting_(key) {
  const sh = tab_(TAB.settings);
  if (!sh) return '';
  const row = sh.getDataRange().getValues().filter(function (r) { return String(r[0]).trim().toLowerCase() === key.toLowerCase(); })[0];
  return row ? row[1] : '';
}

function log_(email, event, detail) {
  try {
    const sh = tab_(TAB.log);
    if (!sh) return;
    sh.appendRow([new Date(), email || '', event, detail || '']);
    const extra = sh.getLastRow() - 1 - LOG_KEEP;
    if (extra > 0) sh.deleteRows(2, extra);
  } catch (e) { /* logging must never block the app */ }
}

// ------------------------------------------------------------------ one-time setup (run from the editor)
/**
 * Creates the Access, Settings, State and Log tabs, adds you to Access, and seeds the business data.
 * Safe to run again: it never overwrites saved data or settings.
 */
function setup() {
  const ss = SpreadsheetApp.getActive();
  if (!ss) throw new Error('Open the script from the Command Center Data sheet: Extensions → Apps Script.');
  const owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();

  const access = ensureTab_(TAB.access, ['Email', 'Name', 'Added']);
  if (owner && !access_().some(function (p) { return p.email === owner; })) access.appendRow([owner, 'Owner', new Date()]);

  const settings = ensureTab_(TAB.settings, ['Setting', 'Value', 'What it is']);
  [[SET.fin, '', 'Link of the Fin Tracking Google Sheet. Read-only: the app never changes it.'],
   [SET.client, '', 'OAuth client ID from Google Cloud (ends with .apps.googleusercontent.com).'],
   [SET.hours, 12, 'How long a sign-in lasts on a device, in hours.']]
    .forEach(function (s) { if (setting_(s[0]) === '' && !settingRow_(s[0])) settings.appendRow(s); });
  settings.setColumnWidth(1, 170); settings.setColumnWidth(2, 420); settings.setColumnWidth(3, 420);

  let state = tab_(TAB.state);
  if (!state) {
    state = ss.insertSheet(TAB.state);
    state.getRange(1, 1, 1, 6).setValues([['rev', 0, 'updated', '', 'by', '']]);
    state.setColumnWidth(1, 600);
  }
  if (!readState_().state) {
    const seed = seed_();
    if (seed) writeState_(JSON.stringify(seed), owner, readState_().rev + 1);
  }
  state.hideSheet();

  ensureTab_(TAB.log, ['When', 'Email', 'Event', 'Detail']);
  // remove the blank "Sheet1" a new spreadsheet starts with
  const ours = Object.keys(TAB).map(function (k) { return TAB[k]; });
  ss.getSheets().forEach(function (sh) { if (ours.indexOf(sh.getName()) < 0 && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });
  ss.setActiveSheet(settings);

  const fin = finSafe_('');
  const msg = fin.error ? 'Setup done. Finance: ' + fin.error
    : 'Setup done. Fin Tracking read OK: ' + fin.data.tx.length + ' transactions, spent this period ' + fin.stats.dashboard.totalSpent + ' of ' + fin.stats.dashboard.totalBudget + ' SAR.';
  Logger.log(msg);
  return msg;
}

/** Run from the editor to test the Fin Tracking connection and see the stats the app gets. */
function check() {
  const fin = fin_('');
  Logger.log(JSON.stringify(fin.stats, null, 2));
  return fin.stats;
}

function ensureTab_(name, header) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function settingRow_(key) {
  const sh = tab_(TAB.settings);
  return sh.getDataRange().getValues().some(function (r) { return String(r[0]).trim().toLowerCase() === key.toLowerCase(); });
}
