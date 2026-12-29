import { useEffect, useRef, useState } from "react";
import Coach from "./components/Coach";
import ConfirmDialog from "./components/ConfirmDialog";
import { Order, Pick } from "./components/ExerciseControls";
import {
  api,
  blank,
  entry,
  inputUnitLabel,
  isSetReady,
  kg,
  modes,
  padIndex,
  previous,
  reorder,
  roundWeight,
  summary,
  type Entry,
  type Item,
  type Snapshot,
  type Workout,
} from "./journal";

function readCachedDraft(key: string, expectedRevision: number): Snapshot | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.revision === expectedRevision && parsed.data) {
      return parsed.data as Snapshot;
    }
  } catch {
    // Ignore corrupted cache safely without crashing UI
  }
  return null;
}

export default function Session({
  work,
  history,
  items,
  close,
}: {
  work: Workout;
  history: Workout[];
  items: Item[];
  close: () => Promise<void>;
}) {
  const key = "journal-draft-" + work.id;
  const [data, setData] = useState<Snapshot>(() => {
    return readCachedDraft(key, work.revision) ?? work.data;
  });
  const revision = useRef(work.revision);
  const chain = useRef(Promise.resolve());
  const [status, setStatus] = useState(
    data === work.data ? "Salvat" : "Recuperat local",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(data);

  // UI ergonomic states (purely presentation, zero impact on API payload)
  const [focusedSetByEx, setFocusedSetByEx] = useState<Record<number, number>>(
    {},
  );
  const [collapsedEx, setCollapsedEx] = useState<Record<number, boolean>>({});
  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pendingRemoveIndex, setPendingRemoveIndex] = useState<number | null>(
    null,
  );
  const [elapsedMin, setElapsedMin] = useState(() =>
    Math.max(0, Math.floor((Date.now() - Date.parse(work.started)) / 60000)),
  );

  useEffect(() => {
    const tick = () =>
      setElapsedMin(
        Math.max(
          0,
          Math.floor((Date.now() - Date.parse(work.started)) / 60000),
        ),
      );
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, [work.started]);

  function change(entries: Entry[]) {
    const next = { ...latest.current, entries };
    latest.current = next;
    setData(next);
    setStatus("Se salvează…");
    setError("");
    localStorage.setItem(
      key,
      JSON.stringify({ revision: revision.current, data: next }),
    );
    chain.current = chain.current.then(async () => {
      if (next !== latest.current) return;
      try {
        await api(
          "workouts/" +
            work.id +
            "?revision=" +
            revision.current +
            "&finish=false",
          "PUT",
          next,
        );
        revision.current++;
        if (next === latest.current) {
          localStorage.removeItem(key);
          setStatus("Salvat");
        } else {
          localStorage.setItem(
            key,
            JSON.stringify({
              revision: revision.current,
              data: latest.current,
            }),
          );
        }
      } catch (e) {
        setStatus("Nesalvat");
        setError((e as Error).message);
      }
    });
  }

  async function executeEnd(finish: boolean) {
    setBusy(true);
    try {
      await chain.current;
      await api(
        "workouts/" +
          work.id +
          "?revision=" +
          revision.current +
          "&finish=" +
          finish,
        finish ? "PUT" : "DELETE",
        finish ? latest.current : undefined,
      );
      localStorage.removeItem(key);
      await close();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const totalSets = data.entries.reduce((acc, e) => acc + e.sets.length, 0);
  const confirmedCount = data.entries
    .flatMap((e) => e.sets)
    .filter((s) => s.done).length;

  const statusTone =
    status === "Nesalvat" || error
      ? "is-unsaved"
      : status === "Recuperat local"
        ? "is-recovered"
        : status === "Se salvează…"
          ? "is-saving"
          : "is-saved";

  return (
    <fieldset disabled={busy} className="session-fieldset">
      {/* Sticky Telemetry Top Bar */}
      <div className="session-topbar">
        <div className="session-topbar__title">
          <span className="session-live-dot" aria-hidden="true" />
          <span className="mono-label">SESIUNE ACTIVĂ</span>
          <strong className="session-topbar__name">{data.name}</strong>
        </div>

        <div className="session-topbar__metrics num">
          <span className={`sync-badge ${statusTone}`}>{status}</span>
          <span className="metric-pill">
            <strong>{confirmedCount}</strong>/{totalSets} {totalSets === 1 ? "SET" : "SETURI"}
          </span>
          <span className="metric-pill">{elapsedMin} MIN</span>
        </div>
      </div>

      {/* Sync / Error Recovery Bar */}
      {(error || status === "Recuperat local") && (
        <div className="alert-bar session-alert" role="alert">
          <div className="alert-bar__text">
            <span className="alert-bar__tag">
              {error ? "SINCRONIZARE" : "DRAFT LOCAL"}
            </span>
            <span>
              {error ||
                "Modificările au fost recuperate din memoria locală și așteaptă salvarea pe server."}
            </span>
          </div>
          <button
            type="button"
            className="btn-ink"
            onClick={() => change(data.entries)}
          >
            Reîncearcă salvarea
          </button>
        </div>
      )}

      <div className="session-layout">
        {/* Desktop Sticky Outline & Command Rail */}
        <aside className="session-rail" aria-label="Sumar sesiune activă">
          <div className="session-rail__box">
            <p className="mono-label">ANTRENAMENT ÎN DESFĂȘURARE</p>
            <h1 className="session-rail__title">{data.name}</h1>

            <div className="session-rail__stats num">
              <div>
                <span className="mono-label">CONFIRMATE</span>
                <strong>
                  {confirmedCount} / {totalSets}
                </strong>
              </div>
              <div>
                <span className="mono-label">DURATĂ</span>
                <strong>{elapsedMin} MIN</strong>
              </div>
            </div>

            {data.entries.length > 0 && (
              <nav className="session-outline" aria-label="Exerciții în sesiune">
                <span className="mono-label">CUPRINS EXERCIȚII</span>
                {data.entries.map((e, i) => {
                  const doneInEx = e.sets.filter((s) => s.done).length;
                  const allDone = e.sets.length > 0 && doneInEx === e.sets.length;
                  return (
                    <a
                      key={i}
                      href={`#session-ex-${i}`}
                      className={
                        allDone
                          ? "session-outline__link is-complete"
                          : "session-outline__link"
                      }
                    >
                      <span className="mono-label num">{padIndex(i + 1)}</span>
                      <span className="session-outline__name">{e.name}</span>
                      <span className="mono-label num">
                        {doneInEx}/{e.sets.length}
                      </span>
                    </a>
                  );
                })}
              </nav>
            )}

            <div className="session-rail__picker">
              <Pick
                items={items}
                label="+ Adaugă exercițiu"
                add={(x) => change([...data.entries, entry(x, history)])}
              />
            </div>

            <div className="session-rail__actions">
              <button
                type="button"
                className="btn-accent session-finish-btn"
                disabled={!confirmedCount}
                onClick={() => executeEnd(true)}
              >
                Finalizează · {confirmedCount} {confirmedCount === 1 ? "set" : "seturi"}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmDiscard(true)}
              >
                Renunță la sesiune
              </button>
            </div>
          </div>
        </aside>

        {/* Main Exercise Ledger */}
        <div className="session-main">
          <div className="session-mobile-heading">
            <h1>{data.name}</h1>
          </div>

          {data.entries.length === 0 ? (
            <div className="empty-panel">
              <p className="mono-label">SESIUNE FĂRĂ EXERCIȚII</p>
              <p>
                Adaugă primul exercițiu din catalogul de mai jos pentru a începe notarea seturilor.
              </p>
            </div>
          ) : (
            <div className="exercise-stream">
              {data.entries.map((e, i) => {
                const last = previous(history, e.exerciseId, e.mode);
                const fixed = e.sets.some((s) => s.done);
                const doneInEx = e.sets.filter((s) => s.done).length;
                const allSetsDone =
                  e.sets.length > 0 && doneInEx === e.sets.length;
                const isCollapsed = !!collapsedEx[i];
                const noteVisible = !!openNotes[i] || e.note.length > 0;

                function editEntry(patch: Partial<Entry>) {
                  change(
                    data.entries.map((x, j) => (i === j ? { ...x, ...patch } : x)),
                  );
                }

                // Determine active unconfirmed set for 1-hand quick adjust steppers
                const preferredIdx = focusedSetByEx[i];
                const activeUnconfirmedIdx =
                  preferredIdx !== undefined &&
                  e.sets[preferredIdx] &&
                  !e.sets[preferredIdx].done
                    ? preferredIdx
                    : e.sets.findIndex((s) => !s.done);
                const targetSet =
                  activeUnconfirmedIdx >= 0 ? e.sets[activeUnconfirmedIdx] : null;

                const adjustTargetSet = (
                  field: "weight" | "reps",
                  delta: number,
                ) => {
                  if (activeUnconfirmedIdx < 0 || !targetSet) return;
                  const nextSets = e.sets.map((s, idx) => {
                    if (idx !== activeUnconfirmedIdx) return s;
                    if (field === "weight") {
                      const base = s.weight ?? 0;
                      const val = Math.min(
                        9999,
                        Math.max(0, roundWeight(base + delta)),
                      );
                      return { ...s, weight: val };
                    } else {
                      const base = s.reps ?? 0;
                      const val = Math.min(
                        9999,
                        Math.max(1, Math.round(base + delta)),
                      );
                      return { ...s, reps: val };
                    }
                  });
                  editEntry({ sets: nextSets });
                };

                const invalidBar =
                  e.mode === "bar" &&
                  (e.bar === null || e.bar < 0 || e.bar > 999);

                return (
                  <article
                    id={`session-ex-${i}`}
                    key={i}
                    className={
                      allSetsDone
                        ? "ex-block is-all-done"
                        : "ex-block"
                    }
                  >
                    {/* Exercise Header Band */}
                    <div className="ex-block__head">
                      <div className="ex-block__title-wrap">
                        <span className="ex-block__idx mono-label num">
                          {padIndex(i + 1)}
                        </span>
                        <div>
                          <h2 className="ex-block__title">{e.name}</h2>
                          <span className="mono-label num">
                            {doneInEx}/{e.sets.length}{" "}
                            {e.sets.length === 1 ? "SET CONFIRMAT" : "SETURI CONFIRMATE"} ·{" "}
                            {modes[e.mode]}
                          </span>
                        </div>
                      </div>

                      <div className="ex-block__controls">
                        <button
                          type="button"
                          className="collapse-btn mono-label"
                          aria-expanded={!isCollapsed}
                          onClick={() =>
                            setCollapsedEx((prev) => ({
                              ...prev,
                              [i]: !prev[i],
                            }))
                          }
                        >
                          {isCollapsed ? "Extinde" : "Pliază"}
                        </button>
                        <Order
                          index={i}
                          size={data.entries.length}
                          move={(offset) => {
                            if (offset !== 0 || !fixed) {
                              change(reorder(data.entries, i, offset));
                            } else {
                              setPendingRemoveIndex(i);
                            }
                          }}
                        />
                      </div>
                    </div>

                    {isCollapsed ? (
                      <div className="ex-block__collapsed-summary num">
                        <span>{summary(e) || "Niciun set confirmat încă"}</span>
                      </div>
                    ) : (
                      <>
                        {/* Previous Workout Reference Strip */}
                        {last && (
                          <div className="prev-strip">
                            <span className="mono-label">ULTIMA DATĂ</span>
                            <p className="prev-strip__val num">
                              {summary(last)}
                              {last.note ? (
                                <span className="prev-strip__note">
                                  {" "}
                                  — {last.note}
                                </span>
                              ) : null}
                            </p>
                          </div>
                        )}

                        {last && (
                          <Coach key={e.exerciseId + "-" + e.mode} id={e.exerciseId}
                            mode={e.mode} title={e.name} compact />
                        )}

                        {/* Equipment Configuration Row */}
                        <div className="equip-row">
                          <label className="equip-field">
                            <span className="equip-label mono-label">
                              <span>MOD GREUTATE</span>
                              {fixed && <span>BLOCAT</span>}
                            </span>
                            <select
                              aria-label="Mod greutate"
                              disabled={fixed}
                              value={e.mode}
                              onChange={(ev) =>
                                editEntry({
                                  mode: ev.target.value as Entry["mode"],
                                  sets: e.sets.map((s) => ({
                                    ...s,
                                    weight: null,
                                  })),
                                })
                              }
                            >
                              {Object.entries(modes).map(([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </label>

                          {e.mode === "bar" && (
                            <label className="equip-field equip-field--bar">
                              <span className="equip-label mono-label">
                                <span>BARĂ (KG)</span>
                                {invalidBar && <span>0–999</span>}
                              </span>
                              <input
                                aria-label="Bară kg"
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0"
                                max="999"
                                disabled={fixed}
                                placeholder="ex. 20"
                                className={invalidBar ? "is-invalid" : ""}
                                value={e.bar ?? ""}
                                onChange={(ev) =>
                                  editEntry({
                                    bar:
                                      ev.target.value === ""
                                        ? null
                                        : Number(ev.target.value),
                                  })
                                }
                              />
                            </label>
                          )}
                        </div>

                        {/* Precision Set Matrix */}
                        <div className="set-matrix">
                          <div className="set-matrix__head mono-label">
                            <span>SET</span>
                            <span>{inputUnitLabel(e.mode)}</span>
                            <span>REPETĂRI</span>
                            <span>OK</span>
                            <span>×</span>
                          </div>

                          {e.sets.map((s, k) => {
                            const updateSet = (patch: Partial<typeof s>) =>
                              editEntry({
                                sets: e.sets.map((v, j) =>
                                  j === k ? { ...v, ...patch } : v,
                                ),
                              });

                            const isTarget =
                              !s.done && k === activeUnconfirmedIdx;
                            const ready = isSetReady(e, s);

                            return (
                              <div
                                key={k}
                                className={
                                  s.done
                                    ? "set-row is-done"
                                    : isTarget
                                      ? "set-row is-target"
                                      : "set-row"
                                }
                              >
                                <div className="set-row__cells">
                                  <span className="set-row__idx num">
                                    {padIndex(k + 1)}
                                  </span>

                                  {(["weight", "reps"] as const).map((field) => (
                                    <input
                                      key={field}
                                      type="number"
                                      inputMode={
                                        field === "weight" ? "decimal" : "numeric"
                                      }
                                      step={field === "weight" ? "any" : 1}
                                      min={field === "weight" ? 0 : 1}
                                      max="9999"
                                      aria-label={
                                        field === "weight"
                                          ? "Greutate"
                                          : "Repetări"
                                      }
                                      placeholder="0"
                                      disabled={s.done}
                                      value={s[field] ?? ""}
                                      onFocus={() =>
                                        setFocusedSetByEx((prev) => ({
                                          ...prev,
                                          [i]: k,
                                        }))
                                      }
                                      onChange={(ev) =>
                                        updateSet({
                                          [field]:
                                            ev.target.value === ""
                                              ? null
                                              : Number(ev.target.value),
                                        })
                                      }
                                    />
                                  ))}

                                  <button
                                    type="button"
                                    className={
                                      s.done
                                        ? "confirm-btn is-confirmed"
                                        : "confirm-btn"
                                    }
                                    aria-label={`Confirmă setul ${k + 1} · ${e.name}`}
                                    aria-pressed={s.done}
                                    disabled={!s.done && !ready}
                                    onClick={() => updateSet({ done: !s.done })}
                                  >
                                    ✓
                                  </button>

                                  <button
                                    type="button"
                                    className="remove-set-btn"
                                    aria-label={`Șterge setul ${k + 1} · ${e.name}`}
                                    disabled={s.done}
                                    onClick={() =>
                                      editEntry({
                                        sets: e.sets.filter((_, j) => j !== k),
                                      })
                                    }
                                  >
                                    ×
                                  </button>
                                </div>

                                {e.mode === "bar" &&
                                  e.bar !== null &&
                                  s.weight !== null && (
                                    <div className="set-row__sub mono-label num">
                                      <span>=</span>
                                      <strong>{kg(e, s)} kg total</strong>
                                      <span>
                                        (2 × {s.weight} + {e.bar} bară)
                                      </span>
                                    </div>
                                  )}
                              </div>
                            );
                          })}
                        </div>

                        {/* One-Hand Quick Steppers + Add Set + Note Toggle */}
                        <div className="ex-toolbar">
                          {targetSet && (
                            <div
                              className="quick-steppers"
                              role="group"
                              aria-label={`Ajustare rapidă setul ${activeUnconfirmedIdx + 1}`}
                            >
                              <span className="quick-steppers__tag mono-label num">
                                S{padIndex(activeUnconfirmedIdx + 1)}
                              </span>
                              <button
                                type="button"
                                className="step-btn num"
                                onClick={() => adjustTargetSet("weight", -2.5)}
                              >
                                −2.5
                              </button>
                              <button
                                type="button"
                                className="step-btn num"
                                onClick={() => adjustTargetSet("weight", 2.5)}
                              >
                                +2.5 <small>KG</small>
                              </button>
                              <button
                                type="button"
                                className="step-btn num"
                                onClick={() => adjustTargetSet("reps", -1)}
                              >
                                −1
                              </button>
                              <button
                                type="button"
                                className="step-btn num"
                                onClick={() => adjustTargetSet("reps", 1)}
                              >
                                +1 <small>REP</small>
                              </button>
                            </div>
                          )}

                          <div className="ex-toolbar__actions">
                            <button
                              type="button"
                              className="add-set-btn"
                              onClick={() => {
                                const nextIdx = e.sets.length;
                                editEntry({
                                  sets: [
                                    ...e.sets,
                                    {
                                      ...(e.sets.at(-1) ?? blank()),
                                      done: false,
                                    },
                                  ],
                                });
                                setFocusedSetByEx((prev) => ({
                                  ...prev,
                                  [i]: nextIdx,
                                }));
                              }}
                            >
                              + Set
                            </button>

                            {!noteVisible && (
                              <button
                                type="button"
                                className="btn-ghost note-toggle-btn"
                                onClick={() =>
                                  setOpenNotes((prev) => ({
                                    ...prev,
                                    [i]: true,
                                  }))
                                }
                              >
                                + Notiță
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Exercise Note */}
                        {noteVisible && (
                          <div className="ex-note">
                            <div className="field-label">
                              <span className="mono-label">
                                NOTIȚĂ EXERCIȚIU (APARAT / EXECUȚIE / DISCONFORT)
                              </span>
                              {!e.note && (
                                <button
                                  type="button"
                                  className="btn-ghost note-hide-btn"
                                  onClick={() =>
                                    setOpenNotes((prev) => ({
                                      ...prev,
                                      [i]: false,
                                    }))
                                  }
                                >
                                  Ascunde
                                </button>
                              )}
                            </div>
                            <textarea
                              placeholder="Notițe despre exercițiu"
                              maxLength={2000}
                              value={e.note}
                              onChange={(ev) =>
                                editEntry({ note: ev.target.value })
                              }
                            />
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Bottom Add Exercise Picker (Mobile / Tablet & inline end-of-stream) */}
          <div className="session-add-ex">
            <span className="mono-label">EXTINDE ANTRENAMENTUL CURENT</span>
            <Pick
              items={items}
              label="+ Adaugă exercițiu"
              add={(x) => change([...data.entries, entry(x, history)])}
            />
          </div>

          {/* Docked Mobile / Tablet Command Footer */}
          <footer className="session-dock">
            <button
              type="button"
              className="session-dock__discard"
              onClick={() => setConfirmDiscard(true)}
            >
              Renunță
            </button>
            <button
              type="button"
              className="btn-accent session-dock__finish num"
              disabled={!confirmedCount}
              onClick={() => executeEnd(true)}
            >
              Finalizează · {confirmedCount} {confirmedCount === 1 ? "set" : "seturi"}
            </button>
          </footer>
        </div>
      </div>

      {confirmDiscard && (
        <ConfirmDialog
          title="Renunți la acest antrenament?"
          message="Antrenamentul activ și toate seturile bifate în această sesiune vor fi șterse definitiv."
          confirmLabel="Renunță la antrenament"
          cancelLabel="Continuă sesiunea"
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={() => {
            setConfirmDiscard(false);
            executeEnd(false);
          }}
        />
      )}

      {pendingRemoveIndex !== null && data.entries[pendingRemoveIndex] && (
        <ConfirmDialog
          title={`Elimini „${data.entries[pendingRemoveIndex].name}”?`}
          message="Acest exercițiu are deja seturi confirmate în sesiunea curentă. Eliminarea lui va șterge și acele seturi."
          confirmLabel="Elimină exercițiul"
          onCancel={() => setPendingRemoveIndex(null)}
          onConfirm={() => {
            const idx = pendingRemoveIndex;
            setPendingRemoveIndex(null);
            change(reorder(data.entries, idx, 0));
          }}
        />
      )}
    </fieldset>
  );
}
