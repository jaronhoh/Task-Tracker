# PRD — Phase 2: Log Time

**Date:** 2026-10-19 (MYT)  
**Product:** Existing Task Tracker ChatGPT Sites React + D1  
**Baseline:** Production Sites Version 12, as recorded in `docs/PROJECT_STATUS.md`  
**Requirement source:** User-confirmed Phase 2 conversations through 2026-10-19  
**Status:** User-approved functional scope; documentation only until implementation, tests, merge, Sites deployment and production verification each succeed  
**Target:** Existing Site project `appgprj_6ad0f51ede5c8191bb6ab29c1b9b8979`, not a replacement Site

## Current effective requirements index (added 2026-11-05)

This is an **append-only** PRD. Historic acceptance text remains for traceability but is not always the current approved UI. Read the latest `docs/PROJECT_STATUS.md` for release evidence.

| Revision | Effective status | Rule |
|---|---|---|
| §1–§7 Phase 2 core | Released at Sites v13 | Log Time workspace, linked/custom logs, grouping, validation, Task Time Spent; original Edit/Delete dialog references are historical where superseded below. |
| §8 CR-017–019 | Released at Sites v14 | Independent search, Edit ordinary-field Auto Save, explicit atomic Save Time, row double-click/Enter; **old Edit/Delete table-action claims are superseded by §9**. |
| §9 CR-020/021 | Released at Sites v15 | `Date | Hours` heading; five-column Log Time table with no Actions/Edit/Delete buttons. |
| §10 CR-022/023 & H0–H4 | **Draft PR #20; NOT LIVE** | New Deleted this-Malaysia-week card uses task End; 12-hour picker; reliability, backup/access, touch/midnight and maintenance. Do not claim published until a new native Sites release is verified. |
| §14 CR-027 — Log Time comment column and Task Title dropdown headers | **MERGED: PR #29; CI 109/109 PASS; Sites deployment pending** | Six-column Log Time table with saved comment; labeled Task Title / Task Description / Customer Name columns in both editors; no new data fields. |
| §13 CR-026 — Daxonet Personal Workspace UI | **DEPLOYED: Sites v17, 2026-12-15 11:57 MYT; CI 109/109 PASS** | Rename application, show bundled app version, keep workspace tabs aligned with logo including mobile; dedicated Deleted history; unified AM/PM time picker for Log Time and Close/Delete; Task Title above Customer. |
| §12 CR-025 — Header tabs + minimal footer | **Included in Sites v17 release per recorded source mapping; CR-025 CI 108/108 PASS** | Header workspace tabs moved right; header badges removed; footer displays bundled app version and actual build time. Sites version remains separately tracked. |
| §11 CR-024 — Internal API Only | **Request guards TESTED in draft; native Owner authorization NOT VERIFIED** | No public/third-party API offering; preserve strictly protected same-site React→D1 internal endpoints; verify owner-only API authorization separately for all routes. |

## 1. Objective and scope

Add an independent **Log Time** workspace for dated time entries while keeping all existing Task Tracker capabilities. Log Time shares the existing Customer master. A time entry may link to an existing eligible Task Tracker task or contain a **one-off Custom Task**; only linked entries contribute to that Task Tracker task's displayed **Time Spent**.

**In scope:** Two top-level workspace tabs; Log Time Today / This Week / Show All Data views; summary cards; date-grouped table; New/Edit/Delete dialogs; keyword-searchable Task Title/Customer/Activity controls; editable copied task details; time and overlap validation; safe persisted Log Time CRUD; Task Tracker aggregate Time Spent; compatibility, browser testing, and existing Site deployment.

**Out of scope:** A separate Customer master; creating a Task Tracker task from Log Time; a reusable Custom Task catalog; automatic mutation of a Task Tracker task's description/note/tracker link/status from Log Time; overnight multi-date entries; future work-date entries; deployment of abandoned legacy Express/PocketBase app.

## 2. Module plan and dependencies

| ID | Module | Main responsibility | Depends on |
| --- | --- | --- | --- |
| F01 | Workspace navigation | Top-level Task Tracker / Log Time tabs, preserve original Task Tracker | existing React layout |
| F02 | Log Time data & APIs | Additive D1 persistence, CRUD, validation, association integrity | existing task/customer APIs, D1 |
| F03 | New/Edit Log Time | Popup dialog, searchable fields, copy-on-select, Custom Task | F02 and existing searchable selectors |
| F04 | Task association & Time Spent | Aggregate/recompute linked time into Task Tracker view | F02 |
| F05 | Log Time views & dashboard | Date accordions, Today/This Week/All, table, summary cards | F02 |
| F06 | Cross-cutting QA and release | Automated/browser acceptance, safe additive migration, existing Site publish | F01–F05 |

**Recommended order:** F02 → F03/F04 (parallel once API contract is agreed) → F01/F05 → F06. Keep UI, API, D1 and deployment evidence separately verifiable.

## 3. Existing architecture facts and preserved behavior

- Current GitHub `sites/react-d1/db/schema.ts` has task fields `task_id`, `customer_name`, `task_title`, `task_description`, `note`, `tracker_link`, `status`, `created`, `end`; Customer key is `name`. Reuse these actual mappings, **not** a speculative `discussion` column.
- Existing `sites/react-d1/lib/rules.mjs` enumerates `Work in Progress`, `Pending with Customer`, `KIV`, `Closed`, `Deleted`. The user's shortened “Pending” means existing **Pending with Customer**. Never silently change status constants.
- Only `Work in Progress`, `Pending with Customer`, `KIV` are eligible in the **new-log/choose-new-task** selector. `Closed` and `Deleted` are not selectable for new associations. Existing linked logs remain editable/deletable after a task is Closed, retaining their task identity for history.
- Existing Task Tracker UI, task status, time controls, task IDs/sequence, task/customer rows, colors, filters, weekly rules, exports, owner-only access, API business logic and prior CR-001–CR-016 behavior stay intact except the approved Time Spent presentation and required safe reference guards.
- Use existing Sites `DB` D1 binding and additive versioned migrations; no reset/seed/reimport or modification to already-applied migration history.

## 4. Functional requirements

### F01 — Workspace navigation

- Add a new **top-most** two-tab navigation `Task Tracker | Log Time`. The existing Task Tracker retains its current view tabs and behavior within its own workspace.
- Match Version 12 typography, components, responsive design, customer colors, modal/alert behavior, accessible keyboard focus and Light/Dark theme. Preserve existing preferences.
- **AC-F01-01:** Switching workspace tabs does not unexpectedly alter saved tasks or log data; desktop/mobile/light/dark and keyboard interaction work.
- **AC-F01-02:** All previously existing Task Tracker actions remain usable.

### F02 — Log Time record model, persistence and validation

Each Log Time row has its **own immutable identifier** (not a Task Tracker task ID), with:
 
| Field | Type / rule |
| --- | --- |
| Customer Name | Required; same existing Customer master, stored association; from linked task auto-populate and lock; Custom Task user-selectable |
| Task Title | Required; linked Task Tracker task title OR one-off Custom Task title |
| Task Description / Comment | Editable optional long text; initially copied from linked `task_description` |
| Note | Editable optional text; initially copied from linked `note` |
| Tracker Link | Editable optional HTTP(S) URL; initially copied from linked `tracker_link` |
| Activity | Choice from the exact eleven options defined in F03 |
| Date | Required Malaysia work date `YYYY-MM-DD`, default today; today or past only, no future date |
| Start Time | Required 24-hour local time `HH:mm` |
| End Time | Required 24-hour local time `HH:mm`, **strictly later** than Start Time on the same Date |
| Spend Time (Hour) | Read-only, derived from End minus Start; display decimal hours (e.g. 09:00–10:30 = 1.50) |
| Task link | Nullable stable `task_id`; set only for an actual Task Tracker task; null for Custom Task |
| Record metadata | Preserve created/updated timestamps and any revision/integrity tracking required for safe concurrent updates |

