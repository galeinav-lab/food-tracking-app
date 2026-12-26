# NutriTrack — Architecture & Context

> **Read this first** before adding or changing a feature. It's a high-level orientation map:
> where things live, how data flows, and the rules that must not be broken. For specifics,
> open the file it points to. Structure is kept accurate; fine details may drift — trust the code.

---

## 1. Overview

A mobile-first nutrition tracker. A user onboards (body stats + weight goal), the app uses AI
to set daily nutrition **goals**, then they **log meals** (parsed by AI), **water**,
and **weight**. The dashboard shows the day's calories/macros vs goals, a **weekly calorie-deficit**
ring, a **calorie-goal streak**, and history.

Alongside the nutrition side sits a **workout tracker**: the user's own routine, dated workouts (sets,
reps, kg, optional RIR, and cardio), a weekly sum-up, records and per-exercise progress. It meets the
energy system in exactly one place: a cardio's calories can be added to that day's burn (§7.2).

**Core flow:** Register → Onboarding (AI computes goals) → Dashboard (log meals via the
`+` button, water on its card, pick a day in the week strip) → Track daily goals + weekly deficit → History.

**Navigation:** a fixed bottom nav with five slots — **Home · History · `+` (logging sheet) ·
Workouts · Settings**. The `+` button offers Meal, Saved, Scan and Photo; workouts are logged from the
Workouts tab. Weight is *not* in the nav: it lives behind a **Track Weight**
row in Settings (§6). The theme picker (**Customize**, `/settings/customize`) is a Settings row too.

---

## 2. Tech stack

- **Frontend:** Create React App + TypeScript, React 19, react-router v7, **Redux Toolkit (auth only)**,
  **recharts** (charts/rings), axios. Design system v4 via CSS custom properties
  (`design-system/nutritrack/MASTER.md`): Light / Dark / System mode × Lime (default) / Blue / Purple /
  Orange accent, chosen per device on the Customize page (§6).
- **Backend:** Node + Express 5 + TypeScript (OOP, class-based), **Mongoose** (MongoDB), JWT auth,
  bcrypt, helmet, express-rate-limit, Joi validation.
- **External:** **Anthropic API** (Claude) for food parsing + goal calculation.
- **Hosting:** MongoDB **Atlas** (db) · **Render** (backend) · **Vercel** (frontend).

---

## 3. Repo layout (monorepo)

```
food-track-project/
├── README.md         What the app is, how to run it and its tests
├── backend/          Express API (compiles to dist/ via tsc; run: npm run dev | build+start; tests in tests/)
│   └── src/
│       ├── models/       Mongoose schemas + the shared error classes (client-error.ts) + enums
│       ├── services/     Business logic (the real work) — one class per domain
│       ├── controllers/  Thin HTTP layer: read req, call service, send envelope
│       ├── routes/       Express routers; map URL → controller method
│       ├── middleware/    auth (token), validation (Joi), errors, rate-limit, admin, logger
│       ├── validation/   Joi schemas per domain
│       ├── types/        Backend-only TS interfaces (inputs, results)
│       ├── utils/        energy.ts (BMR/deficit math), streak.ts (streak rules), workout-stats.ts (workout rules), date-tz.ts (tz-safe dates), app-config.ts
│       ├── views/        error-report-view.ts (HTML admin inbox as a string)
│       ├── config/       db.ts (Mongo connect)
│       ├── app.ts        Express app: middleware order + route mounts + error handlers
│       └── server.ts     connectDB() then app.listen(PORT)
├── frontend/         CRA app (builds to build/)
│   └── src/
│       ├── components/   One folder per component (Component.tsx + Component.css)
│       ├── services/     API layer (http-client + one *.service.ts per domain) + seams
│       ├── models/       TS interfaces mirroring backend responses
│       ├── store/        Redux Toolkit (auth slice, typed hooks, store, auth-bridge)
│       ├── context/      refresh-context.tsx (selectedDate + refresh signal — NOT Redux)
│       ├── styles/       colors.ts (var(--token) names for recharts/SVG + chart motion), theme.ts (mode/accent)
│       └── utils/        date.ts (tz-safe dates, mirrors backend date-tz.ts), workout-draft.ts / routine-draft.ts (form state → save request)
├── design-system/    nutritrack/MASTER.md — tokens, surface tiers, shared UI blocks (source of truth)
├── docs/screenshots/ The README's pictures (retake: `shoot.mjs docs/screenshots tools/ui-check/jobs/readme.json`)
└── tools/ui-check/   Dev-only screenshot tooling (mock API + headless Chrome); not part of any build
```

