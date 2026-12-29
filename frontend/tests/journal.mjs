import { test } from "node:test";
import assert from "node:assert/strict";
import { entry, kg, summary, reorder, previous, searchExercises } from "../src/journal.ts";
import { compareReps, insight } from "../src/analysis.ts";

test("bar total and previous sets are copied without confirmation", () => {
  const lift = {
    exerciseId: 1,
    mode: "bar",
    bar: 20,
    sets: [
      { weight: 15, reps: 10, done: true },
      { weight: 20, reps: 3, done: false },
    ],
  };
  assert.equal(summary(lift), "50 kg × 10");
  const next = entry({ id: 1, name: "Bench" }, [{ data: { entries: [lift] } }]);
  assert.equal(next.sets.length, 1);
  assert.equal(summary(next), "");
  next.bar = 15;
  assert.equal(kg(next, next.sets[0]), 45);
  assert.equal(summary(lift), "50 kg × 10");
  assert.equal(kg({ ...lift, mode: "side" }, lift.sets[0]), 15);
});
test("order changes leave original intact", () => {
  const plan = [3, 2, 1];
  assert.deepEqual(reorder(plan, 1, -1), [2, 3, 1]);
  assert.deepEqual(plan, [3, 2, 1]);
});
test("analysis compares nearby loads only", () => {
  assert.match(insight([20, 22, 24]), /2.00 kg/);
  assert.equal(
    compareReps([
      { max: 20, reps: 8 },
      { max: 50, reps: 8 },
      { max: 50, reps: 10 },
    ]),
    "",
  );
  assert.match(
    compareReps([8, 10, 12].map((reps) => ({ max: 50, reps }))),
    /9.0/,
  );
});

test("trend uses singular when only one session is missing", () => {
  assert.match(insight([50, 55]), /o ședință /);
  assert.match(insight([50]), /2 ședințe /);
});

test("catalog supports Romanian, unaccented, English and group searches", () => {
  const items = [
    { id: 1, name: "Preacher Curl", group: "Biceps", keywords: "flexii bancă Scott" },
    { id: 2, name: "Pull-up", group: "Spate", keywords: "tracțiuni" },
    { id: 3, name: "Front Squat", group: "Cvadricepși", keywords: "genuflexiuni" },
  ];
  for (const query of ["banca scott", "scott flexii", "preacher curls"])
    assert.deepEqual(searchExercises(items, query), [items[0]]);
  assert.deepEqual(searchExercises(items, "tractiuni", "Spate"), [items[1]]);
  assert.deepEqual(searchExercises(items, "pullup", "Biceps"), []);
  assert.deepEqual(searchExercises(items, "picioare"), [items[2]]);
});

test("in-session reference uses the latest confirmed set in the selected mode", () => {
  const first = { exerciseId: 1, mode: "side", sets: [{ done: true }] };
  const last = { ...first, mode: "bar" };
  const history = [{ data: { entries: [last] } }, { data: { entries: [first] } }];
  assert.equal(previous(history, 1, "side"), first);
  assert.equal(previous(history, 1, "dumbbell"), undefined);
  assert.equal(previous(history, 1), last);
});
