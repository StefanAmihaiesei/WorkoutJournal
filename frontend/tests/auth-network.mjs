import { test } from "node:test";
import assert from "node:assert/strict";
import { api, loadWithDeadline } from "../src/journal.ts";

test("login timeout releases the form without a second POST", async (t) => {
  const request = t.mock.method(globalThis, "fetch", (_, { signal }) =>
    new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason));
    }),
  );
  await assert.rejects(loadWithDeadline(
    (signal) => api("account/login", "POST", {}, signal), 15,
  ), /Wi-Fi/);
  assert.equal(request.mock.callCount(), 1);
});

test("deadline covers journal response body after successful login", async (t) => {
  t.mock.method(globalThis, "fetch", (url, { signal }) =>
    url.endsWith("login") ? new Response("") : {
      ok: true,
      text: () => new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
    },
  );
  await assert.rejects(loadWithDeadline(async (signal) => {
    await api("account/login", "POST", {}, signal);
    await api("workouts", "GET", undefined, signal);
  }, 30), /Wi-Fi/);
});

test("401 preserves the credential error", async (t) => {
  t.mock.method(globalThis, "fetch", () => new Response("", { status: 401 }));
  await assert.rejects(loadWithDeadline(
    (signal) => api("account/login", "POST", {}, signal),
  ), /date incorecte/);
});