**Rules:**
1. Each row belongs to exactly one Date; **overnight logging is forbidden**. For overnight work, users record two separate dates.
2. No overlapping intervals on the **same Date**, across all subjects and customers, for this single-owner Log Time. Adjacent intervals where one ends exactly when the next starts are allowed. Validate both on add and edit (excluding the edited row itself); enforce at the **server/D1 transactional boundary**, not UI-only, including concurrent writes.
3. Users may backfill past Dates or record for today; **future Dates are invalid**. Do not silently impose an unapproved extra ban on future clock times within today.
4. Save rejects invalid/missing Customer, Subject, Activity, start/end/date or unsafe URL as appropriate; preserve dialog draft and show informative validation.
5. Customer must refer to the shared Customer master. Prevent referential damage when deleting/renaming customers also used by Log Time; follow/extend existing server-side transactional safety guards.
6. Store durations in precise minutes/integer seconds (implementation choice; avoid cumulative floating-point drift); display hours to 2 decimals. Recalculate from persisted intervals, do not trust client-submitted hours.
7. Log Time edits may alter the linked task, including changing from Task A to Task B, or to Custom Task. Keep the Log Time record ID unchanged. Revalidate eligibility for any **newly selected** task; retained historical Closed-task links remain editable without being treated as new association.
8. On deletion, remove only the selected Log Time row and recalculate projections; no Task Tracker task deletion or Customer deletion is implied.
9. **Data integrity decision for engineering review:** Task deletion/soft-deletion/customer rename interactions with existing linked Log Time must preserve historical logs and avoid orphaning/silent cascade. Stop for user clarification before introducing an irreversible change to current task deletion semantics.

**AC-F02-01:** Valid add/edit/delete and persistent reload work with exact fields, history and nonduplicated IDs.  
**AC-F02-02:** Same-day overlap and overnight/future-date invalid records fail at UI/API/D1; adjacent and past-day entries succeed; concurrency does not bypass overlap guard.  
**AC-F02-03:** Shared Customer integrity, auth and task association protections hold under API calls, not UI-only.  
**AC-F02-04:** Existing production task/customer records, IDs, sequence, schema history, access and configuration are preserved after the additive migration.

### F03 — New/Edit dialogs and Subject selection

- Existing-style **Popup Dialog** for `+ New Log Time` and for Edit; no mandatory inline editing.
- Dialog fields in this order: Customer Name, Task Title, Task Description / Comment, Note, Tracker Link, Activity, Date, Start Time, End Time, Spend Time (Hour).
- **Task Title Dropdown**: instant case-insensitive substring keyword search across **three visible columns**: `Task Title | Description | Customer`. New selection options are only active statuses defined in §3.
- At the **top of the Task Title Dropdown**, show `+ Add Custom Task` **independently of keyword filtering/no matches**. This creates a one-off title in the **current Log Time form**, not a reusable saved option and **not** a Task Tracker task. Future forms must type it again.
- Selecting a Task Tracker task copies **Customer Name, Task Title, task description, Note and Tracker Link** into the form. Customer is locked while a task is linked. The copied description/note/link are editable **only for this Log Time**; no writes back to Task Tracker originals.
- On edit, changing from one tracker task to another recopies the new task's fields; if the current form has user-edited content that would be overwritten, require a clear **confirm or cancel** prompt. Activity, Date, Start and End stay unchanged.
- Switching from tracker task to Custom Task **preserves** existing Description, Note, Tracker Link, Activity, Date, times and Customer, **unlocks** Customer, and removes the tracker-task link. Custom Task Customer is **required** and may be changed.
- Historical log linked to a now-`Closed` task remains visible and editable/deletable. Its saved title and task association must not vanish from the editor merely because Closed tasks are excluded from **new choice lists**. When intentionally changing to another Task Tracker task, only currently eligible non-Closed/non-Deleted tasks can be newly chosen.
- **Activity**: searchable dropdown with exactly `Design`, `Setup`, `Development`, `Testing`, `Support`, `Question`, `Deployment`, `Traveling`, `Fine tuning`, `Meeting`, `Other`. Do not invent new options.
- Customer dropdown uses exactly the same Customer dataset and searchable/selectable behavior as Task Tracker. For linked tasks it is read-only; for Custom Task it is required/selectable.
- Tracker Link retains existing optional URL validation, safe rendering and clickable-link handling. Do not turn plain untrusted text into unsafe navigation.
- **AC-F03-01:** Three-column search, top Custom Task command, no-result command visibility, auto-populate mapping and linked Customer lock all work.  
- **AC-F03-02:** One-off Custom Task never appears in Task Tracker or as a reusable dropdown option; its saved Log Time remains readable/editable.  
- **AC-F03-03:** Edited copied details do not alter task originals; replacement confirms before overwriting edited contents; linked → custom retains values and unlocks Customer.  
- **AC-F03-04:** All 11 Activity options, keyboard/touch, Light/Dark, mobile dialog fit and validation are tested.

### F04 — Task Tracker `Time Spent` aggregation

- Show **Time Spent** for Task Tracker tasks as the sum of all currently persisted Log Time durations with a matching stable `task_id`, across **all dates**, including logs previously associated while task was open and later closed.
- Custom Task logs have null task link and **never** contribute to Task Tracker Time Spent.
- Changes, deletion and task reassociation must immediately reflect correct totals: Task A → Task B subtracts from A/adds to B; linked → custom subtracts from old; deleting subtracts; modifying dates/times recalculates.
- Prefer a derived/read aggregation or another concurrency-safe invariant rather than overwriting task fields; choose implementation that prevents stale totals, double counting and arbitrary writes to task business fields. Do not increment the existing task ID sequence for Log Time.
- Closed linked task permits editing/deleting **historical** logs, and its total changes accordingly; Closed task is **not** available for new log creation or reassignment.
- **AC-F04-01:** Example linked task 1h on Monday + 2h Tuesday reports **3.00h**; independent task logs cannot affect it.  
- **AC-F04-02:** Edit/delete/retarget and closed-history corrections immediately display exact totals, never negative or double counted.  
- **AC-F04-03:** All existing Task Tracker status and task-mutation logic remains intact.

### F05 — Log Time views, dashboard and table

