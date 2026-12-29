import Coach from "./components/Coach";
import { useState } from "react";
import { compareReps, insight } from "./analysis";
import {
  date,
  kg,
  modes,
  padIndex,
  unit,
  type Item,
  type Workout,
} from "./journal";

type SeriesOption = {
  key: string;
  exerciseId: number;
  mode: string;
  title: string;
  modeLabel: string;
  sessionsCount: number;
  bestWeight: number;
  unitLabel: string;
};

export default function Progress({
  history,
  items,
}: {
  history: Workout[];
  items: Item[];
}) {
  const [selection, setSelection] = useState("");

  const optionMap = new Map<string, SeriesOption>();
  for (const w of history) {
    const seenInWorkout = new Set<string>();
    for (const e of w.data.entries) {
      const doneSets = e.sets.filter((s) => s.done);
      if (!doneSets.length) continue;
      const k = e.exerciseId + "-" + e.mode;
      const maxInEntry = Math.max(...doneSets.map((s) => kg(e, s)));
      const existing = optionMap.get(k);
      const exName = items.find((x) => x.id === e.exerciseId)?.name ?? e.name;
      if (!existing) {
        optionMap.set(k, {
          key: k,
          exerciseId: e.exerciseId,
          mode: e.mode,
          title: exName,
          modeLabel: modes[e.mode],
          sessionsCount: 1,
          bestWeight: maxInEntry,
          unitLabel: unit(e),
        });
        seenInWorkout.add(k);
      } else {
        if (!seenInWorkout.has(k)) {
          existing.sessionsCount += 1;
          seenInWorkout.add(k);
        }
        if (maxInEntry > existing.bestWeight) {
          existing.bestWeight = maxInEntry;
        }
      }
    }
  }

  const seriesList = [...optionMap.values()];
  const activeKey =
    selection && optionMap.has(selection) ? selection : seriesList[0]?.key ?? "";
  const activeSeries = optionMap.get(activeKey);

  const points = history
    .slice()
    .reverse()
    .flatMap((w) => {
      const entries = w.data.entries.filter(
        (e) => e.exerciseId + "-" + e.mode === activeKey,
      );
      const sets = entries.flatMap((e) =>
        e.sets
          .filter((s) => s.done)
          .map((s) => ({ weight: kg(e, s), reps: s.reps! })),
      );
      if (!sets.length) return [];
      const max = Math.max(...sets.map((s) => s.weight));
      const totalSets = sets.length;
      return [
        {
          id: w.id,
          iso: w.started,
          date: date(w.started),
          shortDate: new Date(w.started).toLocaleDateString("ro-RO", {
            day: "2-digit",
            month: "2-digit",
          }),
          max,
          reps: Math.max(
            ...sets.filter((s) => s.weight === max).map((s) => s.reps),
          ),
          totalSets,
          unit: unit(entries[0]),
        },
      ];
    });

  const best = points.length ? Math.max(...points.map((p) => p.max)) : 0;
  const bestPoint = points.filter((p) => p.max === best).sort((a, b) => b.reps - a.reps)[0];
  const latestPoint = points.at(-1);
  const chartPoints = points.slice(-12);
  const chronologicalDesc = points.slice().reverse();
  const repsComparison = compareReps(points);

  return (
    <div className="view-container">
      <section className="page-head">
        <div className="page-head__main">
          <p className="mono-label">
            04 // TELEMETRIE &amp; EVOLUȚIE · SEPARAT PE EXERCIȚIU ȘI MOD DE NOTARE
          </p>
          <h1>PROGRES</h1>
        </div>
      </section>

      {!activeSeries || points.length === 0 ? (
        <div className="empty-panel">
          <p className="mono-label">00 SERII DISPONIBILE PENTRU ANALIZĂ</p>
          <p>
            Finalizează primul antrenament pentru a vedea recordurile și evoluția.
          </p>
        </div>
      ) : (
        <div className="progress-workspace">
          {/* Desktop Directory Rail + Mobile/Tablet Select */}
          <aside className="progress-rail" aria-label="Selectare exercițiu">
            <div className="progress-mobile-picker">
              <label className="field">
                <span className="field-label">
                  <span>EXERCIȚIU &amp; MOD</span>
                  <span className="mono-label num">
                    {seriesList.length} SERII
                  </span>
                </span>
                <select
                  aria-label="Selectează exercițiul pentru progres"
                  value={activeKey}
                  onChange={(ev) => setSelection(ev.target.value)}
                >
                  {seriesList.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.title} · {opt.modeLabel} ({opt.bestWeight}{" "}
                      {opt.unitLabel})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="progress-rail-list" role="listbox" aria-label="Serii înregistrate">
              <div className="section-bar">
                <span className="mono-label">
                  SERII (<span className="num">{seriesList.length}</span>)
                </span>
                <span className="mono-label">RECORD</span>
              </div>
              {seriesList.map((opt, idx) => {
                const selected = opt.key === activeKey;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    key={opt.key}
                    className={
                      selected ? "series-item is-active" : "series-item"
                    }
                    onClick={() => setSelection(opt.key)}
                  >
                    <span className="series-item__idx mono-label num">
                      {padIndex(idx + 1)}
                    </span>
                    <span className="series-item__main">
                      <strong className="series-item__title">{opt.title}</strong>
                      <small className="mono-label num">
                        {opt.modeLabel} · {opt.sessionsCount} șed.
                      </small>
                    </span>
                    <span className="series-item__pr num">
                      <strong>{opt.bestWeight}</strong>
                      <small>{opt.unitLabel}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Telemetry Stage */}
          <div className="progress-stage">
            <div className="section-bar">
              <span className="mono-label">
                {activeSeries?.title} // MOD: {activeSeries?.modeLabel}
              </span>
              <span className="mono-label num">{points.length} {points.length === 1 ? "ȘEDINȚĂ" : "ȘEDINȚE"}</span>
            </div>

            {/* KPI Strip */}
            <div className="kpi-grid">
              <div className="kpi-cell kpi-cell--primary">
                <span className="mono-label">RECORD PERSONAL</span>
                <div className="kpi-value num">
                  <span>{best}</span>
                  <small>{points[0].unit}</small>
                </div>
                <span className="mono-label num">
                  {bestPoint ? `${bestPoint.reps} REP · ${bestPoint.date}` : ""}
                </span>
              </div>

              <div className="kpi-cell">
                <span className="mono-label">ULTIMA ȘEDINȚĂ</span>
                <div className="kpi-value kpi-value--sm num">
                  <span>{latestPoint?.max}</span>
                  <small>
                    {latestPoint?.unit} × {latestPoint?.reps}
                  </small>
                </div>
                <span className="mono-label num">{latestPoint?.date}</span>
              </div>

              <div className="kpi-cell">
                <span className="mono-label">ACOPERIRE SERIE</span>
                <div className="kpi-value kpi-value--sm num">
                  <span>{points.length}</span>
                  <small>{points.length === 1 ? "ședință" : "ședințe"}</small>
                </div>
                <span className="mono-label">GREUTATE MAXIMĂ / ȘEDINȚĂ</span>
              </div>
            </div>

            {/* Architectural Bar Chart */}
            <section className="chart-panel" aria-label="Grafic evoluție greutate">
              <div className="chart-panel__head">
                <span className="mono-label">
                  EVOLUȚIE VÂRF PE ȘEDINȚĂ (ULTIMELE{" "}
                  <span className="num">{chartPoints.length}</span>)
                </span>
                <span className="mono-label num">
                  MAX: {best} {points[0].unit}
                </span>
              </div>

              <div className="chart-stage">
                <div className="chart-gridlines" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="chart-bars">
                  {chartPoints.map((p, idx) => {
                    const isLatest = idx === chartPoints.length - 1;
                    const ratio = best > 0 ? p.max / best : 0;
                    const barHeightPx = Math.max(4, Math.round(148 * ratio));
                    return (
                      <div
                        className={
                          isLatest ? "chart-col is-latest" : "chart-col"
                        }
                        key={p.id}
                        title={`${p.date}: ${p.max} ${p.unit} × ${p.reps}`}
                      >
                        <span className="chart-col__val num">{p.max}</span>
                        <div className="chart-col__track">
                          <div
                            className="chart-col__bar"
                            style={{ height: `${barHeightPx}px` }}
                          />
                        </div>
                        <span className="chart-col__reps mono-label num">
                          ×{p.reps}
                        </span>
                        <span className="chart-col__date mono-label num">
                          {p.shortDate}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <Coach key={activeKey + "-" + latestPoint?.id}
              id={activeSeries.exerciseId} mode={activeSeries.mode} title={activeSeries.title} />

            {/* Deterministic Local Analysis */}
            <section className="analysis-panel" aria-label="Analiză tendință">
              <div className="section-bar">
                <span className="mono-label">TENDINȚĂ &amp; COMPARAȚIE</span>
                <span className="mono-label">
                  ANALIZĂ LOCALĂ · REGRESIE LINIARĂ ȘI SESIUNI SIMILARE
                </span>
              </div>
              <div className="analysis-body">
                <p className="analysis-primary">
                  {insight(points.slice(-8).map((p) => p.max))}
                </p>
                {repsComparison && (
                  <p className="analysis-secondary">{repsComparison}</p>
                )}
              </div>
            </section>

            {/* Session-by-Session Tabular Log */}
            <section className="table-panel" aria-label="Tabel ședințe exercițiu">
              <div className="section-bar">
                <span className="mono-label">REGISTRU ȘEDINȚE</span>
                <span className="mono-label">VÂRF × REPETĂRI</span>
              </div>
              <div className="data-table">
                <div className="data-table__head mono-label">
                  <span>DATĂ</span>
                  <span>SETURI</span>
                  <span>PERFORMANȚĂ VÂRF</span>
                  <span>RAPORT PR</span>
                </div>
                {chronologicalDesc.map((p) => {
                  const pct = best > 0 ? Math.round((p.max / best) * 100) : 100;
                  const isPr = p.max === best && best > 0;
                  return (
                    <div
                      className={
                        isPr ? "data-table__row is-pr" : "data-table__row"
                      }
                      key={p.id}
                    >
                      <span className="num">{p.date}</span>
                      <span className="mono-label num">{p.totalSets} SET.</span>
                      <strong className="num">
                        {p.max} {p.unit} × {p.reps}
                      </strong>
                      <span className="mono-label num">
                        {isPr ? "PR · 100%" : `${pct}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
