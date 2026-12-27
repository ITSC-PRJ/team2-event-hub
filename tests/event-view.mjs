import assert from "node:assert/strict";
import test from "node:test";
import { dayOf, canUseInput, groupEvent, localDue, sectionLead } from "../src/lib/mastersheet.ts";
import {
  deadline,
  eventDate,
  normalize,
  progressOf,
  projectProgress,
  taskLabel,
  taskStatus,
  waitingInputs,
} from "../src/lib/event-view.ts";

test("Server reads exclude downstream completion when a required source is stale or missing", () => {
  const post = {
    id: "p",
    status: "approved",
    requires_approval: false,
    depends_on: ["a"],
    needs_review: false,
  };
  const caption = { id: "a", status: "approved", needs_review: true };
  assert.equal(progressOf(projectProgress([caption, post])).done, 0);
  assert.equal(progressOf(projectProgress([post])).done, 0);
  assert.equal(progressOf(projectProgress([{ ...caption, needs_review: false }, post])).done, 2);
  assert.equal(post.status, "approved");
});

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
  assert.equal(taskStatus(tasks[1]), "Đã duyệt");
  assert.equal(taskLabel(tasks[1]), "Đã duyệt · Cần rà soát");
  assert.equal(taskStatus({ ...tasks[1], status: "changes_requested" }), "Cần sửa lại");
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

test("group by local date and keep the department lead on nested media assets", () => {
  const lead = { id: "u1", department: "media", role: "dept_lead" };
  const tasks = ["2027-01-09T16:59:00Z", "2027-01-09T17:00:00Z", "2027-01-11T00:00:00Z"].map((due_at, i) => ({
    department: "media",
    due_at,
    caption_text: i === 1 ? "Info" : "",
  }));
  const sheet = groupEvent({ event_date: "2027-01-10" }, tasks, [lead]);
  assert.deepEqual(
    sheet.tasks.map((t) => t.section),
    ["media0", "media1-assets", "media2"],
  );
  assert.equal(sectionLead(sheet, "media1-assets"), lead);
  assert.equal(tasks[0].section, undefined);
  assert.equal(localDue("2027-01-12", tasks[1].due_at), "2027-01-12T00:00:00+07:00");
});

test("a dependency cannot point back to the edited task", () => {
  const tasks = [{ id: "a", depends_on: ["b"] }, { id: "b", depends_on: ["c"] }, { id: "c" }];
  assert.equal(canUseInput(tasks, "a", "a"), false);
  assert.equal(canUseInput(tasks, "c", "a"), false);
  assert.equal(canUseInput(tasks, "a", "c"), true);
});

test("Missing and malformed deadlines stay editable, without invalid date exceptions", () => {
  for (const due of [undefined, null, "", "not-a-date"]) {
    assert.equal(dayOf(due), "");
    assert.equal(deadline(due), "Chưa có hạn");
    assert.equal(localDue("2027-01-10", due), "2027-01-10T18:00:00+07:00");
  }
});

test("Pending IDs match #11 for duplicates, self references, other events and missing rows", () => {
  const task = { id: "post", event_id: "A", status: "approved", needs_review: false,
    depends_on: ["post", "absent", "other", "other", "done"] };
  const byId = new Map([
    ["post", task],
    ["other", { ...task, id: "other", event_id: "B" }],
    ["done", { ...task, id: "done" }],
  ]);
  assert.deepEqual(waitingInputs(task, byId), ["post", "absent", "other"]);
});
