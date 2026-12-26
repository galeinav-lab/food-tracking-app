# NutriTrack

A phone-first web app for tracking food and workouts. You write what you ate in plain words and AI turns it into calories and macros; the app compares the day with your goals and shows your weekly calorie deficit. A workout log sits next to it, with your own routine, a suggestion for the next workout, and records.

<p>
  <img src="docs/screenshots/home.png" width="200" alt="Home: calories left today, streak, weekly deficit and water">
  <img src="docs/screenshots/workouts.png" width="200" alt="Workouts: the routine and this week's numbers">
  <img src="docs/screenshots/log-workout.png" width="200" alt="Logging sets, with last time's numbers and a suggestion">
  <img src="docs/screenshots/progress.png" width="200" alt="One exercise's progress chart and records">
</p>

The screenshots show sample data.

## Features

**Food**
- Log a meal by describing it, and correct it the same way.
- Save foods you eat often, or read one from a photo of its nutrition label.
- Daily calorie and macro goals, calculated by AI from your body details and weight goal.
- Weekly calorie deficit, a streak for days close to your calorie goal, water, weight and history.

**Workouts**
- Build your own routine; the app knows which day comes next.
- Log sets, reps, weight and (optionally) reps in reserve, plus cardio.
- See what you did last time and what to try now.
- Weekly summary, records and a progress chart for each exercise.

**App**
- Light and dark mode with four accent colors.
- Delete your account and all its data from Settings.

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, TypeScript, React Router, Redux Toolkit (login state only), Recharts, plain CSS |
| Backend | Node.js, Express 5, TypeScript, Mongoose, Joi, JWT |
| Database | MongoDB |
| AI | Anthropic API (Claude) |
| Tests | Jest, Supertest, an in-memory MongoDB, React Testing Library |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

## How it's built

- **Layers.** Every request goes route → controller → service → model. Controllers only handle HTTP; the logic is in the services, and the calculations (energy, streak, workout suggestions, dates) are plain functions that are easy to test.
- **Daily summaries are rebuilt, not adjusted.** When a meal or a calorie burn changes, that day's summary is calculated again from its source records, so it can't slowly drift.
- **AI answers aren't trusted.** The server checks the shape of every answer before using it and keeps calculated goals within safe limits.
- **AI use is limited.** Meals that were already analyzed come from a cache. Each user gets 20 AI requests in any 24 hours, counted in the database so that simultaneous requests can't get past the limit.
- **Days follow the user's timezone.** A day is stored as a plain `YYYY-MM-DD` date, and both sides use the same rules to decide which day it is.
- **Workouts and calories meet in one place.** Only a cardio's calories can be added to the day's burn. Sets and weights never change the calorie numbers.

[ARCHITECTURE.md](ARCHITECTURE.md) has the full picture: every flow, the data models and the rules to keep.

## Run it locally

You need Node.js 20.19 or newer, a MongoDB database (local or Atlas) and an Anthropic API key.

**1. Install**

```
cd backend
npm install
cd ../frontend
npm install
```

**2. Set the environment variables**

Copy `.env.example` to `.env` in both folders and fill in your own values.

| `backend/.env` | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Signs the login tokens |
| `ANTHROPIC_API_KEY` | Access to the Anthropic API |
| `PORT` | Port of the API; use one that is different from the frontend's |
| `CLIENT_URL` | Frontend address allowed to call the API (`localhost:3000` always is) |
| `NODE_ENV` | `production` hides internal error details |
| `ADMIN_REPORT_KEY` | Opens the error report inbox; without it the inbox is locked |

| `frontend/.env` | Purpose |
|---|---|
| `REACT_APP_API_URL` | Address of the API, including `/api` |
| `REACT_APP_TESTING` | `true` turns on error reports and the "Report" button |

**3. Start** each one in its own terminal:

```
cd backend
npm run dev
```

```
cd frontend
npm start
```

The app opens at http://localhost:3000.

## Run the tests

```
cd backend
npm test
```

```
cd frontend
npm test -- --watchAll=false
```

The backend tests run on an in-memory MongoDB (downloaded on the first run) with a fake AI client, so they need no `.env` and never reach a real database or the Anthropic API.
