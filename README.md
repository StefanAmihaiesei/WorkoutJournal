# WorkoutJournal

WorkoutJournal is a strength training log built with Java 25, Spring Boot, PostgreSQL, React and TypeScript. It runs locally and has a Romanian interface. Search the 282 built-in exercises in English or Romanian, create a routine and log sets as you train.

## Run locally

Install JDK 25, Node.js 24 with npm, Docker with Compose, Bash and OpenSSL. Run from the repository root.

```bash
./scripts/start.sh
```

Open [the app](http://127.0.0.1:8080), create an account and edit one of the four starter routines. The optional import code is only for claiming legacy data. The script creates a local `.env` on first run, starts PostgreSQL on port 5433 and builds the React app. Spring Boot serves both the UI and the REST API.

Press Ctrl+C to stop the app. Run `docker compose stop` to stop PostgreSQL while keeping its data. To download your journal as JSON, sign in and open [the export endpoint](http://127.0.0.1:8080/api/account/export) in the same browser.

## Tracking and progress

- Each account has its own routines, exercise catalog and history. You can add custom movements, reorder exercises and change a workout without changing its routine.
- Previous sets appear as suggestions. Only confirmed sets from finished workouts count toward progress. Total weight, dumbbell weight and weight per side are tracked separately.
- For barbell lifts, enter the bar weight and the plates on one side. A 20 kg bar with 15 kg per side is recorded as 50 kg. The bar weight remains part of that session's history.
- PostgreSQL enforces one active workout per account. The API checks the revision on each save and accepts an identical retry of the latest update without applying it twice. A conflicting edit returns HTTP 409. The UI does not automatically merge conflicting drafts.

## Optional local AI

On Linux x86-64, install the model with the following command. It requires curl, unzip, sha256sum and about 2.5 GB of disk space.

```bash
./scripts/setup-ai.sh
```

The installer verifies the downloads and puts llama.cpp and the quantized Qwen3-4B-Instruct-2507 model under `~/.local/share/workoutjournal/ai`. Set `JOURNAL_AI_DIR` before installation and startup to use another directory.

In **Progres**, select an exercise and choose **Analizează progresul**. The backend computes comparisons and possible next-session goals from up to 12 completed sessions for that exercise and recording mode. Qwen ranks these options using peak weight, reps at peak weight, set count and total reps. Constrained decoding limits the model to valid choices. The backend fills in the numbers from the journal. Inference runs on demand without sending data to a cloud service. If the model is unavailable, the UI labels the calculated summary as a non-AI fallback.

## Verification

```bash
./scripts/check-backend.sh
(cd frontend && npm ci && npm run lint && npm run build)
node --test frontend/tests/*.mjs
```

The backend script uses a temporary PostgreSQL container. Tests cover account isolation, concurrent edits, retries, routine rollback, progress calculations and analysis selection. Automated tests run without downloading the model.
