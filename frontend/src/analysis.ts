export function insight(values: number[]) {
  const n = values.length;
  if (n === 2) return "Mai ai nevoie de o ședință pentru estimarea tendinței.";
  if (n < 3)
    return (
      "Mai ai nevoie de " + (3 - n) + " ședințe pentru estimarea tendinței."
    );
  // Least squares fit over the last comparable sessions.
  const center = (n - 1) / 2;
  const slope =
    values.reduce((sum, y, x) => sum + (x - center) * y, 0) /
    values.reduce((sum, _, x) => sum + (x - center) ** 2, 0);
  const trend =
    Math.abs(slope) < 0.05
      ? "Stabil"
      : (slope > 0 ? "+" : "") + slope.toFixed(2) + " kg / ședință";
  return (
    trend +
    " în ultimele " +
    n +
    " ședințe. " +
    (slope < -0.05
      ? "Compară numărul de repetări și notițele înainte să interpretezi scăderea."
      : slope > 0.05
        ? "Greutatea maximă a crescut. Verifică dacă ai păstrat și repetările."
        : "Urmărește repetările la aceeași greutate pentru a vedea progresul.")
  );
}

type Point = { max: number; reps: number };
// Estimate a baseline with up to three nearest historical loads.
// Exclude the current observation, and avoid extrapolating across large jumps.
export function compareReps(points: Point[]) {
  const latest = points.at(-1);
  if (!latest) return "";
  const neighbors = points
    .slice(0, -1)
    .reverse()
    .map((p) => ({ ...p, distance: Math.abs(p.max - latest.max) }))
    .filter((p) => p.distance <= latest.max * 0.05)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);
  if (neighbors.length < 2) return "";
  const baseline =
    neighbors.reduce((sum, p) => sum + p.reps, 0) / neighbors.length;
  const delta = latest.reps - baseline;
  const tip =
    delta >= 1
      ? "Ai depășit media la greutăți similare."
      : delta <= -1
        ? "Ai făcut mai puține repetări decât de obicei. Compară pauzele și ordinea exercițiilor."
        : "Numărul de repetări a rămas aproape de medie.";
  return (
    "La ultima greutate maximă ai făcut " +
    latest.reps +
    " repetări. Media celor mai apropiate " +
    neighbors.length +
    " ședințe (±5% din greutate) este " +
    baseline.toFixed(1) +
    ". " +
    tip
  );
}
