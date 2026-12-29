import { useState } from "react";
import {
  date,
  durationMinutes,
  padIndex,
  reorder,
  type Item,
  type Plan,
  type Workout,
} from "../journal";
import ConfirmDialog from "./ConfirmDialog";
import { Order, Pick } from "./ExerciseControls";

type RoutinesViewProps = {
  plans: Plan[];
  items: Item[];
  history: Workout[];
  editingPlan: Plan | null;
  onEditPlan: (plan: Plan | null) => void;
  onStartPlan: (plan: Plan) => void;
  onSavePlan: (plan: Plan) => void;
  onDeletePlan: (id: number) => void;
};

export default function RoutinesView({
  plans,
  items,
  history,
  editingPlan,
  onEditPlan,
  onStartPlan,
  onSavePlan,
  onDeletePlan,
}: RoutinesViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const itemName = (id: number) =>
    items.find((x) => x.id === id)?.name ?? "Exercițiu #" + id;

  const latestWorkout = history[0];
  const latestConfirmedSets = latestWorkout
    ? latestWorkout.data.entries
        .flatMap((e) => e.sets)
        .filter((s) => s.done).length
    : 0;

  return (
    <div className="view-container">
      {/* Operational Header Bar */}
      <section
        className={
          editingPlan ? "page-head is-editing-mobile" : "page-head"
        }
      >
        <div className="page-head__main">
          <p className="mono-label">
            01 //{" "}
            <span className="num">{history.length}</span>{" "}
            {history.length === 1 ? "ANTRENAMENT FINALIZAT" : "ANTRENAMENTE FINALIZATE"}
          </p>
          <h1>RUTINE</h1>
        </div>
        <div className="page-head__actions">
          <button
            type="button"
            onClick={() => onEditPlan({ id: 0, name: "", exercises: [] })}
          >
            + Rutină
          </button>
          <button
            type="button"
            className="btn-accent"
            onClick={() =>
              onStartPlan({ id: 0, name: "Antrenament liber", exercises: [] })
            }
          >
            Începe fără rutină
          </button>
        </div>
      </section>

      {/* Last Session Telemetry Strip */}
      <section
        className={
          editingPlan
            ? "telemetry-strip is-editing-mobile"
            : "telemetry-strip"
        }
        aria-label="Ultima ședință"
      >
        <div className="telemetry-cell">
          <span className="mono-label">ULTIMA ȘEDINȚĂ</span>
          <strong className="num">
            {latestWorkout ? latestWorkout.data.name : "Nicio ședință finalizată"}
          </strong>
        </div>
        <div className="telemetry-cell">
          <span className="mono-label">DATĂ</span>
          <strong className="num">
            {latestWorkout ? date(latestWorkout.started) : "—"}
          </strong>
        </div>
        <div className="telemetry-cell">
          <span className="mono-label">VOLUM CONFIRMAT</span>
          <strong className="num">
            {latestWorkout && latestWorkout.finished
              ? `${latestConfirmedSets} ${latestConfirmedSets === 1 ? "set" : "seturi"} · ${durationMinutes(
                  latestWorkout.started,
                  latestWorkout.finished,
                )} min`
              : "—"}
          </strong>
        </div>
      </section>

      <div
        className={
          editingPlan ? "routines-workspace has-editor" : "routines-workspace"
        }
      >
        {/* Routine Ledger */}
        <section
          className={
            editingPlan ? "routines-roster is-background" : "routines-roster"
          }
          aria-label="Lista rutinelor"
        >
          <div className="section-bar">
            <span className="mono-label section-bar__primary">
              RUTINELE MELE (<span className="num">{plans.length}</span>)
            </span>
            <span className="mono-label section-bar__hint">
              START SAU EDITARE
            </span>
          </div>

          {plans.length === 0 ? (
            <div className="empty-panel">
              <p className="mono-label">00 RUTINE DEFINITE</p>
              <p>
                Creează o rutină reutilizabilă sau pornește direct un antrenament liber.
              </p>
              <button
                type="button"
                onClick={() => onEditPlan({ id: 0, name: "", exercises: [] })}
              >
                + Creează prima rutină
              </button>
            </div>
          ) : (
            <div className="plan-grid">
              {plans.map((p, index) => {
                const isSelected = editingPlan?.id === p.id && p.id !== 0;
                return (
                  <article
                    key={p.id}
                    className={isSelected ? "plan-cell is-selected" : "plan-cell"}
                  >
                    <div className="plan-cell__top">
                      <span className="mono-label num">
                        PLAN / {padIndex(index + 1)}
                      </span>
                      <span className="mono-label num">
                        {p.exercises.length}{" "}
                        {p.exercises.length === 1 ? "EXERCIȚIU" : "EXERCIȚII"}
                      </span>
                    </div>

                    <h2 className="plan-cell__title">{p.name}</h2>

                    {p.exercises.length > 0 ? (
                      <ol className="plan-manifest">
                        {p.exercises.map((exId, exIdx) => (
                          <li key={exIdx}>
                            <span className="plan-manifest__idx num">
                              {padIndex(exIdx + 1)}
                            </span>
                            <span className="plan-manifest__name">
                              {itemName(exId)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="plan-empty-hint">
                        Niciun exercițiu configurat — adaugă primul exercițiu.
                      </p>
                    )}

                    <div className="plan-cell__actions">
                      <button type="button" onClick={() => onEditPlan(p)}>
                        Editează
                      </button>
                      <button
                        type="button"
                        className="btn-ink"
                        onClick={() => onStartPlan(p)}
                      >
                        Începe
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Routine Specification Editor */}
        {editingPlan && (
          <section className="editor-panel" aria-label="Editor rutină">
            <div className="section-bar">
              <span className="mono-label">
                {editingPlan.id ? `EDITARE // ID #${editingPlan.id}` : "CONFIGURARE // RUTINĂ NOUĂ"}
              </span>
              <button
                type="button"
                className="btn-ghost bar-close-btn"
                onClick={() => onEditPlan(null)}
              >
                Închide ×
              </button>
            </div>

            <div className="editor-body">
              <h2>{editingPlan.id ? "EDITEAZĂ RUTINA" : "RUTINĂ NOUĂ"}</h2>

              <label className="field">
                <span className="field-label">
                  <span>NUMELE RUTINEI</span>
                  <span className="mono-label num">
                    {editingPlan.name.length}/100
                  </span>
                </span>
                <input
                  placeholder="ex. Upper A"
                  maxLength={100}
                  value={editingPlan.name}
                  onChange={(ev) =>
                    onEditPlan({ ...editingPlan, name: ev.target.value })
                  }
                />
              </label>

              <div className="editor-sequence">
                <div className="field-label">
                  <span>ORDINE EXERCIȚII</span>
                  <span className="mono-label num">
                    {editingPlan.exercises.length} ÎN LISTĂ
                  </span>
                </div>

                {editingPlan.exercises.length === 0 ? (
                  <p className="editor-empty">
                    Selectează exerciții din catalogul de mai jos pentru a compune rutina.
                  </p>
                ) : (
                  <div className="sequence-table">
                    {editingPlan.exercises.map((id, i) => (
                      <div className="sequence-row" key={i}>
                        <span className="sequence-row__num mono-label num">
                          {padIndex(i + 1)}
                        </span>
                        <span className="sequence-row__name">{itemName(id)}</span>
                        <Order
                          index={i}
                          size={editingPlan.exercises.length}
                          move={(offset) =>
                            onEditPlan({
                              ...editingPlan,
                              exercises: reorder(editingPlan.exercises, i, offset),
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                <Pick
                  items={items}
                  add={(selected) =>
                    onEditPlan({
                      ...editingPlan,
                      exercises: [...editingPlan.exercises, selected.id],
                    })
                  }
                />
              </div>

              <footer className="editor-footer">
                {!!editingPlan.id && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setConfirmDelete(true)}
                  >
                    Șterge
                  </button>
                )}
                <div className="editor-footer__right">
                  <button type="button" onClick={() => onEditPlan(null)}>
                    Anulează
                  </button>
                  <button
                    type="button"
                    className="btn-accent"
                    disabled={!editingPlan.name.trim()}
                    onClick={() => onSavePlan(editingPlan)}
                  >
                    Salvează
                  </button>
                </div>
              </footer>
            </div>
          </section>
        )}
      </div>

      {confirmDelete && editingPlan && !!editingPlan.id && (
        <ConfirmDialog
          title={`Ștergi rutina „${editingPlan.name}”?`}
          message="Rutina va fi eliminată din planificare. Istoricul antrenamentelor efectuate se păstrează intact."
          confirmLabel="Șterge rutina"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            onDeletePlan(editingPlan.id);
          }}
        />
      )}
    </div>
  );
}