---

## 4. Backend architecture

**Layering (strict):** `route → controller → service → model`.

- **`BaseController`** (`controllers/base-controller.ts`) — every controller extends it; owns the
  response **envelope**: success = `{ success:true, data }`, error = `{ success:false, error, status }`.
- **`BaseService<T>`** (`services/base-service.ts`) — abstract generic repository (findById/create/
  deleteById); domain services extend it and pass their Mongoose model to `super()`.
- **Controllers are thin** — parse `req`, call a service, `sendSuccess`, `catch → next(err)`. No business logic.
- **Services hold all logic** and are exported as singletons (e.g. `foodService`).
- **Middleware** (`middleware/`): `tokenMiddleware.validateToken` (JWT gate, sets `req.user`; also checks that
  the user still exists, because a token outlives a deleted account: no user = 401, a database error = 500),
  `validateBody(schema)` (Joi, strips unknown keys), `errorMiddleware.catchAll` (global handler,
  registered LAST), `authLimiter` (rate-limit on auth, per IP),
  `deleteAccountLimiter` (5 password attempts per 15 min, per user), `adminMiddleware` (error-inbox key), `logger`,
  and — scoped to the `/api/saved-foods/scan-label` path **only** — a 10mb `express.json()` parser
  registered *before* the default one (the default 100kb limit would 413 a label photo before any
  handler runs; body-parser marks the body read, so the default parser below it skips that path).
  **Replicate this for any future image-upload endpoint** — and keep the large limit path-scoped, never
  global.

**Request lifecycle (typical authed call):**
`helmet → cors → express.json → logger → router → tokenMiddleware (401 if bad JWT or no such user) →
validateBody (400 if invalid) → controller → service → model/Mongo → sendSuccess`.
Any throw / `next(err)` → `errorMiddleware.catchAll` (logs 5xx fully; in prod hides 5xx detail).

**Mounts** (`app.ts`): `/api/auth`, `/api/food`, `/api/goals`, `/api/onboarding`, `/api/weight`,
`/api/user`, `/api/exercise`, `/api/water`, `/api/saved-foods`, `/api/strength`, `/api/workouts`, `/api/error-report`,
plus public `/api/health`.

⚠️ **`/api/exercise` is not part of workouts** — it is the calorie-burn log. See §7.3 before touching either.