- Within Log Time workspace show view tabs exactly **`Today | This Week | Show All Data`**; tab scope is based on each log's work **Date**, not created timestamp.
- Week runs Monday 00:00 through next Monday 00:00 in Malaysia (UTC+08), consistent with existing Tracker weekly semantics.
- Dashboard cards, visually consistent with Task Tracker: **`Total`** = total number of Log Time **records** (not distinct Task Titles), **`Today`** = total logged hours for today's work Date, **`This Week`** = total logged hours in current Malaysia week. Implementation should make dashboard scopes explicit; no unapproved customer grouping.
- Log Time table uses **date-only Accordion grouping**, default Date descending (newest first); within each date prefer ascending Start Time as readable daily chronology. Header presents the date and corresponding day's **total spent hours**. Supports collapsing/expanding, responsive behavior, and existing theme.
- Confirmed **compact columns only**: `Time (Start–End)`, `Task Title`, `Customer`, `Activity`, `Spend`, `Actions (Edit/Delete)`. Date appears as group header. Description, Note and Tracker Link live inside the detailed popup rather than as always-visible table columns.
- **AC-F05-01:** Today/This Week/All scopes, totals and Malaysia calendar boundaries are correct for records created later than their work date; Total counts records, not unique tasks.
- **AC-F05-02:** Date grouping, daily duration totals, descending-date sort, table compact columns, expanded/collapsed state and actions work on desktop/mobile and both themes.
- **AC-F05-03:** Saved descriptions, notes and links remain accessible in Edit; original Task Tracker dashboard and view tabs are unaffected.

### F06 — Quality gates, deployment and evidence

- Implement only in existing `sites/react-d1/` React + Worker/API + D1. No legacy `app/` development. Add only versioned, backward-compatible database migration(s) required for a new Log Time table, indexes, sequence if justified. **Never truncate or overwrite existing D1**.
- Regression: 56+ baseline API/D1/weekly suite, existing React components and 9+ browser scenarios, then Phase 2-specific validations, transactional race tests, status eligibility/closed-history, cross-module Time Spent, customer deletion protection, date boundaries, URL safety and search.
- UI acceptance: real Chromium **1440px desktop and 390px mobile** × Light/Dark, all tabs/cards/dialogs/confirmations/keyboard/touch. No production CRUD tests; use isolated local D1 fixtures.
- Prepare read-only **full-row** production baseline: existing tasks/customers, app_sequence, app_revision token/value, full access policy, DB/schema state and Site URL. A new Log Time table must initially be empty unless existing legitimate data is independently evidenced; no test seeds. Additive schema differences are expected and must be enumerated; legacy rows/data must match predeploy baseline.
- PR/merge is distinct from Sites deployment. Deploy **existing** Sites project only when CI and browser gates succeed, migration is proven additive, a rollback plan exists and there are no outstanding irreversible-data blockers. Preserve exact existing Site URL, owner-only policy, secrets, D1 binding and historical tasks/customers. Record real GitHub SHA, Sites source SHA, version/deployment ID/time (MYT), data reconciliation, browser evidence and add to `docs/PROJECT_STATUS.md`.
- **AC-F06-01:** CI/build/browser passes; additive migration verified in isolated D1; no production task/customer record corruption, task ID resequencing or permission changes.
- **AC-F06-02:** Actual existing-Sites release and live browser acceptance explicitly verified, with before/after D1 and access checks and documented rollback; otherwise label deployment **Not verified / Not done**.

## 5. Core workflow / acceptance examples

1. Create linked entry for existing eligible `JXM / Prepare FDD`: choose searchable task → copied description/note/link/customer, locked customer → choose Activity and Date → 09:00–10:00 → 1.00h → save. On another day add same task 2.00h: tracker displays 3.00h.
2. Create `Internal Meeting` using **top** `+ Add Custom Task`, choose shared `MySelf` Customer and Meeting Activity. Saved row persists, Task Tracker unchanged; on a fresh dialog no reusable `Internal Meeting` option was created.
3. Edit linked entry from Task A to eligible Task B: confirmation before discarding modified auto-populated text; new task values copied, customer changed and locked, Activity/Date/times retained; cumulative hours removed from A and added to B.
4. Edit Task A-linked entry to one-off Custom Task: copied description/note/link/customer retained, customer unlocked, task link cleared; Task A's aggregate reduced.
5. Close a Task Tracker task with historical logs: absent from new Subject choices; existing log can still be edited/deleted and correctly adjusts displayed total.
6. Same-date `09:00–11:00` and `10:00–12:00` conflict; `11:00–12:00` is valid. `23:00–01:00` and future Date invalid; past Date allowed.
7. Today/This Week depend on Date and local Malaysia calendar boundaries, not created_at. All Data includes historical entries; daily Accordion shows exact total.

## 6. Engineering decisions not yet independently confirmed

These items are **not user-approved new business rules** and must be resolved by examining existing code and data-safety behavior; do not silently substitute guesses:
- **D001 (High, integrity):** Exact treatment of Task Tracker `Deleted`/hard deletion when linked Log Time exists. Required invariant: never orphan or silently cascade-delete historical time logs or lose their task identity. Favor a blocking referential guard for destructive deletion until a safe and reviewed approach is established; ask the user before changing existing deletion semantics.
- **D002 (Low, presentation):** How to display Time Spent in existing Task Tracker table/cards and format 0h, long durations and rounding without crowding mobile. Keep this strictly presentational, visually consistent with existing UI.
- **D003 (Low, dashboard presentation):** Scope independence of dashboard cards when different Log Time view tab is selected; avoid replacing their explicitly named Total/Today/This Week meanings. Validate expected counters in UI acceptance.
- **D004 (Medium, draft UX):** Task title selection when a dialog has unsaved edits and a new task is chosen; confirmation must preserve cancel path and all other form fields.

## 7. Traceability and release status

- Scope reviewed and approved through multiple user confirmations on 2026-10-19; includes options **A/B** for Custom Task one-off, independent popup editing, compact table, no-overlap, same-date only, past-date-only, copy-on-select and locked linked Customer.
- This document approval is **not** implementation, PR merge, test, D1 migration, Sites version, or live release.
- Existing release baseline remains **Sites Version 12** until independently verified otherwise.
- Canonical project history: `docs/PROJECT_STATUS.md`. Keep past completed CR-005–CR-016 and released versions unchanged, not reopened.


## 8. Approved Phase 2 follow-up — Log Time UX parity with Task Tracker (2026-10-19 MYT)

**Approval:** User requested all three enhancements, then explicitly selected option **A**: **existing Log Time records opened in Edit Dialog must use Auto Save** for ordinary editable fields; **Date / Start Time / End Time are saved together using Save Time**. These requirements extend the existing Phase 2 PRD, without reopening completed original F01–F06 scope. **Implementation pending.** The latest GitHub-recorded production baseline is **Sites Version 13** (2026-10-19); verify live before any new release.

### CR-017 / F05 extension — Log Time Search Bar

- Add a visible Log Time search bar with **Search** and **Clear** buttons, consistent with Task Tracker's existing global search UI, keyboard Enter-to-search, empty/reset state, theme styling, and mobile responsiveness.
- Search the **Log Time records themselves**, independently of Task Tracker's search state. Case-insensitive, partial keyword/substring matching across **Task Title, Customer Name, Task Description/Comment, Note, Activity and Tracker Link**. Include Date text where practicable without changing stored date formats.
- Search is scoped to the current **Today / This Week / Show All Data** Log Time view and preserves its existing date-range eligibility; **Search** applies the query and **Clear** restores the unfiltered rows in the current view. The search query must not alter persisted data.
- Retain date-only Accordion groups, descending date order, ascending Start Time inside each day, and correct **filtered** daily subtotals. Preserve top-level Dashboard card meanings (Total = all Log Time record count, Today/This Week = all relevant work-date hours) independently of search; do not relabel them as filtered counts without a further user decision.
- Show an accessible **No results found** message for zero keyword matches without suggesting the underlying Log Time database is empty. Do not change Task Tracker's own global search functionality.
- **AC-CR-017-01:** Search by partial Customer/Task/Activity/Description/Note/Tracker Link finds matching rows, case-insensitively, within the selected view. Clearing restores prior view contents.
- **AC-CR-017-02:** Date group headers, filtered daily hours, chronological order, dashboard totals, dropdowns, and Task Tracker independent search continue to work; no-result and mobile/keyboard/theme states are tested.

