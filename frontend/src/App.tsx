import { useEffect, useLayoutEffect, useState } from "react";
import "./App.css";
import AuthScreen from "./components/AuthScreen";
import ExercisesView from "./components/ExercisesView";
import HistoryView from "./components/HistoryView";
import RoutinesView from "./components/RoutinesView";
import {
  api,
  entry,
  loadWithDeadline,
  padIndex,
  type Item,
  type Plan,
  type Workout,
} from "./journal";
import Progress from "./Progress";
import Session from "./Session";

const tabs = [
  { label: "Rutine", code: "01" },
  { label: "Exerciții", code: "02" },
  { label: "Istoric", code: "03" },
  { label: "Progres", code: "04" },
] as const;

export default function App() {
  const [user, setUser] = useState<string | null>(null);
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [items, setItems] = useState<Item[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  const [tab, setTab] = useState(0);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [query, setQuery] = useState("");

  async function refresh(signal?: AbortSignal) {
    const get = <T,>(path: string) => api<T>(path, "GET", undefined, signal);
    const [ex, rs, ws] = await Promise.all([
      get<Item[]>("exercises"),
      get<Item[]>("routines"),
      get<Workout[]>("workouts"),
    ]);
    const full = await Promise.all(
      rs.map(async (r) => ({
        ...r,
        exercises: await get<number[]>("routines/" + r.id + "/exercises"),
      })),
    );
    setItems(ex);
    setPlans(full);
    setWorkouts(ws);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    loadWithDeadline(async (signal) => {
      const name = await api<string>("account", "GET", undefined, signal);
      await refresh(signal);
      return name;
    })
      .then((name) => {
        if (active) setUser(name);
      })
      .catch((e) => {
        if (!active) return;
        setUser("");
        if (!e.message.includes("Autentificare")) setError(e.message);
      });
    return () => { active = false; };
  }, []);

  const active = workouts.find((w) => !w.finished);
  const history = workouts.filter((w) => w.finished);

  // Reset only on view changes, preserving scroll while editing a set or routine.
  const editing = editingPlan !== null;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, active?.id, editing]);

  function resolveItem(id: number): Item {
    return items.find((i) => i.id === id) ?? { id, name: "Exercițiu #" + id };
  }

  function handleStartPlan(p: Plan) {
    run(async () => {
      await api("workouts", "POST", {
        name: p.name,
        entries: p.exercises.map((id) => entry(resolveItem(id), history)),
      });
      await refresh();
    });
  }

  function handleLogout() {
    run(async () => {
      await api("account/logout", "POST");
      location.reload();
    });
  }

  function selectTab(index: number) {
    setTab(index);
    setEditingPlan(null);
    setError("");
  }

  if (user === null) {
    return (
      <main className="loading-shell" aria-busy="true">
        <div className="loading-frame">
          <span className="mono-label">WJ—01 // INIȚIALIZARE</span>
          <p className="loading-title">SE ÎNCARCĂ JURNALUL…</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="unauth-main">
        <AuthScreen
          isRegister={isRegister}
          busy={busy}
          error={error}
          onToggleMode={(next) => {
            setIsRegister(next);
            setError("");
          }}
          onSubmit={(input) => {
            run(async () => {
              await loadWithDeadline(async (signal) => {
                await api(
                  "account/" + (isRegister ? "register" : "login"),
                  "POST",
                  input,
                  signal,
                );
                await refresh(signal);
              });
              setUser(String(input.username).toLowerCase());
            });
          }}
        />
      </main>
    );
  }

  if (active) {
    return (
      <div className="session-shell">
        <header className="brand-header">
          <div className="brand-mark">
            <span className="brand-mark__sq" aria-hidden="true">
              W
            </span>
            <span className="brand-mark__text">WORKOUT JOURNAL</span>
          </div>
          <button
            type="button"
            className="btn-ghost account-btn"
            disabled={busy}
            onClick={handleLogout}
          >
            <span className="account-btn__user">{user}</span>
            <span>·</span>
            <span>Ieși</span>
          </button>
        </header>

        {error && (
          <div className="alert-bar global-alert" role="alert">
            <div className="alert-bar__text">
              <span className="alert-bar__tag">EROARE</span>
              <span>{error}</span>
            </div>
          </div>
        )}

        <main className="session-wrapper">
          <Session
            key={active.id}
            work={active}
            items={items}
            history={history}
            close={refresh}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Desktop Left Architectural Rail */}
      <aside className="desktop-rail" aria-label="Navigare principală">
        <div className="desktop-rail__brand">
          <div className="brand-mark">
            <span className="brand-mark__sq" aria-hidden="true">
              W
            </span>
            <div>
              <strong className="brand-mark__text">WORKOUT JOURNAL</strong>
              <span className="mono-label desktop-rail__sub">
                JURNAL DE ANTRENAMENT
              </span>
            </div>
          </div>
        </div>

        <nav className="desktop-nav" aria-label="Secțiuni">
          {tabs.map((t, i) => (
            <button
              type="button"
              key={t.label}
              className={tab === i ? "desktop-nav__btn is-active" : "desktop-nav__btn"}
              onClick={() => selectTab(i)}
            >
              <span className="mono-label num">{t.code}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="desktop-rail__telemetry">
          <div className="rail-stat">
            <span className="mono-label">RUTINE</span>
            <strong className="num">{padIndex(plans.length)}</strong>
          </div>
          <div className="rail-stat">
            <span className="mono-label">EXERCIȚII</span>
            <strong className="num">{padIndex(items.length)}</strong>
          </div>
          <div className="rail-stat">
            <span className="mono-label">ȘEDINȚE</span>
            <strong className="num">{padIndex(history.length)}</strong>
          </div>
        </div>

        <div className="desktop-rail__account">
          <div className="mono-label">CONT ACTIV</div>
          <div className="desktop-rail__user">{user}</div>
          <button
            type="button"
            className="btn-ghost desktop-logout-btn"
            disabled={busy}
            onClick={handleLogout}
          >
            Deconectare
          </button>
        </div>
      </aside>

      {/* Main Content Stage */}
      <div className="app-stage">
        <header className="mobile-header">
          <div className="brand-mark">
            <span className="brand-mark__sq" aria-hidden="true">
              W
            </span>
            <strong className="brand-mark__text">WORKOUT JOURNAL</strong>
          </div>
          <button
            type="button"
            className="btn-ghost account-btn"
            disabled={busy}
            onClick={handleLogout}
          >
            <span className="account-btn__user">{user}</span>
            <span>·</span>
            <span>Ieși</span>
          </button>
        </header>

        {error && (
          <div className="alert-bar global-alert" role="alert">
            <div className="alert-bar__text">
              <span className="alert-bar__tag">EROARE</span>
              <span>{error}</span>
            </div>
          </div>
        )}

        <main className="workspace-main">
          <fieldset disabled={busy}>
            {tab === 0 && (
              <RoutinesView
                plans={plans}
                items={items}
                history={history}
                editingPlan={editingPlan}
                onEditPlan={(p) => {
                  setEditingPlan(p);
                  setError("");
                }}
                onStartPlan={handleStartPlan}
                onDeletePlan={(id) => {
                  run(async () => {
                    await api("routines/" + id, "DELETE");
                    await refresh();
                    setEditingPlan(null);
                  });
                }}
                onSavePlan={(planToSave) => {
                  run(async () => {
                    let id = planToSave.id;
                    if (!id) {
                      id = (
                        await api<Item>("routines", "POST", {
                          name: planToSave.name,
                        })
                      ).id;
                      setEditingPlan({ ...planToSave, id });
                    }
                    await api("routines/" + id, "PUT", planToSave);
                    await refresh();
                    setEditingPlan(null);
                  });
                }}
              />
            )}

            {tab === 1 && (
              <ExercisesView
                items={items}
                plans={plans}
                history={history}
                query={query}
                onQueryChange={setQuery}
                onAddExercise={(trimmedName) => {
                  run(async () => {
                    await api("exercises", "POST", { name: trimmedName });
                    setQuery("");
                    await refresh();
                  });
                }}
              />
            )}

            {tab === 2 && (
              <HistoryView
                history={history}
                onGoToRoutines={() => selectTab(0)}
              />
            )}

            {tab === 3 && <Progress history={history} items={items} />}
          </fieldset>
        </main>

        {/* Mobile / Tablet Bottom Thumb Navigation */}
        <nav className="mobile-bottom-nav" aria-label="Secțiuni">
          {tabs.map((t, i) => (
            <button
              type="button"
              key={t.label}
              className={
                tab === i
                  ? "mobile-bottom-nav__btn is-active"
                  : "mobile-bottom-nav__btn"
              }
              onClick={() => selectTab(i)}
            >
              <span className="mobile-bottom-nav__code mono-label num">
                {t.code}
              </span>
              <span className="mobile-bottom-nav__label">{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
