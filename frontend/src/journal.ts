export type Item = { id: number; name: string; group?: string; keywords?: string };
export type Plan = Item & { exercises: number[] };
export type Lift = {
  weight: number | null;
  reps: number | null;
  done: boolean;
};
export const modes = {
  total: "Total",
  dumbbell: "Pe ganteră",
  bar: "Discuri + bară",
  side: "Pe parte",
};
export type Entry = {
  exerciseId: number;
  name: string;
  mode: keyof typeof modes;
  bar: number | null;
  note: string;
  sets: Lift[];
};
export type Snapshot = { name: string; entries: Entry[] };
export type Workout = {
  id: number;
  revision: number;
  started: string;
  finished: string | null;
  data: Snapshot;
};

export const blank = (): Lift => ({ weight: null, reps: null, done: false });

export const roundWeight = (value: number) =>
  Math.round(value * 10000) / 10000;

export const kg = (e: Entry, s: Lift) =>
  e.mode === "bar"
    ? roundWeight(2 * Number(s.weight) + Number(e.bar))
    : roundWeight(Number(s.weight));

export const unit = (e: Entry) =>
  e.mode === "side" ? "kg/parte" : e.mode === "dumbbell" ? "kg/ganteră" : "kg";

export const inputUnitLabel = (mode: Entry["mode"]) =>
  mode === "bar" || mode === "side"
    ? "KG / PARTE"
    : mode === "dumbbell"
      ? "KG / GANTERĂ"
      : "KG TOTAL";

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString("ro-RO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const timeOfDay = (iso: string) =>
  new Date(iso).toLocaleTimeString("ro-RO", {
    hour: "2-digit",
    minute: "2-digit",
  });

export const durationMinutes = (started: string, finished: string) =>
  Math.max(0, Math.round((Date.parse(finished) - Date.parse(started)) / 60000));

export const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function searchExercises(items: Item[], query: string, group = "") {
  const clean = (s: string) => normalizeText(s).replace(/[^a-z0-9]+/g, " ").trim();
  const words = clean(query).split(" ").filter(Boolean);
  const meaningful = words.filter(w => !["la", "cu", "de", "din", "pe", "the", "with"].includes(w));
  const terms = meaningful.length ? meaningful : words;
  return items.filter((item) => {
    if (group && item.group !== group) return false;
    const lowerBody = ["Cvadricepși", "Femurali", "Gambe", "Adductori", "Fesieri"].includes(item.group ?? "");
    const haystack = clean([item.name, item.group, item.keywords, lowerBody ? "picioare legs" : ""].join(" "));
    const compact = haystack.replaceAll(" ", "");
    return terms.every((part) =>
      haystack.includes(part) || (part.length >= 4 && compact.includes(part)) ||
      (part.endsWith("s") && part.length > 4 && haystack.includes(part.slice(0, -1))),
    );
  });
}

export const padIndex = (index: number) => String(index).padStart(2, "0");

export const summary = (e: Entry) =>
  e.sets
    .filter((s) => s.done)
    .map((s) => kg(e, s) + " " + unit(e) + " × " + s.reps)
    .join(" · ");

export function previous(history: Workout[], id: number, mode?: Entry["mode"]) {
  for (const workout of history) {
    const found = workout.data.entries.find(
      (e) => e.exerciseId === id && (!mode || e.mode === mode) && e.sets.some((s) => s.done),
    );
    if (found) return found;
  }
}

export function entry(item: Item, history: Workout[]): Entry {
  const last = previous(history, item.id);
  return {
    exerciseId: item.id,
    name: item.name,
    mode: last?.mode ?? "total",
    bar: last?.bar ?? null,
    note: "",
    sets: last
      ? last.sets.filter((s) => s.done).map((s) => ({ ...s, done: false }))
      : [blank()],
  };
}

export function isSetReady(e: Entry, s: Lift): boolean {
  if (s.weight === null || Number.isNaN(s.weight) || s.weight < 0 || s.weight > 9999) {
    return false;
  }
  if (
    s.reps === null ||
    !s.reps ||
    s.reps < 1 ||
    s.reps > 9999 ||
    !Number.isInteger(s.reps)
  ) {
    return false;
  }
  if (
    e.mode === "bar" &&
    (e.bar === null || Number.isNaN(e.bar) || e.bar < 0 || e.bar > 999)
  ) {
    return false;
  }
  return true;
}

// One deadline covers authentication, response bodies and the initial journal load.
export async function loadWithDeadline<T>(
  load: (signal: AbortSignal) => Promise<T>,
  timeoutMs = 12_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await load(controller.signal);
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError) {
      throw new Error(
        "Conexiune întreruptă. Verifică dacă ești pe același Wi-Fi cu laptopul și reîncarcă pagina pentru a verifica sesiunea.",
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function api<T = void>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const hasBody = body !== undefined;
  const response = await fetch("/api/" + path, {
    method,
    signal,
    headers: hasBody ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw Error(
      (
        {
          400: "Verifică datele introduse.",
          401: "Autentificare necesară sau date incorecte.",
          403: "Codul de import este incorect.",
          409:
            path === "account/register"
              ? "Numele este deja folosit."
              : "Datele s-au schimbat. Reîncarcă pagina.",
        } as Record<number, string>
      )[response.status] ?? "Operația a eșuat. Verifică serverul.",
    );
  const raw = await response.text();
  return raw && response.headers.get("content-type")?.includes("json")
    ? JSON.parse(raw)
    : (raw as T);
}

export function reorder<T>(list: T[], i: number, offset: number) {
  const copy = [...list];
  const [item] = copy.splice(i, 1);
  if (offset) copy.splice(i + offset, 0, item);
  return copy;
}
