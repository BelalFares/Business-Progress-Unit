# Belal T. Fares · Command center

One web app to run a full-time job and several ventures side by side, plus a personal finance dashboard.

```
Browser (GitHub Pages)  →  Apps Script connector  →  Google Drive
                                                      ├─ Command Center Data (business data, access list)
                                                      └─ Fin Tracking (finance, read-only)
```

- **Data lives only in Google Drive.** This repo holds code only: no plans, no finances, no emails.
- **Only approved accounts can sign in.** Google sign-in is checked on the server against the **Access** tab; anyone else gets "not approved". Removing an email locks it out immediately, even mid-session.
- **Finance is read-only.** No code path writes to Fin Tracking, and the business-sheet writer refuses it by ID. The connector writes only to its own sheet, to a business sheet linked on a business (`store`), and to the input cells of an operations sheet (`ops`).

## Tabs
- **Business tabs**: Overview, Milestones, Actions (Kanban with dependencies), Decisions, Daily log, Dependencies & risks, Team. With a **business sheet** linked (`store`), that sheet is the master copy and every change is written back to it. When a newly linked business sheet is still empty (headers only), the records the business already has are written into it instead of being cleared; this happens only on the first read of that link.
- **Operations sheet** (`ops`, on a venture): a workbook with Dashboard, Monthly, Sales, Products, Production, Warehouse, Materials, Purchases, Expenses, Suppliers and Factories tabs, read live. The tab bar then has two groups: **Operations** (Overview, Sales, Products, Production, Materials, Money, Partners) and **Tracking** (the business tabs). Rows of its tables are added and edited in the app, one row at a time: only input cells are written, never a column the sheet works out (one that holds the same formula on most rows), so the sheet's own formulas do every calculation. Tabs, headers and Dashboard labels are found by name. Totals are the workbook's own; the app adds only counts and plain sums. Edit business keeps a list of **Operations sheets** (`opsFiles`: a name and a link per row); with two or more, a **File** picker in the business header sets which one is the `ops` link, and the app then reads and writes only that file.
- **Collections** (`collections`, a Drive folder link on a venture): one folder per season (e.g. *Summer 2027*); in each season, one folder of photos per group (Boys, Girls, Unisex…) and a Google Sheet of the models. The sheet's **Model** column names each model like its photo (`Boy 1 (white striped shirt…)` ↔ `Boy 1.jpeg`); age-range columns (`0-3`, `3-6`, … `2-3`) are ticked for the sizes it comes in (months until a range starts below the previous one, then years); any other columns (gender, fabric…) are shown as written. The tab shows a season strip (the newest season opens first), filters by group and size, lookbook cards with a size ladder, a full-size viewer (← →), a size map and the fabrics. A new season folder that follows the same layout shows up by itself. Read only: photos are sent by the connector, resized by Drive, only when they are inside the linked folder, and kept on the device until sign-out.
- **Feasibility study** (`sheet`, on a venture without an operations sheet, e.g. Mirsal): the study workbook, read live and read-only (values as displayed). The tab bar then has two groups: the **study** (Summary, Inputs, Market, Business model, Operations & costs, Monthly model, Statements, Indicators, Brands, Questions & checks, All tabs) and **Tracking** (the business tabs). Tabs are found by their Arabic names and rows by their labels; the study's text is shown right to left as written. Charts compare the three scenarios (pessimistic, expected, optimistic); a pill shows whether the study's own checks (Reviews tab) all read zero. Linking a study removes that business's starter sample records (IDs with `_seed`).
- A business sheet may leave out tabs it does not need (for example Transactions): the app neither reads nor writes a tab that is not there.
- **Job tab** (a business of kind `job`): a monitoring Overview, Meetings (minutes with date, time, attendees, and linked actions, decisions and questions), Actions, Decisions, Questions, People & access (an onboarding tracker per team member), Knowledge, Data & models (the linked plan sheet, read live and read-only) and Log. With a **monitoring sheet** linked, that sheet is the master copy: the tab is filled from it (one tab per section, one row per record, linked by IDs), and every change made in the app (add, edit, mark done, delete) is written back into it, row by row, matched on the ID in column A. Only the app's own columns are written; columns you add stay untouched. It shows a sheet check for rows it cannot link. Timer sessions stay in the app.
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
| `plan` `{ biz, which }` | Reads every tab of a sheet linked to that business (up to 64 columns), using only the link saved in State: `which: 'sheet'` (plan sheet or feasibility study, text as displayed), `'monitor'` (monitoring sheet, raw values), `'store'` (business sheet, raw values) or `'ops'` (operations sheet, raw values). Returns `{ linked, name, url, readAt, sheets }` |
| `opsschema` `{ biz }` | The tables of the operations sheet linked as `ops`: per table its header row, last row, and per column whether it is worked out by the sheet and its dropdown (a list, or the IDs of another tab). |
| `opswrite` `{ biz, edit }` | Adds, edits or clears one row of a table of the operations sheet. `edit: { tab, row (0 adds), expect: [column A, column B as read], values: { header: value }, remove }`. Writes only input cells, as raw values; refuses a column the sheet works out, a changed ID, a row that changed since it was read, Fin Tracking and Command Center Data. A full table grows by one row that takes the formulas of the row above. |
| `storewrite` `{ biz, which, ops, kv }` | Writes the app's changes into the business sheet linked as `store` on that business (or, with `which: 'monitor'`, into the monitoring sheet of a work business: Meetings, Actions, Decisions, Questions, People, Knowledge and Log only, no Business values): rows upserted or deleted by the ID in column A (only the app's own tabs and cells are written: columns and formulas you add are kept), and Business tab values. Refuses the Fin Tracking sheet and Command Center Data. |
| `collections` `{ biz }` | Lists the collections folder linked as `collections`: `{ linked, name, url, readAt, seasons: [{ id, name, url, created, groups: [{ name, url, items: [{ id, name, mime, v }] }], sheets: [{ name, url, tabs: [{ title, gid, values }] }], loose }] }` (sheet values as displayed). |
| `collimg` `{ biz, id, size }` | One photo of that folder, resized by Drive (longest side `size` px): `{ id, mime, data }` (base64). Refuses any file outside the folder. |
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
