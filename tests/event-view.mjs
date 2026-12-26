// Node 22.6+ · node --experimental-strip-types --test tests/event-view.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { deadline, eventDate, normalize, progressOf, taskLabel } from "../src/lib/event-view.ts";

test("an empty event has no completed tasks", () => {
  assert.deepEqual(progressOf([]), { done: 0, total: 0, percent: 0 });
});

test("only approval without a pending recheck counts across all views", () => {
  const tasks = [
    { status: "approved", needs_review: false },
    { status: "approved", needs_review: true },
    { status: "in_review", needs_review: false },
  ];
  assert.deepEqual(progressOf(tasks), { done: 1, total: 3, percent: 33 });
  assert.equal(taskLabel(tasks[1]), "Cần rà soát");
  assert.equal(taskLabel({ ...tasks[0], requires_approval: false }), "Hoàn thành");
  assert.equal(taskLabel({ ...tasks[0], requires_approval: true }), "Đã duyệt");
});

test("Vietnamese search handles accents, case and spaces", () => {
  assert.equal(normalize("  ĐÀ NẴNG  "), "da nang");
});

test("event days are calendar dates and deadlines use Vietnam time", () => {
  assert.equal(eventDate("2027-01-10"), "10/01/2027");
  const local = deadline("2027-01-09T18:30:00Z");
  assert.match(local, /01:30/);
  assert.match(local, /10\/01\/2027/);
});
