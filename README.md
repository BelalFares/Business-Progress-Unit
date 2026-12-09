# Belal T. Fares · Command center

One web app to run a full-time job and several ventures side by side, plus a personal finance dashboard.

```
Browser (GitHub Pages)  →  Apps Script connector  →  Google Drive
                                                      ├─ Command Center Data (business data, access list)
                                                      └─ Fin Tracking (finance, read-only)
```

- **Data lives only in Google Drive.** This repo holds code only: no plans, no finances, no emails.
- **Only approved accounts can sign in.** Google sign-in is checked on the server against the **Access** tab; anyone else gets "not approved". Removing an email locks it out immediately, even mid-session.
- **Finance is read-only.** No code path writes to Fin Tracking, and the business-sheet writer refuses it by ID. The connector writes only to its own sheet and to a business sheet linked on a business (`store`).

## Tabs
- **Business tabs**: Overview, Milestones, Actions (Kanban with dependencies), Decisions, Daily log, Dependencies & risks, Team. With a **business sheet** linked (`store`), that sheet is the master copy and every change is written back to it. When a newly linked business sheet is still empty (headers only), the records the business already has are written into it instead of being cleared; this happens only on the first read of that link.
- **Operations sheet** (`ops`, on a venture): a workbook with Dashboard, Monthly, Sales, Products, Production, Warehouse, Materials, Purchases, Expenses, Suppliers and Factories tabs, read live and never written. It adds Overview (what needs attention, with one click to track it as an action), Sales, Products, Production, Materials, Money and Partners before the business tabs. Tabs, headers and Dashboard labels are found by name. Totals are the workbook's own; the app adds only counts and plain sums.
- **Job tab** (a business of kind `job`): a monitoring Overview, Meetings (minutes with date, time, attendees, and linked actions, decisions and questions), Actions, Decisions, Questions, People & access (an onboarding tracker per team member), Knowledge, Data & models (the linked plan sheet, read live and read-only) and Log. With a **monitoring sheet** linked, that sheet is the master copy: the tab is filled from it (one tab per section, one row per record, linked by IDs), is read-only in the app, and shows a sheet check for rows it cannot link.
- **Financial Manager**: Dashboard (budget by category, spending per day, accounts, subcategories), Transactions, Savings plan, Wealth & Zakat, Reference.

## Financial Manager
`docs/js/fin-engine.js` re-implements the Fin Tracking formulas (Dashboard, Monthly, Wealth) for any budget month (27th → 26th). The same file runs in the browser and in Apps Script (`FinEngine.gs`). Checked against the sheet's own results.

Rows are shown exactly as the sheet stores them, and every total is the sheet's own formula. Like the sheet, a **Refund** row is subtracted from spending (category, subcategory, account and month) and never counted as income. The only additions are plain arithmetic on those rows: spending per day, the daily average, the highest day and the largest expense.

Sheets and columns are found by their header names and labels, not fixed cells, so adding rows or moving tables keeps working.

## The connector API
`POST <web app URL>` with a `text/plain` JSON body `{ action, session, ... }`. The reply is `{ ok, data }` or `{ ok: false, error, auth }`.

| action | does |
|---|---|
| `signin` `{ idToken }` | Verifies the Google sign-in and the Access list, then returns `{ session, exp, me }` |
| `bootstrap` | Returns `{ me, state, rev, fin, engine }` |
| `sync` `{ rev, finRev }` | Returns business `state` only if it changed, and `fin` only if Fin Tracking changed (`{ unchanged: true }` otherwise) |
| `fin` | Re-reads Fin Tracking: `{ data, stats, rev, readAt }` |
| `plan` `{ biz, which }` | Reads every tab of a sheet linked to that business, using only the link saved in State: `which: 'sheet'` (plan sheet, text as displayed), `'monitor'` (monitoring sheet, raw values), `'store'` (business sheet, raw values) or `'ops'` (operations sheet, raw values). Returns `{ linked, name, url, readAt, sheets }` |
| `storewrite` `{ biz, ops, kv }` | Writes the app's changes into the business sheet linked as `store` on that business: rows upserted or deleted by the ID in column A (only the app's own tabs and cells are written: columns and formulas you add are kept), and Business tab values. Refuses the Fin Tracking sheet and Command Center Data. |
| `save` `{ rev, state }` | Saves business data, or returns `{ conflict, state, rev }` if another device saved first |
| `signout` | Ends the session |

`fin.stats` mirrors the sheet for the current budget month: the Dashboard KPIs and tables (categories, sources, subcategories), the Monthly rows, Wealth, Zakat and the savings plan.

## Flow
1. **Google sign-in** is always the first page. Until `docs/config.js` is filled in, it says the app is not connected yet.
2. Then the 6 tabs open: 5 business tabs plus Financial Manager. Each has a folder in Drive/Command center.
3. **Financial Manager** reads the Fin Tracking sheet directly from Drive. There is never an upload.
   The other tabs store their data in Command Center Data, and get linked to their folders' documents as those come in.

## Files
```
docs/                 the web app (GitHub Pages publishes this folder)
  config.js           connector URL + Google sign-in client ID (not secret)
  index.html, css/, js/app.js
  js/fin-engine.js    finance engine, shared with Apps Script
backend/              the connector: copies of the Apps Script files
  Code.gs, appsscript.json   (+ FinEngine.gs = docs/js/fin-engine.js, Seed.gs kept private)
```
After editing the app, bump the `?v=` numbers in `docs/index.html` so browsers fetch the new files.