**`/api/strength`** (the exercise library: strength + cardio) mirrors the standard shape: the whole router
is behind `tokenMiddleware`, `GET /` returns the user's exercises (optional `?muscleGroup=` filter, validated
in the controller since `validateBody` only covers bodies), `POST /` creates, `PATCH /:id` partially updates,
`DELETE /:id` removes (and takes the exercise out of the user's routines). An exercise's `kind` can't change.
`GET /starters` lists the ready-made exercises the user doesn't have yet (names compared trimmed, any case);
`POST /starters { names }` adds the chosen ones: a name outside the list is a 400, one already in the library is
skipped.

**`/api/workouts`** (routines, logged workouts and everything computed from them), also fully behind the token:

| Endpoint | Returns / does |
|---|---|
| `GET /summary/week?date=` | The Sun–Sat week of `date` and the one before: workouts, sets, volume, trained days, sets per muscle, cardio; plus the week's new records. |
| `GET /prefill?routineDayId=` | A routine day ready to log: each item with its targets, last time and suggestion. |
| `GET /exercises/:id/last` | One exercise's last time + suggestion (adding it to a workout by hand). |
| `GET /exercises/:id/progress?range=1m\|3m\|6m\|1y\|all` | Chart series in the range, all-time records, history. |
| `GET / POST /routines`, `PUT / DELETE /routines/:id`, `POST /routines/:id/activate` | Routine CRUD. A new routine becomes the active one; there is one active routine per user. |
| `GET /sessions?from=&to=&limit=`, `POST /sessions`, `GET / PUT / DELETE /sessions/:id` | Logged workouts. A single read or save returns `{ session, records, numberInWeek }`. |

`PUT /api/user/workout-preferences` saves `{ trackRir?, weightStepKg? }`. All of these use the same ownership
gate: 400 on a malformed id, 404 when missing, 403 when it belongs to someone else.

`DELETE /api/user { password }` deletes the account (§6). A wrong password is a **400**, not a 401: the frontend
logs out on every 401.

---

## 5. Data models (`backend/src/models/`)

| Model | Collection | Purpose & non-obvious fields |
|---|---|---|
| **User** | `users` | Account + `preferences.timezone` (default `Asia/Jerusalem`), onboarding `profile` (weightKg/heightCm/age/sex), `goalType`, `targetWeightKg`, `timeframeMonths`, `activityLevel`, computed `bmr` + `maintenanceCalories`, `waterTargetMl`, `onboardingCompleted`, `preferences.workouts` (`trackRir`, `weightStepKg`), `defaultCardioAdded` (the default cardio exercises were already added). `passwordHash` is **`select:false`** (never returned unless explicitly asked). `toSafeObject()` strips the hash. ⚠️ The embedded **`goals`** field is **vestigial** — real goals live in the `Goal` collection (see below). |
| **Goal** | `goals` | **The source of truth for daily targets** (calories/protein/carbs/fat/fiber). One per user (`userId` unique). Onboarding + Settings write here via `goalsService`; the dashboard reads here. |
| **FoodLog** | `food_logs` | One logged meal: `description`, `items[]` (AI-parsed, `_id:false` subdocs), `totals` (nutrition), `date` (**Date/instant**). Compound index `{userId, date:-1}`. |
| **DailySummary** | `daily_summaries` | **Pre-computed per-user/day rollup**: `totals`, `logCount`, `exerciseBurned`, plus the targets in force that day: `goalSnapshot` and `maintenanceSnapshot` (both set once on insert). `date` is a **`YYYY-MM-DD` string** (calendar day, not instant). Exists only for days **with food logs** — that's the "logged day" signal. Rebuilt from source (never hand-edited) — see recompute below. |
| **SavedFood** | `saved_foods` | A reusable food the user can re-log without an AI call: macros stored **per 100** units of its `baseUnit` (`g`/`ml`), scaled by `amount / 100` when logged. `source` records the origin (`manual` / `ai` from a parsed log / `label` from a scanned nutrition label). Index `{userId, name}`. |
| **NutritionCache** | `nutrition_caches` | Caches AI food results by a normalized key. `unique` key; **TTL index** auto-deletes after 90 days; `hitCount`. |
| **ExerciseEntry** | `exercise_entries` | ⚠️ The calorie-**BURN** log (not the workout log): `type`, `caloriesBurned`, optional `durationMin`/`note`, `date` (`YYYY-MM-DD` string). `source: "workout"` marks a row made from a workout's cardio; only the server sets it. Multiple per day allowed. Feeds `DailySummary` + the deficit. |
| **StrengthExercise** | `strength_exercises` | The user's **exercise library**: `name`, `kind` (`strength` / `cardio`; a row without one is strength) and, for strength, `muscleGroup` (back/chest/biceps/triceps/shoulders/abs/legs). Optional `sets`/`reps`/`weightKg` are only the starting suggestion for an exercise that has no logged workout. `STARTER_EXERCISES` (name + muscle group, offered and never added on their own) lives here too. `MUSCLE_GROUPS` is exported from this model and is the **single source** for the schema enum, the Joi validator and the controller's `?muscleGroup=` check (`frontend/src/models/strength.ts` mirrors it). |
| **Routine** | `routines` | `name`, `isActive`, ordered `days[]` (`name`, ordered `items[]` with an exercise and its target: sets × rep range, or minutes). Day `_id`s survive edits, so past workouts stay linked to their day. |
| **WorkoutSession** | `workout_sessions` | One **dated** workout, kept forever: `date` (`YYYY-MM-DD`, never in the future), optional `name` and routine link, `entries[]`. An entry holds `sets[]` (`weightKg` 0 = bodyweight, `reps`, optional `rir`) or `cardio` (`minutes`, `distanceKm`, `calories`, `addToBurn`, `burnEntryId`). Name, kind and muscle group are **snapshots**, so history survives a renamed or deleted exercise. |
| **WaterDay** | `water_days` | Running daily total `waterMl`. **Unique compound `{userId,date}`** → safe upsert+`$inc`. |
| **WeightEntry** | `weight_entries` | `weightKg`, `date` (`YYYY-MM-DD`). **Unique `{userId,date}`** → one per day (re-log overwrites). |
| **AiRequest** | `ai_requests` | One row per call to the Anthropic API: `userId`, `createdAt`. Counted for the daily AI limit (§6). Index `{userId, createdAt}`; a **TTL index** removes rows after 24 hours, but late, so counting always filters by time. |
| **ErrorReport** | `error_reports` | Friends-and-family crash inbox: short `errorId`, source, message/stack, screen/route, apiUrl/status, backend error, userNote, user id/email. Secrets scrubbed before save. |

**Key design choice — DailySummary + recompute:** `foodService.recomputeDailySummary(userId, dateString, tz)`
is the **single source of truth**. It re-sums a day's `FoodLog`s + `ExerciseEntry`s from scratch and
upserts the summary (deletes it if zero logs). Every food **log/edit/delete** and every exercise
**add/remove** (also when a workout's cardio does it) calls it, so summaries can never drift. Read paths trust the summary — the weekly
deficit and the streak are both calculated from it on each request.

---

## 6. Key flows / business logic

- **AI food parsing** — `services/ai-service.ts` `analyzeFood()`. Cache-aside: normalize description →
  check `NutritionCache` → on miss call Claude with a strict JSON-only **system prompt** → **parse +
  runtime type-guard** the JSON (never trust the LLM) → write back to cache. Edits pass previous
  description as context and **bypass cache**.
- **AI limit** — 20 requests per user in any 24 hours (`AI_REQUESTS_PER_DAY` in `services/ai-limit-service.ts`),
  one total for meals, meal edits, label scans and goals. Every Anthropic call goes through
  `aiService.askModel(userId, …)`, which runs after the cache lookup and image checks, so a cached meal or a bad
  photo costs nothing. It **reserves first** (insert a row, count the window, over the limit → delete the row and
  throw `TooManyRequestsError` = 429), so two requests at once can't both take the last one; at that moment
  both can be refused. If the API call fails the row is deleted; an answer that can't be parsed still counts.
  The frontend shows the message in the form and keeps the input (the label scanner keeps the photo).
- **Saved foods + label scanning** — a `SavedFood` holds macros **per 100** units, so re-logging costs
  no AI call: `POST /api/food/log-saved` scales `per100 × amount/100` into a normal one-item `FoodLog`.
  They're created by hand, from an already-logged AI meal (`/saved-foods/from-log/:logId` — needs the
  amount that meal represented; infers it from the log's items when they're all g/ml, else **400s asking**
  rather than guessing), or from a label photo: `POST /api/saved-foods/scan-label` →
  `aiService.readNutritionLabel()`, a **vision** call with the same JSON-only prompt + runtime
  type-guard discipline as `analyzeFood`. The scan **saves nothing** — nutrients it couldn't read come
  back `null` (never invented), a per-serving label with an unknown serving size comes back
  `needsServingSize` for the UI to resolve, and the user confirms/edits in `SavedFoodForm` before the
  normal create endpoint stores it.
- **BMR / maintenance** — `utils/energy.ts` **only**. `calculateBmr` (Mifflin-St Jeor), `calculateMaintenance`
  (BMR × activity factor from `ACTIVITY_FACTORS`), `calculateEnergy` returns both rounded. Persisted onto
  the user at onboarding / activity change.
- **Onboarding goal calc** — `services/onboarding-service.ts`: AI computes goals (`aiService.calculateGoals`,
  clamped server-side to safe bounds), profile saved on User, deterministic BMR/maintenance computed via
  `energy.ts`, goals written to the **Goal collection** via `goalsService.setGoals`.
- **Recalculate targets / change goal** — the same `POST /api/onboarding`, reached from the frontend through
  `OnboardingWizard mode="update"` at **`/settings/goals/recalculate`** (under `RequireOnboarding`, so the
  `/onboarding` first-run guard is untouched). It prefills from `GET /api/auth/me`, confirms before
  overwriting, and returns to Daily Goals (or `/weight` with `?start=goal&from=weight`, the Weight page's
  **Change goal**). The water target is edited on the **Daily Goals** page (`PUT /api/user/water-target`).
- **Workout rules** — pure functions in `utils/workout-stats.ts`; `workout-service.ts` and
  `routine-service.ts` only gather the data. Volume, est. 1RM (Epley), records, week stats, suggestions and
  the next routine day are **computed on each request and never stored**, so editing or deleting any past
  workout is right on the next read. A record is strictly better than every earlier workout; the first
  workout of an exercise is a baseline, not a record. The next routine day is the one after the last day
  done, wrapping around, whatever the weekday.
- **Progression suggestion** (`suggestNext`) — from the last logged workout of a weighted exercise with a rep
  range: all planned sets done and every one at `repMax` → add the user's weight step and go back to `repMin`
  reps; fewer sets than planned → same weight, do them all (a missing set repeats the last one); otherwise the
  same weight. When the weight stays, each set gets last time's reps + 1, never above `repMax`. RIR plays no part.
  Without a range (not from a routine) → the same weight and one more rep on the first set. Bodyweight → one
  more rep per set. No history → the library row's own numbers, if it has any.
- **Cardio → calorie burn** — `workout-service.ts` creates an `ExerciseEntry` through `exerciseService` for
  each cardio that has calories and `addToBurn`, and `exerciseService` recomputes that day. Editing a workout
  replaces its burns, deleting it removes them, and a burn the user already deleted on Home counts as gone.
  Burns are taken back if saving the workout fails.
- **Workout screens** — `/workouts` (`components/workouts/`: routine card, week card, new bests, recent
  workouts), `/workouts/log` (`?day=` starts from a routine day) and `/workouts/:id/edit` (both
  `components/workout-log/`), `/workouts/:id` (`workout-detail/`), `/workouts/exercise/:id`
  (`exercise-progress/`), `/workouts/routine` and `/workouts/routine/edit` (`routine/`, `routine-edit/`; edit also
  creates), `/settings/exercises` (`exercise-library/`). `/strength` redirects to `/workouts`. The screens word
  and draw what the backend computed; they do no records or suggestion math.
- **Logging a workout** — set rows start empty with last time's numbers as placeholders, so nothing that
  wasn't done is saved by accident; **Use** fills in the suggestion, and rows left empty are skipped. A changed
  but unsaved workout is kept in localStorage under `ft_workout_draft_<userId>` (`utils/workout-draft.ts`) and
  cleared on save. `decideDraft` says what happens when a new log opens: today's draft for the same routine day
  (or no `?day=`) comes back by itself; any other one is asked about first (`draft-question/`), and nothing is
  deleted until the user picks "Start". Editing never uses drafts. After a save or delete the screen calls `bump()`, so a cardio burn shows on Home at once.
- **Exercise library** — `strength-service.ts` is plain CRUD, listed `createdAt` **asc** so the order never
  reshuffles. The first read adds a few default cardio exercises, once per user. `<ExercisePicker>` (workout log,
  routine editor) and `<ExerciseForm>` are the only places to pick or edit an exercise. `<StarterExercises>` is the
  one sheet for choosing starters, opened from My exercises and the picker; its button is prominent while the
  library has no strength exercises and gone when no starters are left.
- **Workout settings** — Track RIR and the weight step live in `User.preferences.workouts`, so they follow
  the account. Turning RIR off hides its box and its values everywhere; values already logged are kept.
- **Writing sets out** — only `setsText` / `lastTimeText` (`utils/workout-format.ts`):
  `82.5 kg × 8 · 7 · 6 (RIR 2 · 1 · 0)`, per weight group, `–` for a set without RIR, no brackets when none has it.
  They take `trackRir` (from `useWorkoutPreferences()`), so RIR is shown or hidden in one place.
- **Account deletion** — `userService.deleteAccount`: checks the password, deletes the user's rows from every model
  in `USER_DATA_MODELS`, and the `User` last, so a failure halfway can be retried. ⚠️ **Every new model with a
  `userId` must be added to that list.** `NutritionCache` stays; it isn't linked to a user. In Settings,
  `<DeleteAccountSheet>` then removes the workout draft and `ft_streak_toast` (not `ft_theme`) and logs out.
- **Expected errors** — `http-client.ts` auto-reports every failed call except 401, 429 and the statuses a call
  lists in `expectedStatuses` (e.g. 400 for a wrong password on account deletion). Those are only shown in the form.
- **Weight tracking** — the `/weight` page (log form + actual-vs-target chart + history) is routed and
  works as it always did, but it is **no longer in the bottom nav**; its entry point is the
  **Track Weight** row in Settings. Two pieces live outside the page so they exist exactly once:
  `utils/weight-chart.ts` (`buildWeightChart` — the trajectory series, y-domain and progress summary)
  and `components/weight-entry/WeightEntry.tsx` (**the only weight form in the app**). Reuse those
  rather than re-deriving the trajectory or hand-rolling a second form.
- **Weekly deficit** — pure math in `utils/energy.ts` (`computeDailyDeficit`, `computeWeeklyDeficit`);
  data gathering in `foodService.getWeeklyDeficit(userId, anchorDate?)`, exposed at
  **`GET /api/food/deficit?date=YYYY-MM-DD`**. Model: `dailyDeficit = maintenance + exerciseThatDay − eatenThatDay`
  (**signed** — surplus is negative). `weeklyDeficit` = Σ over the **Sun–Sat** week, **logged days only**
  (un-logged and exercise-only days are excluded, not treated as zero-intake). `projectedKg = weeklyDeficit/7700`.
  Week bounds via `getWeekRange` (`utils/date-tz.ts`). Maintenance source: persisted `user.maintenanceCalories`,
  else recomputed from profile via `energy.ts`.
- **Theme (mode + accent)** — per device, never on the server and never in Redux. `styles/theme.ts`
  reads/validates the `ft_theme` localStorage key (`{ mode, accent }`; anything invalid falls back to
  Light + Lime), sets `data-theme="light|dark"` (System resolved via `prefers-color-scheme`, followed live)
  and `data-accent` on `<html>`, and keeps the `theme-color` meta in step with `--bg`. A small inline script
  in `public/index.html` does the same before first paint (no light flash for dark users) — keep the two
  in sync. `index.css` only overrides tokens per `data-theme`/`data-accent`; components use `var(--token)`
  and have no per-theme styles. `colors.ts` holds `var(--token)` strings, which SVG presentation
  attributes and recharts resolve, so rings and charts follow the theme. The Customize page
  (`components/customize/`) applies each tap instantly through `setThemePrefs` / `useThemePrefs`; logout
  leaves `ft_theme` alone.
- **Streak** — pure rules in `utils/streak.ts` (`computeStreak`, `STREAK_TOLERANCE_PERCENT = 10`);
  data gathering in `foodService.getStreak(userId)`, exposed at **`GET /api/food/streak`** →
  `{ current, best, todayStatus: "not_logged" | "in_progress" | "reached" | "over" }`. A day **counts**
  when its `DailySummary` has `logCount > 0` and its calories are within ±10% (inclusive) of that day's
  target: `goalSnapshot.calories`, else the current `Goal`. Exercise never moves the target. **Today never
  breaks it**: if today counts it's included, otherwise `current` runs up to yesterday and today is pending;
  any past day that wasn't logged or missed the range ends it. `best` is the longest run ever (≥ `current`).
  "Today" comes from the user's timezone via `date-tz.ts`; days are compared as `YYYY-MM-DD` strings, so
  DST and month ends need nothing special. **Nothing is stored** (no counter on User): editing, adding or
  deleting a meal on a past day rebuilds that day's summary, so the next request is already right.
- **Streak card on Home** — `components/streak-card/` sits under the greeting and always shows the
  real current streak, whatever day the date strip has selected: it refetches on `refreshKey` only, never
  on `selectedDate`. Every motivational line lives in `streak-card/streak-lines.ts` (no AI calls); the line
  is picked from the response situation (no streak / not logged / in progress / reached / over / milestones
  3·7·14·30·50·100) and **today's date**, so it stays the same all day. Copy rules: short and warm, never
  guilt, never praise eating less, never suggest skipping food or exercising to make up for a day. When
  today is first seen as `reached`, the card raises one success toast via `toastBus`, at most once per day
  per device — remembered in localStorage under `ft_streak_toast` (`{ userId, date }`; logout leaves it).
- **BMR / TDEE on Home** — the compact weekly card's info sheet (`components/energy-details/`) shows
  BMR from `GET /api/auth/me` (the stored `user.bmr`) and TDEE as the deficit response's `maintenance`.
  Both come from `energy.ts` on the backend; the frontend only displays them.

---

## 7. Conventions & invariants (do not break)

1. **Deficit = one source of truth.** The backend `/api/food/deficit` endpoint is authoritative.
   The frontend (`WeeklyRing`, `WeeklyCalories`) does **no deficit math** — it only renders the response.
   The same holds for the **streak**: `/api/food/streak` (rules in `utils/streak.ts`) is authoritative,
   it is never stored or cached on the server, and `StreakCard` does no streak math.
2. **Workouts have ONE link to the energy system.** Workouts are dated and kept forever. The only thing in
   them that reaches calories is the cardio → `ExerciseEntry` sync in `workout-service.ts`, and it goes
   through `exerciseService`. Nothing else in workouts may read or write `DailySummary`,
   `recomputeDailySummary`, the `/deficit` endpoint or `utils/energy.ts`. Sets, reps and kilos are not
   energy and never become calories. Workout stats are computed on request (`utils/workout-stats.ts`), never stored.
3. **Don't confuse the two "exercise" features.** The names are close enough to cause real damage:
   - `/api/exercise` + **`ExerciseEntry`** (`exercise_entries`) — **dated calorie-BURN entries**;
     feed `DailySummary` and the deficit. Frontend: `components/exercise-list/` (dashboard section), which
     also shows the burns that came from a workout's cardio.
   - `/api/strength` + **`StrengthExercise`** (`strength_exercises`) — the **exercise library** that routines
     and workouts (`/api/workouts`) pick from. It has no dates and no calories.
4. **Dates are `YYYY-MM-DD` calendar strings**, computed with the shared tz-safe helpers
   (`backend/src/utils/date-tz.ts` ⇆ mirrored in `frontend/src/utils/date.ts`). Weeks are **Sunday→Saturday**
   via `getWeekRange`; both sides must use it so the strip and deficit always agree. Default tz `Asia/Jerusalem`.
5. **BMR/maintenance formula exists in exactly one place** (`utils/energy.ts`). Never re-implement it.
6. **Goals live in the `Goal` collection**, read/written via `goalsService`. Don't read `User.goals`.
   **Targets apply from today on.** `Goal` and `User.maintenanceCalories` hold only the *current* targets;
   each day's `DailySummary` keeps the `goalSnapshot` / `maintenanceSnapshot` it was logged under. Anything that
   changes targets calls `foodService.freezeTargetsBeforeToday` (pins pre-snapshot past days to the old
   maintenance) before overwriting and `applyTargetsToToday` after (`goalsService.setGoals`, onboarding /
   recalculate, activity level already do). The weekly deficit uses each day's `maintenanceSnapshot`; Home shows
   a day's `goalSnapshot` when it has one.
7. **Only auth is in Redux.** Server data (day, summaries, deficit, water, exercise, workouts) is fetched **on demand**
   in components; the day/refresh signal lives in `refresh-context` (`selectedDate` + `refreshKey`, not Redux).
8. **Ownership checks** on edit/delete: services verify the doc's `userId === req.user._id` (403 otherwise).
9. **Secrets only in env vars** (never committed). Login errors are generic ("invalid email or password") to
   avoid user enumeration.
10. **Express route order:** specific routes before parameterized ones (e.g. `/deficit` must precede any `/:id`).
11. **Theme lives in tokens only.** Never add a per-component dark/accent style or a literal colour: add or
   override a token in `index.css`. Macro, water, success/warning/error colours keep their meaning in every
   theme and never follow the accent. The accent rule holds in every theme: `--accent` is a fill,
   `--accent-ink` is text/icons/borders.
12. **After backend changes, rebuild** — `npm start` runs compiled `dist/`; use `npm run dev` (ts-node) locally
   or `npm run build` before `npm start`.

---

## 8. Environment / config

**Backend** (`backend/.env`, see `.env.example`; read in `utils/app-config.ts`):

| Var | Purpose |
|---|---|
| `MONGO_URI` | MongoDB Atlas connection string (with db name). |
| `ANTHROPIC_API_KEY` | Claude API key (food parsing + goals). |
| `JWT_SECRET` | Signs/verifies JWTs. |
| `PORT` | Server port (Render injects; local default 3000/use 5000). |
| `CLIENT_URL` | Allowed CORS origin(s) — the Vercel URL (comma-separated ok). localhost:3000 always allowed. |
| `NODE_ENV` | `production` hides internal 5xx detail (still logged). |
| `ADMIN_REPORT_KEY` | Unlocks the crash inbox (`GET /api/error-report`); unset = locked. |

**Frontend** (`frontend/.env`, `REACT_APP_` prefix; **baked in at BUILD time** — change ⇒ redeploy/rebuild):

| Var | Purpose |
|---|---|
| `REACT_APP_API_URL` | Backend base URL incl. `/api` (e.g. Render URL). Dev default `http://localhost:5000/api`. |
| `REACT_APP_TESTING` | `true` enables the crash reporter, friendly toasts, and the "Report a problem" button. |

---

## 9. How to add a feature

**Backend (per domain):**
1. **Model** — `models/x.ts` (schema + interface; add indexes; `YYYY-MM-DD` string dates for day-keyed data).
   With a `userId`: add it to `USER_DATA_MODELS` in `user-service.ts`, or it outlives a deleted account.
   An AI call goes through `aiService.askModel`, so it counts toward the daily limit.
2. **Types** — `types/x.ts` (input/result interfaces, no `any`).
3. **Validation** — `validation/x.validation.ts` (Joi schema).
4. **Service** — `services/x-service.ts` (extend `BaseService` if CRUD; all logic here; ownership checks;
   call `recomputeDailySummary` if it affects a day's totals).
5. **Controller** — `controllers/x-controller.ts` (thin; extend `BaseController`; `sendSuccess` / `next(err)`).
6. **Route** — `routes/x.routes.ts` (`router.use(tokenMiddleware…)`; **specific routes before `/:id`**),
   then mount in `app.ts`.
7. **Tests** — pure rules in `tests/unit/`, endpoints in `tests/api/` (ownership 403/404 at least). A model with a
   `userId` also needs a row in `fillAccount` (`delete-account.test.ts`), which fails until it has one.
8. **Rebuild** before running the compiled server.

**Frontend:**
1. **Model** — `models/x.ts` mirroring the response shape.
2. **Service fn** — add to the relevant `services/*.service.ts` (uses `http` from `http-client.ts`).
3. **Component** — `components/x/X.tsx` + `X.css`; `function X(): JSX.Element` (import `type JSX` — React 19).
   Read `selectedDate`/`refreshKey` from `useRefresh()`; fetch on demand with loading/error states; use
   design tokens (no hardcoded colors, and nothing per theme — §7.11); recharts/SVG colors come from
   `styles/colors.ts` (`var(--token)` strings). Reuse the shared
   UI blocks rather than restyling your own: `.btn` + variant, `.field`/`.input`/`.form-error`,
   `.card-list`/`.chip` (index.css), `<Sheet>` for any bottom sheet, `<ActionMenu>` for a card's
   actions, `<Skeleton>`/`<SkeletonGroup>` for loading, `<PageHead>` for a page with a back arrow, `<ConfirmSheet>`
   for "are you sure?", `<Switch>` for on/off (see `design-system/nutritrack/MASTER.md` §4).
   Accent rule: `--accent` is a fill; accent text/icons/borders use `--accent-ink`.
4. **Tests** — for logic in `utils/`, a `*.test.ts` next to the file.
5. **Check it visually** — `tools/ui-check/` runs the frontend against a mock API (sample data, no
   backend, no login) and screenshots routes/states at phone widths in headless Chrome; `audit.mjs`
   there checks text contrast against the rendered background and counts blurred layers. Run either in
   any theme with the `THEME` / `ACCENT` env vars (or per job `theme` / `accent`); check colour changes
   in all eight combinations. Dev-only:
   nothing in the app imports it. Usage and job format in `tools/ui-check/README.md`.

**Gotchas:** use the shared date helpers (never `new Date("YYYY-MM-DD")`); keep deficit and streak math server-side;
respect Express route order; call the recompute helper on any change to a day's food/exercise.

---

## 10. Known gaps / TODOs (intentionally incomplete)

- **Automated tests** — `npm test` in `backend/`, `npm test -- --watchAll=false` in `frontend/`.
  - *Backend* (`backend/tests/`, Jest; outside `src/`, so not in the build): `unit/` covers `workout-stats.ts`,
    `energy.ts`, `streak.ts` and `date-tz.ts`; `api/` runs `app` (never `server.ts`) on an in-memory MongoDB: the
    token gate, ownership, cardio burn, the AI limit, account deletion, starter exercises. `setup-env.ts` sets fake
    env values before the app loads, so `.env` is never used, and `anthropic-mock.ts` replaces the Anthropic client.
  - *Frontend* (next to the file they test): `workout-draft.ts`, `routine-draft.ts`, `workout-format.ts`, `date.ts`,
    the draft question and the delete-account sheet. The `jest` paths in `package.json` are there because CRA's
    Jest can't load React Router 7 by itself.
  - *Not covered:* the other screens (use `tools/ui-check/`), and real AI answers.
- **Known bug: a day starts an hour off on the two clock-change days.** `startOfDayUtc` (`date-tz.ts`) takes the
  offset at UTC midnight, which in Israel is already after the change. A meal added later for that spring Friday is
  stored an hour early and also shows up on the day before. Two `test.failing` cases in `date-tz.test.ts` hold the right values.
- **Crash-reporting is a testing-phase feature** behind `REACT_APP_TESTING` + `ADMIN_REPORT_KEY`; turn off
  for real production.
- **`User.goals` is vestigial** — the `Goal` collection is authoritative; the embedded field could be removed.
- **Unused dependency:** `mysql2` sits in backend deps as a template leftover. (The orphaned top
  Header and CRA's `App.css` were deleted on the ui-refresh branch.)
- **Comments:** most files carry explanatory + concept ("learning") comments; a one-time "strip all comments"
  request did not fully run, so comments remain.
- **Weekly components** (`WeeklyRing`, `WeeklyCalories`) already migrated to the `/deficit` endpoint (no local
  math) and the date strip is a fixed Sun–Sat week with prev/next/Today nav — done, noted for context.

---

_Last updated: 2026-12. Keep this file's structure current when architecture changes; let details live in code._
