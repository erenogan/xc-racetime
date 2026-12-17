# Frontend – XC Ski Race Time Predictor

Single-page React + TypeScript + Tailwind CSS app for the prediction service in `backend/`.

## Run

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev                 # http://localhost:5173
```

- `VITE_API_URL` – address of the FastAPI service (default `http://localhost:8000`).
- `VITE_USE_MOCK=true` – use the fake backend in `src/mock.ts`. **Mock numbers are never used in the report or the presentation.**
- `npm run build` – type-checks and builds into `dist/`.

The service must allow CORS for `http://localhost:5173`.

## How it talks to the API

- Labels, units, ranges and options of every input come from `GET /api/meta` (nothing is hard-coded). `options` may be plain strings or `{ value, label }` objects; for an int field with string options (e.g. `training_level`) the user picks a label and the API receives `min, min+1, …` in option order.
- `wave` is `null` when the user does not know it.
- `422`: the last element of `detail[i].loc` is the field name; the message is shown under that field (the BMT rule appears under `bmt_races_10y`).
- `500` / network error: the response is read according to its `content-type` (it may be plain text), and the result card shows *Prediction service is not available. Please try again.* with a *Try again* button.
- The interval bar scales to each result; the chart shows the 8 largest contributions and adds up the rest as *Other factors* (the list may contain `bmi`, which is not a form field). `warnings` are shown in the result card and never block the prediction.

## Extra features (no backend changes)

- **Opening animation**: a short real video clip (`public/ski-intro.mp4`, WebM fallback `ski-intro.webm`, 3.8 s, about 1 MB each) of a skier spraying snow over the camera; the snowy frame then slides away and reveals the page. Click or any key skips it; it is not shown when the system asks for reduced motion, or if the video cannot play.
- **Day / night theme**: toggle in the header; remembered in the browser, first visit follows the system setting.
- **With or without a starting wave**: after a prediction, the same skier is also predicted with the other scenario (or with a wave the user picks) and both intervals are shown on one scale.
- **What if…?**: sliders for the three weekly training inputs send debounced requests (400 ms) to `/api/predict` and show the new prediction. The card states that this is model behaviour, not training advice.

## Structure

```
src/
  api.ts            fetch functions (content-type aware), mock switch
  errors.ts         ApiError + FastAPI 422 parsing
  mock.ts           fake backend for development
  types.ts          API contract types
  fields.ts         page layout of the meta fields, option handling
  schema.ts         zod validation built from /api/meta, FR-6 hints
  format.ts, example.ts
  theme.ts          day / night theme
  components/       Hero, PredictionForm, FieldControl, WaveSection,
                    ResultCard, IntervalBar, ContributionChart, Confetti,
                    ScenarioCompare, WhatIf, SkiIntro, ResultStates,
                    Disclaimer, Icons
  App.tsx           page state: idle / loading / error / result
```
