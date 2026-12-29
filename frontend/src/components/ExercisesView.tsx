import { useState } from "react";
import { GroupFilter } from "./ExerciseControls";
import {
  normalizeText,
  padIndex,
  searchExercises,
  type Entry,
  summary,
  type Item,
  type Plan,
  type Workout,
} from "../journal";

type ExercisesViewProps = {
  items: Item[];
  plans: Plan[];
  history: Workout[];
  query: string;
  onQueryChange: (value: string) => void;
  onAddExercise: (name: string) => void;
};

export default function ExercisesView({
  items,
  plans,
  history,
  query,
  onQueryChange,
  onAddExercise,
}: ExercisesViewProps) {
  const [group, setGroup] = useState("");
  const trimmed = query.trim();
  const normalizedQuery = normalizeText(query);

  const exactDuplicate =
    trimmed.length > 0 &&
    items.some(
      (x) =>
        x.name.toLowerCase() === trimmed.toLowerCase() ||
        normalizeText(x.name) === normalizedQuery,
    );

  const filtered = searchExercises(items, query, group);
  const recent = new Map<number, Entry>();
  for (const workout of history) {
    for (const entry of workout.data.entries) {
      if (!recent.has(entry.exerciseId) && entry.sets.some((s) => s.done))
        recent.set(entry.exerciseId, entry);
    }
  }

  const routineCountFor = (exerciseId: number) =>
    plans.filter((p) => p.exercises.includes(exerciseId)).length;

  return (
    <div className="view-container">
      <section className="page-head">
        <div className="page-head__main">
          <p className="mono-label">
            02 // CATALOG PERSONAL · <span className="num">{items.length}</span>{" "}
            {items.length === 1 ? "EXERCIȚIU ÎNREGISTRAT" : "EXERCIȚII ÎNREGISTRATE"}
          </p>
          <h1>EXERCIȚII</h1>
        </div>
      </section>

      <form
        className="catalog-bar"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!trimmed || exactDuplicate) return;
          setGroup("");
          onAddExercise(trimmed);
        }}
      >
        <div
          className={
            query ? "catalog-bar__input has-query" : "catalog-bar__input"
          }
        >
          <label htmlFor="exercise-query" className="sr-only">
            Caută sau adaugă un exercițiu
          </label>
          <input
            id="exercise-query"
            placeholder="Caută sau adaugă un exercițiu…"
            maxLength={100}
            value={query}
            onChange={(ev) => onQueryChange(ev.target.value)}
          />
          {query && (
            <button
              type="button"
              className="btn-ghost catalog-clear"
              aria-label="Șterge filtrul"
              onClick={() => onQueryChange("")}
            >
              ×
            </button>
          )}
        </div>
        <button
          type="submit"
          className="btn-accent catalog-add-btn"
          disabled={!trimmed || exactDuplicate}
        >
          + Adaugă exercițiu
        </button>
      </form>

      <GroupFilter items={items} value={group} change={setGroup} />

      {exactDuplicate && (
        <p className="catalog-hint mono-label">
          EXERCIȚIUL EXISTĂ DEJA ÎN CATALOGUL TĂU.
        </p>
      )}

      <div className="section-bar">
        <span className="mono-label section-bar__primary">
          AFIȘATE: <span className="num">{filtered.length}</span> /{" "}
          <span className="num">{items.length}</span>
        </span>
        <span className="mono-label section-bar__hint">
          INDEX // DENUMIRE // RUTINE
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-panel">
          <p className="mono-label">NICIUN REZULTAT PENTRU „{trimmed}”</p>
          <p>
            {group ? "Încearcă altă grupă sau selectează toate grupele." : "Poți adăuga o variantă personală cu butonul de mai sus."}
          </p>
        </div>
      ) : (
        <div className="catalog-ledger">
          {filtered.map((item, idx) => {
            const usedIn = routineCountFor(item.id);
            const lastEntry = recent.get(item.id);
            const lastText = lastEntry ? summary(lastEntry) : "";
            return (
              <div className="catalog-row" key={item.id}>
                <span className="catalog-row__idx mono-label num">
                  {padIndex(idx + 1)}
                </span>
                <div className="catalog-row__main">
                  <strong className="catalog-row__name">{item.name}</strong>
                  {lastText ? (
                    <span className="catalog-row__last num">
                      Ultima dată: {lastText}
                    </span>
                  ) : (
                    <span className="catalog-row__last is-muted">
                      {item.group ?? "Personal"}
                    </span>
                  )}
                </div>
                <span className="catalog-row__meta mono-label num">
                  {usedIn > 0
                    ? `${usedIn} ${usedIn === 1 ? "RUTINĂ" : "RUTINE"}`
                    : "NEASIGNAT"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