### CR-018 / F03 extension — Auto Save in Edit Log Time only

- **Only existing Log Time records** (`Edit Log Time` dialog) auto-save ordinary editable fields, using the existing **Task Tracker Edit Task** interaction pattern. **New Log Time** continues to use an explicit **Save Log Time** / Create action; merely opening a blank New form or typing a draft must not persist a record.
- **Auto-save upon blur** for text input/textarea edits: **Task Description/Comment, Note, Tracker Link**, and the free-text **Custom Task Title**. Selectors (**Activity**, **Customer when Custom**, and **Task Title/association**) save when selection is committed, not on search keyword typing. Customer remains locked for linked tasks.
- The existing task-selection/autopopulate and safety contract remains: switching linked task A → B copies title/description/note/link/customer, subject to existing **confirmation before overwriting edited content**; commit the entire logical association change **atomically** and recalculate both related Time Spent totals. Switching to a one-off Custom Task retains existing copied content and Customer, unlocks Customer, and safely removes prior link. Do not silently persist an incomplete Custom Task title before it has a valid value.
- **Date, Start Time and End Time are intentionally excluded from per-field Auto Save.** Users edit these as one draft and click a distinct **Save Time** action. Save Time submits the three values in **one atomic update**, validates Malaysia date rules, end > start, same-day-only, no overlaps (including concurrent editors), and recomputes derived duration and linked Task Tracker Time Spent. Changing date/time input or leaving either time field without clicking Save Time must **not** persist any partial time change.
- Prevent draft loss and race conditions: serialize normal field saves against each other and Save Time, and use the current `updated`/revision conflict protection (`expectedUpdated`) so one save cannot revert another. Preserve authoritative server-returned values; avoid partial snapshots, stale overwrites, duplicate updates or repeated Time Spent accumulation.
- UI displays a clear **Saving… / Saved / Save failed** state. On validation/API/conflict failure, retain the user's input and display a meaningful error, with retry or safe reload path; do not show success before a server acknowledgment. On dialog close, wait for in-flight saves or warn appropriately, preventing silent loss. The edit dialog must not require the old overall **Save Log Time** button for fields that are auto-saved; **Save Time** remains explicit for the three time fields.
- Editing historical Log Time linked to a **Closed** task stays allowed; auto-saving textual changes must not silently relink it, reset copied values or change Task Tracker's original task content. Deleting a log remains separately confirmed and recalculates derived totals.
- **AC-CR-018-01:** Existing log text/textarea blur and dropdown selection persist immediately and survive close/reopen and refresh; no global Save Log Time action is required for these fields.
- **AC-CR-018-02:** New Log Time requires explicit Save Log Time; invalid/unfinished new drafts are never auto-created.
- **AC-CR-018-03:** Date, Start, End edits do not persist on blur; Save Time atomically validates and updates duration; overlap/overnight/future-date failures leave existing persisted time and task totals unchanged.
- **AC-CR-018-04:** Rapid sequential edits, API failure, stale revision, changing linked tasks, customer lock, custom titles and Closing with in-flight requests do not lose data or miscount linked Time Spent.
- **AC-CR-018-05:** Distinct save statuses and failure messages are accessible in Light/Dark desktop/mobile dialogs.

### CR-019 / F05–F03 extension — Double-click Log Time row to edit

- Reuse existing Task Tracker table row interaction: **single click selects/highlights the Log Time row**, **double click opens that row's Edit Log Time Popup Dialog**, and **Enter** on a keyboard-focused selected row opens the same dialog. The existing row **Edit** button remains available; **Delete** remains available with its existing confirmation.
- Use the row's stable Log Time `id`, not a date/row index, to prevent opening the wrong record after sorting, search or view change.
- Do not trigger accidental edit when users click **Delete**, **Edit** or date-group expand/collapse buttons; interactive button events must not bubble into row double-click behavior. Keep visible focus/selection indication and appropriate `tabIndex`, `aria-selected` and labels.
- Reuse the single existing Edit Dialog and CR-018 Auto Save behavior. Do not create duplicate dialogs, alter Log Time grouping, or change Task Tracker's existing double-click support.
- **AC-CR-019-01:** Single click selects; double click or keyboard Enter opens the correct Log Time with all saved values; Edit/Delete controls retain their original behavior.
- **AC-CR-019-02:** Correct under filtered rows, grouped dates, Light/Dark, 1440px desktop and 390px mobile; touch access via Edit button remains usable.

### Release and regression safety for CR-017–CR-019

- Modify the **existing Sites React + D1 project** in `sites/react-d1/`, preserving existing production deployment, full customer/task/log data, IDs, revision/sequence, URL, DB, secrets, access and config.
- Prefer reuse of the current `LogTime.tsx`, `TaskTable.tsx`, `Editors.tsx`, `SearchPicker` and `createSaveQueue` patterns; inspect actual repo implementation before coding. The existing `PATCH /api/log-time/:id` supports partial changes via merge-then-validate but must be checked for revision-safe queued Auto Save; **do not assume API robustness without tests**.
- No new D1 schema or migration should be required for these **UX-only** changes. If implementation uncovers an unavoidable migration, stop and validate its necessity and safety before production.
- Run existing 90-test baseline plus targeted automated API/D1/React and real Chromium acceptance; verify 1440px desktop / 390px mobile × Light/Dark, keyboard/touch, date filters, error/retry/conflict, atomic Save Time, activity/subject/customer dropdowns, customer guard and all original Task Tracker regressions.
- Use isolated local/test D1 for **all mutation testing**. Production verification is read-only. For a verified production update, record **separate** GitHub implementation PR/merge and actual Sites version/source SHA/deployment ID, authenticated browser acceptance, before/after full-row equality for tasks, customers, Log Time, task sequence/revisions and unchanged owner-only access.
- No code/test/merge/Sites change is asserted by this PRD requirement update alone. Proposed next Site release number is **14** only if deployment tooling assigns it; never label deployed before direct evidence.

## 9. Approved Log Time compact-table UI correction — CR-020 and CR-021 (2026-10-19 MYT)

**Source:** Direct user request to improve Log Time date Accordion visual separation and remove redundant table actions now that double-click edits work. **Baseline:** Verified production Sites Version 14 (see the latest `docs/PROJECT_STATUS.md` release entry). These two rules **supersede** earlier §4 F05 and §8 CR-019 wording which required an `Actions` column and visible Edit/Delete buttons. The rest of Phase 2 remains unchanged.

### CR-020 — Date Accordion header separates date from total time

- Show each Log Time Date-group heading with an explicit, legible **vertical separator** between date and the total hours for the visible records under the selected Log Time view/search, e.g. **`2026-10-19 | 3.75h`** rather than `2026-10-19 3.75h`.
- Use the existing Accordion typography, spacing, theme color, indicator and padding. Separator must remain visible and aligned in both expanded and collapsed states, Light/Dark and 1440px/390px layouts.
- Do not modify the Date key, time rounding, date sorting, duration aggregation, Time Spent synchronization or Search Bar/filter semantics.
- **AC-CR-020-01:** Date and exact day subtotal are distinguishable with `|` in Today, This Week and Show All Data, including when keyword search narrows visible records.
- **AC-CR-020-02:** Collapse/expand, horizontal scroll and date-group full-width alignment still work; no cropped labels or theme regressions.

