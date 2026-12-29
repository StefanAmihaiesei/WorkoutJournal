import { useRef, useState } from "react";
import { searchExercises, type Item } from "../journal";

export function GroupFilter({ items, value, change }: {
  items: Item[];
  value: string;
  change: (value: string) => void;
}) {
  const groups = [...new Set(items.map(i => i.group).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "ro"));
  return (
    <select aria-label="Grupă musculară" value={value} onChange={(e) => change(e.target.value)}>
      <option value="">Toate grupele</option>
      {groups.map(g => <option key={g} value={g}>{g}</option>)}
    </select>
  );
}

export function Pick({
  items,
  add,
  label = "+ Adaugă exercițiu în listă",
}: {
  items: Item[];
  add: (item: Item) => void;
  label?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [open, setOpen] = useState(false);
  const results = open ? searchExercises(items, query, group) : [];
  return (
    <div className="picker-wrap">
      <button type="button" aria-haspopup="dialog" onClick={() => {
        setOpen(true);
        dialog.current?.showModal();
      }}>{label}</button>
      <dialog className="exercise-browser" ref={dialog} aria-label="Alege exercițiul"
        onClose={() => { setOpen(false); setQuery(""); setGroup(""); }}>
        <div className="section-bar">
          <span className="mono-label">EXERCIȚII · {results.length}</span>
          <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>Închide</button>
        </div>
        <div className="exercise-filters">
          <input type="search" aria-label="Caută în catalog" placeholder="Caută în română sau engleză…"
            value={query} onChange={e => setQuery(e.target.value)} />
          <GroupFilter items={items} value={group} change={setGroup} />
        </div>
        <div className="exercise-results" key={group + "/" + query}>
          {!results.length && <p>Încearcă alt nume sau altă grupă musculară.</p>}
          {results.map(item => (
            <button type="button" key={item.id} onClick={() => {
              dialog.current?.close();
              add(item);
            }}>
              <span>{item.name}</span><small className="mono-label">{item.group}</small>
            </button>
          ))}
        </div>
      </dialog>
    </div>
  );
}

export function Order({
  index,
  size,
  move,
}: {
  index: number;
  size: number;
  move: (offset: number) => void;
}) {
  return (
    <div className="order-group" role="group" aria-label="Ordine exercițiu">
      <button
        type="button"
        className="order-btn"
        aria-label="Mută sus"
        title="Mută sus"
        disabled={index === 0}
        onClick={() => move(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        className="order-btn"
        aria-label="Mută jos"
        title="Mută jos"
        disabled={index === size - 1}
        onClick={() => move(1)}
      >
        ↓
      </button>
      <button
        type="button"
        className="order-btn order-btn--remove"
        aria-label="Elimină"
        title="Elimină"
        onClick={() => move(0)}
      >
        ×
      </button>
    </div>
  );
}
