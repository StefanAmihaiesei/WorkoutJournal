import {
  date,
  durationMinutes,
  modes,
  padIndex,
  summary,
  timeOfDay,
  type Workout,
} from "../journal";

type HistoryViewProps = {
  history: Workout[];
  onGoToRoutines: () => void;
};

export default function HistoryView({
  history,
  onGoToRoutines,
}: HistoryViewProps) {
  const totalConfirmedSets = history.reduce(
    (acc, w) =>
      acc +
      w.data.entries.flatMap((e) => e.sets).filter((s) => s.done).length,
    0,
  );

  return (
    <div className="view-container">
      <section className="page-head">
        <div className="page-head__main">
          <p className="mono-label">
            03 // ARHIVĂ ·{" "}
            <span className="num">{history.length}</span> {history.length === 1 ? "ȘEDINȚĂ" : "ȘEDINȚE"} ·{" "}
            <span className="num">{totalConfirmedSets}</span> {totalConfirmedSets === 1 ? "SET CONFIRMAT" : "SETURI CONFIRMATE"}
          </p>
          <h1>ISTORIC</h1>
        </div>
      </section>

      {history.length === 0 ? (
        <div className="empty-panel">
          <p className="mono-label">00 ANTRENAMENTE ÎNREGISTRATE</p>
          <p>Aici apar antrenamentele finalizate, în ordine cronologică inversă.</p>
          <button type="button" className="btn-ink" onClick={onGoToRoutines}>
            Mergi la rutine
          </button>
        </div>
      ) : (
        <div className="history-ledger">
          {history.map((w, idx) => {
            const logNumber = history.length - idx;
            const mins = w.finished
              ? durationMinutes(w.started, w.finished)
              : 0;
            const confirmedEntries = w.data.entries.filter(
              (e) => summary(e) || e.note,
            );
            const workoutSetsCount = w.data.entries
              .flatMap((e) => e.sets)
              .filter((s) => s.done).length;

            return (
              <article className="history-entry" key={w.id}>
                <aside className="history-entry__meta">
                  <div className="history-entry__id-row">
                    <span className="mono-label num">
                      ȘEDINȚA #{padIndex(logNumber)}
                    </span>
                    <span className="mono-label num">{mins} MIN</span>
                  </div>
                  <h2 className="history-entry__title">{w.data.name}</h2>
                  <div className="history-entry__sub mono-label num">
                    <div>
                      {date(w.started)} · {timeOfDay(w.started)}
                    </div>
                    <div>{workoutSetsCount} {workoutSetsCount === 1 ? "SET CONFIRMAT" : "SETURI CONFIRMATE"}</div>
                  </div>
                </aside>

                <div className="history-entry__table">
                  {confirmedEntries.map((e, eIdx) => {
                    const line = summary(e);
                    return (
                      <div className="history-ex-row" key={eIdx}>
                        <div className="history-ex-row__head">
                          <span className="mono-label num">
                            {padIndex(eIdx + 1)}
                          </span>
                          <strong className="history-ex-row__name">
                            {e.name}
                          </strong>
                          <span className="history-ex-row__mode mono-label num">
                            {modes[e.mode]}
                            {e.mode === "bar" && e.bar !== null
                              ? ` · BARĂ ${e.bar} KG`
                              : ""}
                          </span>
                        </div>
                        {line && <p className="history-ex-row__sets num">{line}</p>}
                        {e.note && (
                          <p className="history-ex-row__note">{e.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