### CR-021 — Remove redundant Log Time table Actions column

- Remove the **entire `Actions` column** from the Log Time table: header, Edit button and Delete button; no empty trailing action cell. The compact table has **exactly five columns**: `Time (Start–End) | Task Title | Customer | Activity | Spend`.
- Date-group Accordion header cells span **five**, not six, table columns. Do not change existing Task Tracker table columns/actions.
- Keep row **single-click selection**, **double-click to Edit Log Time Popup**, and **keyboard Enter** on a focused row opening the same existing editor. Preserve CR-018 ordinary-field Auto Save and separate explicit Save Time, including historical Closed task associations. Date-group toggle must not open the editor.
- **Delete is not needed in the Log Time table UI.** Remove the now-unreachable frontend Log Time delete dialog and related state. Do **not** automatically delete historical records or change the underlying server API, permissions, migration, data retention, or D1 data as part of a presentation-only request.
- **AC-CR-021-01:** Exactly five header labels and five data cells per visible Log Time row, date-group colspan=5; no `Actions`, `Edit`, or `Delete` row buttons, including after searching or changing views.
- **AC-CR-021-02:** Both double-click and Enter still open the correct saved entry, with Auto Save and Save Time intact. A user can collapse or expand a date group without editing the row.
- **AC-CR-021-03:** All existing time logs remain unchanged. Backend delete support is untouched; this CR removes the Log Time **UI exposure** only. Desktop/mobile/browser tests should no longer assume table Edit/Delete buttons exist.

### Delivery and release safety

- Restrict implementation to `sites/react-d1/` React UI and necessary tests; no D1 migration or backend mutation needed.
- Run TypeScript, builds, React/API/D1 regressions and actual Chromium 1440px/390px × Light/Dark. Update pre-existing browser tests that used the old Edit/Delete controls; use double-click/Enter and verify rows remain in D1.
- Commit via GitHub PR, then **separately** deploy to the *existing* owner-only Sites project; preserve URL, DB binding, all task/customer/log records, original task IDs, sequence, revision/token and access/configuration. All acceptance mutations belong in isolated test D1; production checks must be read-only.
- A GitHub merge is **not** a Sites deployment. Only record an actual new Sites version when the native deploy succeeds and after-release data integrity checks are evidenced.

## 10. Coordinated improvement scope — CR-022/023 and H0–H4 (2026-11-05)

**Status: USER REQUEST AND CR-022 OPTION B CONFIRMED; PARTIAL IMPLEMENTATION IN OPEN DRAFT PR #20; NOT MERGED OR DEPLOYED.** The user requests the two capabilities below and completion of outstanding P1/P2 and Sprint 1–4 audit work as one coordinated delivery. Existing production evidence remains Sites Version 15. Do not confuse this specification with a released build.

### CR-022 — Deleted card in Weekly Task and Current Week Status

- Add a summary card for the Task Tracker **Deleted** status to both **Weekly Task** and **Current Week Status**, matching the existing shadcn summary-card visual language and the currently supported logical-delete status. The user's term "Delete" is interpreted as the existing **Deleted** status card, **not** as a destructive Delete button; confirm label if needed.
- **Resolved D-022-A — user chose B (2026-11-05):** In both Weekly Task and Current Week Status, the **Deleted** card counts only tasks with status `Deleted` whose **End Date/Time** falls within the current Malaysia week, Monday 00:00 inclusive through next Monday 00:00 exclusive (Asia/Kuala_Lumpur). Deleted tasks from older/other weeks and Deleted tasks with a missing End do not count. The same week logic must be timezone-independent.
- **Resolved D-022-B — agreed card UX carried from the preceding proposal:** The Deleted card behaves like existing summary cards: click filters the table to the same matching Deleted tasks under the current keyword search; click it again to restore the ordinary Weekly/Status view. Existing Overall Total/All and other status card counts must remain unchanged. Filtering and Excel export should reflect the selected visible group.
- Acceptance: both views show the approved correct count; searching, grouping, weekly calculations, row editing, and Excel export retain consistent approved scope; tests cover old-week and current-week Deleted, missing End, no matches, mobile/desktop and Light/Dark. Never physically delete data.

### CR-023 — AM/PM picker for Log Time Start and End

- Replace type-only HH:mm Start Time and End Time fields in **New Log Time** and **Edit Log Time** with selectable **12-hour hour/minute/AM-or-PM picker controls** (hours 1–12, minutes 00–59, AM/PM) usable on touch and with keyboard. Do not require manual typing as the sole method.
- Keep precise 1-minute values, including midnight/noon. UI examples: 12:00 AM -> existing API 00:00; 12:00 PM -> 12:00; 01:30 PM -> 13:30. Convert existing saved HH:mm to picker fields. **No D1 migration or stored format changes.**
- In New Log Time the user still clicks Save Log Time. In Edit Log Time, Date/Start/End must only persist atomically via **Save Time**, not when choosing a picker option. Keep existing date, time overlap, no-overnight, duration calculation, linked Time Spent and conflict validation unchanged.
- Acceptance: round-trip exact minute/noon/midnight values; correct AM/PM display in both dialogs at 1440px/390px, Light/Dark and touch/keyboard; read-only historical data unchanged after deploy.

### One coordinated H0–H4 hardening delivery

Use the existing health audit at docs/analysis/Task_Tracker_Project_Health_Audit_2026-10-21.md, reproducing issues with isolated test data before fixing. Avoid speculative expansions.

| Stage | Items | Definition of done |
|---|---|---|
| H0 preflight | SEC-01 public GitHub visibility and sensitive content review; DEPLOY-01 actual native Sites v15/permissions/D1 recheck | Current permission/release evidence; **no automatic repo visibility change, data exposure, or Git history rewrite**. Owner authorization required to change visibility. |
| H1 / Sprint 1 | REL-01 PATCH succeeds but refresh fails, REL-03 POST succeeds but refresh fails, REL-02 premature Linked->Custom unlink | Distinguish database write result from refresh error, prevent duplicate POST, preserve drafts, test retry/timeout/conflict/close. **Open D-REL-02:** approve delaying unlink until a valid Custom Task Title is committed atomically; do not silently change association semantics. |
| H2 / Sprint 2 | DATA-01 secure backup and isolated restore drill, QA-01 anonymous/non-Owner denial, RECOVERY-01 safe correction procedure | Actual supported backup/restore mechanism, restore equality checks, unauthorized access denial; **requires native environment/owner access** and never tests by changing production data. |
| H3 / Sprint 3 | UX-01 touch-only editing with actionless table, UX-02 MYT midnight and week rollover | Real touch acceptance plus clock/visibility tests; ask permission before changing single-click/touch edit gesture or restoring any action. |
| H4 / Sprint 4 | DOC-01 README/PRD current state, PERF-01 synthetic 100/1,000/10,000 logs, OPS-01 monitoring/release/rollback checklist, stale React migration PR #2 review | Aligned documentation, measured repeatable performance, safe minimal optimizations if justified, verified operations checklist; do not merge stale PR blindly. |

**Scope boundary:** The health audit's PRODUCT-01 Log Time Excel Export and custom date-range filter were optional feature ideas, not established defects. They are not approved by the request to "fix bugs"; request separate confirmation before building them. Do not reintroduce the Log Time table Delete UI removed by CR-021.

### Verified draft implementation and remaining operational acceptance (2026-11-05)

Draft PR #20 includes the CR-022 approved **B** current-week End selection and clickable filter, CR-023 explicit native AM/PM dropdowns, REL-01/03 truthful saved-vs-refresh behavior and REL-02 safe deferred Linked→Custom confirmation (if no valid Custom Task Title is committed, original association is preserved).

To resolve UX-01 without reintroducing an unwanted Action column, a **mobile-only Edit Selected Log Time** button outside the five-column table is available after selecting a row. Desktop double-click and keyboard Enter are unaffected. Touch emulation is tested, but real-phone acceptance is **not** yet verified.

H4 source maintenance includes a weekly Monday 09:00 Malaysia GitHub Actions regression, optional manual run, short evidence retention, and isolated D1 100/1,000/10,000 synthetic log volume testing. These are *source/CI checks*, not real production health monitoring. Actual encrypted production backup/restore, Sites access control negative testing, authorized native deployment, actual phone acceptance and production D1 row preservation remain blocking operational checks. See `docs/PROJECT_STATUS.md` and issues #21–23.

### Quality and release gates

- Keep existing production URL, Site project, D1 binding, task/customer/log rows, IDs, sequence, revision, environment and Owner-only access unchanged unless user expressly approves a safe change.
- Test real build/TypeScript, full API/D1/React and Chromium regression with 1440/390 widths and Light/Dark, explicit 12h/24h boundary checks, failure injection, summary-card period rules, touch, midnight, backup restoration and synthetic-volume checks. Label tests not actually executed as NOT VERIFIED.
- Use reviewable GitHub changes/PRs; even if one release is preferred, deployment requires all blocking tests/permissions and approved decisions. Separately publish to the **existing** Sites project and verify actual version/deployment ID, authenticated UI, and full D1 pre/post equality. GitHub merge never proves Sites release. If an operational/native step is not possible with available tools, report the blocker, not a fabricated successful result.

## 11. CR-024 — Remove External API Access; keep protected site-internal APIs (2026-11-05)

**Approval:** User confirmed **Option A**. This requirement is **approved**; it is a new change request to be developed/verified as part of existing Draft PR #20. **The current draft includes request-integrity protections; identity authorization, real Sites checks and production deployment remain unverified.** The last native-verified production baseline is Sites Version 15.

### 11.1 Objective and scope

- Task Tracker is a **single-owner browser application**, not a general-purpose REST API product or an integration platform. There shall be **no separately advertised, documented for consumer use, shared-key or anonymous/third-party API service**.
- **Keep the operational internal API paths** needed by the existing React frontend to read and write data in D1. These HTTP requests continue to exist and their URLs remain technically addressable: the product requirement is **access restriction**, *not removing every /api URL*.
- Preserve native **ChatGPT Sites Owner-only access policy for both page and API endpoints**, and add or verify server-side request authorization as supported by the real Sites runtime. Non-owner/anonymous users may not read private data **or** mutate it by manually requesting an API URL.
- Internal requests from the authorized browser must continue to work for Task Tracker, Customer Management, Log Time, customer rename, linked Time Spent, logical Deleted status, search/filter, Excel export and date/time edits.
- No new public API keys, service accounts, shared developer tokens, API portal, external webhook, external integrations, cross-origin API consumers or third-party automation are part of this scope. **Do not replace Sites owner access with an app-wide secret embedded in frontend JavaScript.**

### 11.2 Existing route inventory — retain as internal functionality

Based on existing `sites/react-d1/lib/service.mjs`, `lib/handler.mjs` and React's `frontend/src/lib/api.ts`:

| Family | Representative existing internal HTTP operations | CR-024 decision |
|---|---|---|
| Tasks | GET/POST `/api/tasks`; GET/PATCH/DELETE `/api/tasks/:taskId`; PATCH `/api/tasks/:taskId/time` | **Retain** for the authorized site, including logical Delete and Time edit. |
| Customers | GET/POST `/api/customers`; PATCH/DELETE `/api/customers/:name`; PATCH `/api/customers/:name/color` | **Retain** for authorized site-only operations and existing referential checks. |
| Log Time | GET/POST `/api/log-time`; PATCH/DELETE `/api/log-time/:id` | **Retain the existing backend contract** under Owner-only authorization; CR-021's UI removal of row Delete buttons still applies. Any physical deletion policy is a separate approval. |
| Health | GET `/api/health` | Retain minimum health functionality as required by the app/CI; do not reveal customer data, internal credentials or platform configuration. Verify correct access policy on the live Site. |

This is an **API exposure/control** change, not an instruction to delete D1 tables or a database migration. Do not assume any additional third-party integration exists without code evidence.

### 11.3 Security and exposure requirements

1. **Hosting access boundary:** Verify actual deployed Sites Owner-only policy on `/` and `/api/**`; there must be **no route-level bypass** that exposes API JSON even when the page requires login. If native Sites only protects the HTML shell and cannot protect API routes, a **real server-side fail-closed authentication boundary** must be implemented using platform-supported identity/session verification **before** release; do not invent a header, static secret, unsupported identity API or security claim.
2. **Anonymous/non-owner negative access:** For every read/write route family (including ID-specific, color, Time and DELETE variants), ensure unauthorized requests are rejected before any database read/write. For mutation checks, use an isolated environment or a provably rejected request; **never run an unauthorized destructive request with uncertain access against production D1**. A URL being inaccessible through generic web search is **not** proof of HTTP 401/403.
3. **Owner positive access:** An authenticated Owner session can still create, read and update records through the existing React workflows, including search, Log Time Save Time and linked Time Spent. The application must not require direct cross-origin network access or developer API keys.
4. **Browser request integrity:** For state-changing operations evaluate and implement suitable server-side CSRF/session protections supported by native Sites, as needed. CORS, Origin/Referer, a client-added header, obscured paths, or a JavaScript-bundled token **alone** are not authentication or authorization. Use strict allowlisting of methods/routes and prevent credential leakage, while preserving legitimate owner use.
5. **No API commercialization/public documentation:** Review any currently active integration exposure, deployment configuration, public documentation and credentials for removal/deprecation. Retain archived historical docs clearly labeled as historical. Do not claim an external API has been removed unless the audit finds one and verifies its removal.
6. **Security boundary accuracy:** An authenticated Owner can still send HTTP requests to the same internal endpoints using legitimate authorization. "No external API" means **no public or separately supported third-party API service**, *not* a mathematical guarantee that an authenticated owner cannot issue a direct HTTP request.

### 11.4 Acceptance criteria

- **AC-CR-024-01:** No public/anonymous API functionality and no third-party API integration or distribution remain in the current deployment contract; documentation describes internal endpoint use accurately.
- **AC-CR-024-02:** Real native Sites evidence verifies Owner-only protection on root and API routes. Anonymous and non-Owner requests cannot obtain task/customer/log data; write routes cannot be exercised outside authorized identity. Record HTTP status and absence of private records **without publishing actual response content to GitHub**.
- **AC-CR-024-03:** Owner end-to-end CRUD and error/retry behavior work on React, including task/customer/log-time creation/editing, existing logical task Delete, custom-task switching and five-column Log Time table. CR-022/023 regressions must remain green.
- **AC-CR-024-04:** No new D1 migrations, no data deletion or reset, no change to task IDs, sequence/revision token, Owner-only access lists, existing Site project/URL or other production configuration without separate explicit approval.
- **AC-CR-024-05:** TypeScript, isolated API/D1/React/Chromium tests and security-negative tests pass; deploy to **existing Sites** only after actual native authenticated checks and full secure backup, then verify pre/post all-field production D1 equality and record exact deployment IDs.
- **AC-CR-024-06:** If native Sites authorization evidence or required integration removal cannot be established, mark CR-024 **BLOCKED / NOT VERIFIED**, and do not claim public API exposure was eliminated or Site published.

### 11.4a Implementation checkpoint — application request-integrity layer (2026-11-05)

The current draft branch now contains `sites/react-d1/lib/request-policy.mjs` and calls it from `lib/handler.mjs` **before any D1 access or queued task mutation**. It rejects browsers that explicitly identify a cross-site/same-site context with Fetch Metadata, rejects mismatched/malformed `Origin`, requires `application/json` for POST/PATCH and returns no-store, same-origin resource and nosniff headers. It keeps the existing internal API routes and database schema unchanged. `test/security.test.mjs` exercises rejection without a database and confirms a valid same-origin-shaped local session can still use task CRUD.

**Crucial limit:** Origin and Fetch Metadata are **request-integrity signals, not identity**. Requests without these signals (including direct command-line HTTP calls) are not authenticated by this code. Native Sites **Owner-only** enforcement on `/api/**` remains a release-blocking unverified requirement, not an achieved property. The implementation does not remove any active external integration because one has not been established from the inspected active route code; confirm true deployed exposure in the Sites owner console.

### 11.4b Native production anonymous-read evidence (2026-11-05)

The first real external read-only negative check **passed** on the currently deployed Owner-restricted Site: GitHub Actions [run 41990957290](https://github.com/jaronhoh/Task-Tracker/actions/runs/41990957290) sent 20 **unauthenticated GET** requests (10 routes: home, health, tasks, customers, log time and non-existent detail/time/color paths; each under ordinary headers and spoofable same-origin-shaped metadata). **All 20 responded HTTP 401** without reporting response bodies. This supports **AC-CR-024-02 for the tested anonymous GET cases only**.

It does **not** prove that a **logged-in non-Owner** would be rejected, nor that POST/PATCH/DELETE methods are blocked before production D1 writes; no production mutation was attempted. Actual authenticated owner-positive acceptance, Site version/access-policy/DB binding inspection, recoverable backup/restore, and original-Site publish remain pending. Keep AC-CR-024-02/03/05/06 open until all remaining evidence exists. This probe measured the **currently deployed version**, not the unreleased draft PR.

### 11.5 Dependencies, decisions and release sequencing

- **H0 / QA-01 / Issue #21** is now a **mandatory CR-024 acceptance dependency** covering server-side API authorization for all path families and direct non-Owner/anonymous requests.
- **DATA-01 / Issue #22** requires real off-repository production backup and detached restore validation before publish.
- **Issue #23** covers real-device mobile checks and authorized same-Site deployment.
- Keep Draft PR #20 open until CR-024 technical design is implemented/verified and the above release gates are satisfied. **No API route removals or changes to production are authorized by documentation-only changes.**


## 12. CR-025 — Header navigation and minimal footer (2026-11-06)

**Source:** User's annotated screenshot and explicit instruction `更简洁，ABCD`. **State:** implemented and merged to GitHub `main` via [PR #26](https://github.com/jaronhoh/Task-Tracker/pull/26), exact tested Head `887de68594d2eea4ade2083bd8444415d06b8fcb`, [CI #42150978484](https://github.com/jaronhoh/Task-Tracker/actions/runs/42150978484) **108/108 PASS** (20 frontend, 69 API/D1, 19 Chromium). **NOT DEPLOYED**. Production remains saved Sites v15 after v16→v15 rollback.

### 12.1 UI scope (F01 / cross-workspace layout)

- **Header:** move the existing `Task Tracker | Log Time` workspace tabs from the page-content top-left to the **right side of the global top header** (in the space formerly occupied by the current API/time status text). Keep the existing logo/title/subtitle at left and the theme toggle at right; adapt spacing/wrapping for mobile.
- **Remove header labels only:** hide `API Connected` and `Malaysia Time · UTC+8` **from the visible UI**. Do **not** remove or disable the underlying website-internal API, connectivity, Malaysia-time calculations or D1 persistence.
- **Footer:** one compact metadata line. Implementation displays `App v<package version> · Updated YYYY-MM-DD HH:mm MYT`, where both values are embedded into the **running app bundle** at build from `package.json` and real Vite build timestamp (or reproducible `SOURCE_DATE_EPOCH`). It is **not** a ChatGPT Sites v15/v16/v17 release number; this distinction is explicit through the `App` prefix. The Sites active deployment version cannot be automatically sourced from the currently documented public runtime APIs and is **not invented**. Build time is fixed until a new build, not the browser wall clock. The earlier `v15` example was illustrative and is superseded by this honest source contract.
- **Unchanged:** workspace selection/routing, Task Tracker and Log Time screens, search, tables, data, status filters, existing API calls, D1, time-zone semantics, Light/Dark toggle and Owner-only permissions.

### 12.2 Acceptance criteria

- **AC-CR-025-01:** Both workspace tabs appear inside the top-right global header on desktop and mobile and retain switching behavior, focus and active-tab styling. Old content-area navigation does not remain duplicated.
- **AC-CR-025-02:** Neither `API Connected` nor `Malaysia Time · UTC+8` appears in the header; internal API actions still work and stored/calculated times remain Malaysia time.
- **AC-CR-025-03:** Footer displays one concise `App vX.Y.Z · Updated YYYY-MM-DD HH:mm MYT` line based on the actual app bundle package version and build timestamp; no hard-coded Sites v15/v16, latest-saved-version inference, or dynamic wall clock. Actual native Sites release numbering requires a separate authoritative deployment metadata source and is not claimed.
- **AC-CR-025-04:** Responsive header, theme toggle, Task Tracker and Log Time flows, keyboard accessibility, light/dark mode, D1 records and Owner-only access remain intact; affected UI tests pass.
- **AC-CR-025-05:** Develop/test/commit in Chat-first workflow. **Do not publish automatically**: existing production must stay on active saved Sites v15 until the user explicitly requests a later Sites deployment and the original-Site source update path is genuinely available. Record GitHub vs active Sites versions separately.


### 12.3 Delivery evidence (2026-11-06)

- **GitHub:** [PR #26](https://github.com/jaronhoh/Task-Tracker/pull/26) MERGED; merge SHA `41b66fceb74fc267f076a9307fe0120be829188a`; exact CI Head `887de68594d2eea4ade2083bd8444415d06b8fcb`.
- **Tests:** [Sites React acceptance Actions #42150978484](https://github.com/jaronhoh/Task-Tracker/actions/runs/42150978484) success: TypeScript, React build, React/model tests **20**, API/D1 **69**, Chromium browser tests **19**; total **108/108**, 0 failures. Chromium covers 1440/390 widths, theme retention, header navigation, removed text, fixed footer, and no duplicate tabs.
- **Scope:** `frontend/src/App.tsx`, `frontend/src/styles.css`, `frontend/src/lib/release-meta.ts`, `frontend/vite.config.ts` and scoped automated tests. **No D1 schema change.**
- **Native Sites:** **NOT DEPLOYED** by GitHub merge. Existing production active **saved v15** after explicit rollback; latest saved source **v16** is separate. Future Work/Sites deployment must verify the actual original-Site hosted source and requires explicit user intent.

## 13. CR-026 — Daxonet Personal Workspace UI changes (2026-12-15)

**Source:** New direct user request dated 2026-12-15. **Delivery policy:** implement and update GitHub in current Chat; Work only when genuinely necessary for actual Sites deployment. Keep original Site, Owner-only restrictions and D1 `DB`.

### 13.1 Product identity and navigation

- Application name / browser title: **Daxonet Personal Workspace**. Individual navigation tabs retain the labels **Task Tracker** and **Log Time**.
- Display a visible app code version next to the brand and retain the existing footer showing `App vX.Y.Z · Updated YYYY-MM-DD HH:mm MYT`. The version is the running build/package number, **not** the native Sites saved/deployed version.
- The Task Tracker and Log Time workspace tabs remain on the **same header row as the logo** at desktop and phone widths. Preserve the theme switcher and avoid horizontal page overflow; small screens may condense typography.

### 13.2 Deleted Task block and view

- Preserve the existing **Deleted** week-based summary filter and soft-delete status. Add a dedicated **Deleted** Task Tracker view/tab exposing **all historically deleted tasks**, irrespective of the current Malaysia week; permit search, sort, pagination and export.
- Dedicated view displays deleted records without physically deleting D1 rows. Existing task restore/edit capabilities remain available through authorized flows.

### 13.3 Unified selectable time entry and form order

- Log Time creation/edit uses **one visible time value field per Start/End**. Activating the field opens a selector with **Hour, Minute, AM/PM** options; AM/PM is chosen from a list, not typed. Preserve minute-level precision, `HH:mm` API payload, Malaysia timezone, duration calculation, validation and existing Save Time semantics.
- Task **Close/Delete** (and Edit Time) uses the **same shared time-field picker**, with an explicit date field as appropriate and existing Created/End chronological validation. Save is explicit; no status or time changes until submission.
- In Log Time creation/edit, **Task Title *** appears **before Customer Name ***. Selecting a linked Task continues automatically filling and locking the Customer field; custom task selection remains supported.

### 13.4 Acceptance criteria

- **AC-CR-026-01:** Brand and document title read `Daxonet Personal Workspace`, version is visible and matches bundle `package.json`; no confusion with native Sites versions.
- **AC-CR-026-02:** At 390px and 1440px widths, both workspace tabs appear on the logo row, are usable via keyboard/touch, and do not cause horizontal page overflow.
- **AC-CR-026-03:** Deleted history shows all status-`Deleted` tasks across weeks and searches/sorts/exports without changing persistent records; weekly Deleted card retains existing week-End semantics.
- **AC-CR-026-04:** Log Time Start/End and Task Close/Delete time fields display a single 12-hour time value and allow selection of hour/minute/AM-PM without typing; backend data remains 24-hour HH:mm and invalid time ranges are refused.
- **AC-CR-026-05:** Log Time Task Title precedes Customer Name, retains linked-task auto-fill, custom task entry and automatic saving rules.
- **AC-CR-026-06:** No D1 schema changes, production data mutation, URL/Owner-only access changes or Sites publishing as a side effect of GitHub implementation. Original-Site deployment must be separately validated and reported.

### 13.5 Delivery status

- GitHub implementation: [PR #28](https://github.com/jaronhoh/Task-Tracker/pull/28) **MERGED** to `main`, merge SHA `6a5042df541a913cc83dfdccc42895b4f321fb11`; tested head `8cd2583153f63d0727adb318cccf9ea7cdbb1250`.
- Exact-head [Sites React acceptance CI #49456632509](https://github.com/jaronhoh/Task-Tracker/actions/runs/49456632509) **SUCCESS**: 20 React/model tests + 69 API/D1 tests + 20 Chromium browser tests = **109 passed, 0 failed**. Includes 390px and 1440px header behavior, existing Log Time regressions, historical Deleted view and new Close/Delete AM/PM time-picker save test.
- Production native Sites version/deployment: **not changed by this GitHub work**. GitHub merge does not publish the Site. Keep original project, current v15 deployment (last user-relayed verification), latest saved v16 and D1 separate.

### 13.6 Production release — 2026-12-15

Supersedes the pre-deployment status in §12 and §13.5. Per the latest [PROJECT_STATUS.md](./PROJECT_STATUS.md) deployment report, the original Site published saved **v17** at **11:57 MYT** with application **v0.2.0**, GitHub release commit `6a5042df541a913cc83dfdccc42895b4f321fb11`, Sites source `7c02c9028446af6466be024840439604dc322a25` and Deployment ID `appgdep_6b20ba8050048191a0d9945917a2d71d`. GitHub ancestry comparison confirms the CR-025 merge is an ancestor of the deployed GitHub release commit (behind 0). The merged CI #49457008415 succeeded. The report records unchanged URL, Owner-only policy, D1 binding, five visible tables, and matching revision/sequence, with no migrations or production edits. Live checks covered heading/version, task loading, Deleted navigation, Log Time, field order and Start Time picker. Full row parity, live write flows, and anonymous API denial were not independently verified for v17. The native release record was read from GitHub; this Chat did not independently operate the production Site. Historical pre-release evidence remains above.


## 14. CR-027 — Log Time comment column and Task Title dropdown headers (2026-12-15)

**Source:** User's new request after Sites v17 deployment. **Workflow:** development, tests and GitHub updates in Chat; deployment through Work only when required. Preserve original Site, Owner-only and D1 DB.

- Add **Task Description / Comment** immediately after **Task Title** in the Log Time table across Today, This Week and Show All Data. Six columns: Time (Start–End), Task Title, Task Description / Comment, Customer, Activity, Spend. Display the Log Time record's existing saved `taskDescription`, not a live lookup of the linked task; preserve multiline text and display an em dash when blank. Date group heading spans all six columns. Keep row edit behavior and horizontal scrolling on narrow screens; preserve search, totals and no row-level Edit/Delete actions.
- In both **New Log Time** and **Edit Log Time**, the Task Title dropdown shows the column labels **Task Title**, **Task Description**, **Customer Name**, aligned with their existing row values. The header remains visible while options scroll, is not selectable, and column meanings are available to screen readers through option labels. Preserve keyword search across all three fields, active-task filtering, keyboard navigation and Add Custom Task. Other dropdowns keep their existing layout.
- App package version advances from 0.2.0 to 0.2.1; the native Sites deployment version remains separate. No D1 migrations, API or persistence changes.

**Acceptance:** Chromium tests at 1440px/390px in light and dark themes cover the six-column table, multiline saved comment, search, original task preservation, date group span, scroll container, aligned dropdown headers in both dialogs, non-selectable headings, and existing linked/custom edit flows. Require successful CI before merge. No production deployment is implied by merge.


### 14.1 Delivery evidence

- [PR #29](https://github.com/jaronhoh/Task-Tracker/pull/29) merged into main as `c957f195947066d0021571bc5ab08e6238b642dc`.
- [CI #49462374899](https://github.com/jaronhoh/Task-Tracker/actions/runs/49462374899) SUCCESS at tested head `15d1bfe2161f0611ac3fd8c5eaba6f056a9a3133`: 20 frontend/model + 69 API/D1 + 20 Chromium = **109/109 pass**; final framework build passed. All seven changed files were compared against the merge commit and are byte-identical.
- Native Sites deployment **not performed** in Chat. Last documented production remains Sites v17 / App v0.2.0; CR-027 candidate is App v0.2.1. Work deployment must use the original project's source workflow and verify source mapping, URL, Owner-only policy and D1 binding.
