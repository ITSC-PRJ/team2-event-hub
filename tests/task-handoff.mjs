import test from "node:test";
import assert from "node:assert/strict";
import { reconcileHandoffs } from "../src/lib/task-handoff.ts";
import { progressOf } from "../src/lib/event-view.ts";
import { compareText, renderCaption, kindOf } from "../src/lib/task-handoff.ts";
import { handoffPatch, patchTask, publication, reviewLog, taskAccess } from "../src/lib/task-handoff.ts";

const task = {
  id: "article",
  event_id: "talk",
  title: "Bài mời",
  department: "media",
  assignee_id: "A",
  status: "in_progress",
  needs_review: false,
  requires_approval: true,
  checklist: [{ id: "1", label: "Đối chiếu lịch", done: false }],
  depends_on: [],
};
const owner = taskAccess(task, { id: "A", role: "member" });
const lead = taskAccess(task, { id: "B", role: "dept_lead", department: "media" });
const submit = { type: "submit", caption: "Bài viết", poster: "https://example.org/v1" };
const approve = { type: "approve", note: "" };
const publicationOf = (row, rows = []) => publication(row, rows, "talk");

const sync = (before, after) => reconcileHandoffs(before, after, "talk");
const approvedCopy = {
  ...task,
  id: "copy",
  result_kind: "caption",
  status: "approved",
  version: 1,
  caption_text: "18h",
  submissions: [{ version: 1, caption: "18h", decision: "approved" }],
};
const artwork = {
  ...task,
  id: "art",
  result_kind: "poster",
  status: "approved",
  poster_url: "https://example.org/artwork",
};
const publish = {
  ...task,
  id: "publish",
  assignee_id: "B",
  result_kind: "publication",
  status: "approved",
  requires_approval: false,
  depends_on: ["copy", "art"],
};
test("Time changes reopen completed publications and remove them from progress until explicitly finished", () => {
  const before = [approvedCopy, artwork, publish];
  const rows = sync(before, [{ ...approvedCopy, needs_review: true }, artwork, publish]);
  assert.equal(progressOf(before).done, 3);
  assert.equal(progressOf(rows).done, 1);
  assert.equal(rows[2].status, "in_progress");
  assert.equal(publicationOf(rows[2], rows).publishable, false);
  const restored = sync(rows, [approvedCopy, artwork, rows[2]]);
  assert.equal(publicationOf(restored[2], restored).publishable, true);
  assert.equal(restored[2].status, "in_progress");
  assert.deepEqual(sync(restored, restored), restored);
});
test("Changing a deliverable retires its prior approval, content and receipt but preserves the audit trail", () => {
  const before = { ...approvedCopy, delivery: { to: "B", accepted: "earlier" } };
  const [poster] = sync([before], [{ ...before, result_kind: "poster" }]);
  assert.equal(poster.status, "in_progress");
  assert.equal(poster.caption_text, null);
  assert.equal(poster.review_note, null);
  assert.equal(poster.delivery, undefined);
  assert.equal(poster.submissions[0].retired, true);
  assert.equal(poster.submissions[0].caption, "18h");
  assert.throws(() => handoffPatch(poster, { ...submit, poster: "" }, owner, false), /link poster/);
  assert.equal(before.submissions[0].retired, undefined);
  assert.equal(sync([before], [{ ...before, title: "Đổi tiêu đề" }])[0].status, "approved");
});
test("Only pending task-linked deliveries follow assignment changes, removals and later reassignment", () => {
  const delivery = { to: "B", target: "publish", version: 1, from: "A", sent: "today" };
  const source = { ...approvedCopy, delivery };
  const changed = { ...publish, assignee_id: "C", owner: "Lan" };
  const follow = (row, next) => sync([row, publish], [row, next])[0];
  assert.equal(follow(source, changed).delivery.to, "C");
  const free = follow(source, { ...publish, assignee_id: null });
  assert.equal(free.delivery.to, "");
  assert.equal(follow(free, changed).delivery.to, "C");
  assert.equal(follow(source, { ...changed, depends_on: [] }).delivery, undefined);
  assert.equal(follow({ ...source, delivery: { ...delivery, accepted: "done" } }, changed).delivery.to, "B");
  assert.equal(follow({ ...source, delivery: { ...delivery, target: undefined } }, changed).delivery.to, "B");
});

test("Media submissions must contain the required result for that task kind", () => {
  for (const kind of ["caption", "poster", "combined"]) {
    const row = { ...task, result_kind: kind };
    const invalid =
      kind === "caption" ? { caption: "", poster: submit.poster } : { caption: "Ghi chú", poster: "" };
    assert.throws(() => handoffPatch(row, { type: "submit", ...invalid }, owner, false));
    assert.throws(() =>
      handoffPatch(
        { ...row, status: "in_review", caption_text: invalid.caption, poster_url: invalid.poster },
        approve,
        lead,
        false,
      ),
    );
  }
  assert.equal(kindOf({ ...task, title: "Thiết kế poster sự kiện" }), "poster");
  assert.equal(
    handoffPatch({ ...task, result_kind: "poster" }, { ...submit, caption: "" }, owner, false).poster_url,
    submit.poster,
  );
});
test("Combine two approved inputs without completing the post or accepting stale, ambiguous or invalid content", () => {
  const post = {
    ...task,
    id: "post",
    result_kind: "publication",
    requires_approval: false,
    depends_on: ["caption", "poster", "form"],
  };
  const caption = {
    ...task,
    id: "caption",
    result_kind: "caption",
    status: "approved",
    caption_text: "Bài viết",
  };
  const poster = {
    ...task,
    id: "poster",
    result_kind: "poster",
    status: "approved",
    poster_url: submit.poster,
  };
  const form = { ...task, id: "form", result_kind: "result", status: "approved" };
  const rows = [caption, poster, form];
  assert.equal(publicationOf(post, rows).publishable, true);
  assert.equal(post.status, "in_progress");
  for (const invalid of [
    { needs_review: true },
    { poster_url: "xxx" },
    { status: "in_review" },
    { depends_on: ["missing"] },
  ])
    assert.equal(publicationOf(post, [caption, { ...poster, ...invalid }, form]).publishable, false);
  assert.equal(publicationOf(post, [caption, poster]).publishable, false);
  assert.equal(
    publicationOf(post, [caption, poster, { ...form, result_kind: "caption" }]).publishable,
    false,
  );
  assert.equal(publicationOf({ ...post, assignee_id: null }, rows).publishable, false);
});
test("Template updates leave previously sent captions unchanged and show an exact word diff", () => {
  const event = { event_date: "2027-01-10", start_time: "18:00", speaker: "An" };
  const template = "Gặp {{event.speaker}} lúc {{event.start_time}} ngày {{event.event_date}}";
  const old = renderCaption(template, event);
  const next = renderCaption(template, { ...event, start_time: "19:00" });
  assert.equal(old, "Gặp An lúc 18:00 ngày 10/01/2027");
  const diff = compareText(old, next);
  assert.equal(
    diff
      .filter((x) => x.type !== "add")
      .map((x) => x.text)
      .join(""),
    old,
  );
  assert.equal(
    diff
      .filter((x) => x.type !== "remove")
      .map((x) => x.text)
      .join(""),
    next,
  );
});

test("Only the owner edits and a different Lead in scope can review", () => {
  const pending = { ...task, status: "in_review", caption_text: "ok" };
  const wrongDept = taskAccess(task, { id: "C", role: "dept_lead", department: "tech" });
  for (const access of [
    owner,
    wrongDept,
    taskAccess(task),
    taskAccess(task, { id: "A", role: "event_lead" }),
  ])
    assert.throws(() => handoffPatch(pending, approve, access, false));
  assert.throws(() => handoffPatch(task, submit, lead, false));
  assert.throws(() => handoffPatch(task, { type: "finish" }, owner, false));
  assert.equal(handoffPatch(pending, approve, lead, false).status, "approved");
});
test("Checklist, blocker and resume preserve unrelated fields", () => {
  const check = handoffPatch(task, { type: "check", index: 0 }, owner, false);
  assert.equal(check.checklist[0].done, true);
  assert.equal(task.checklist[0].done, false);
  assert.throws(() => handoffPatch(task, { type: "block", note: " " }, owner, false));
  const blocked = handoffPatch(task, { type: "block", note: "Thiếu banner" }, owner, false);
  assert.deepEqual(blocked, { status: "blocked", blocker_note: "Thiếu banner" });
  assert.deepEqual(handoffPatch({ ...task, ...blocked }, { type: "start" }, owner, false), {
    status: "in_progress",
    blocker_note: null,
  });
});
test("Reject empty submissions, invalid links and empty revision requests", () => {
  for (const poster of ["", "ftp://invalid", "https://", "file:///tmp/poster"])
    assert.throws(() => handoffPatch(task, { type: "submit", caption: " ", poster }, owner, false));
  assert.throws(() =>
    handoffPatch({ ...task, status: "in_review" }, { type: "revise", note: " " }, lead, false),
  );
});
test("PATCH round trip through a mock endpoint retains the revised result after a fresh read", async (ctx) => {
  let saved = structuredClone(task);
  const read = () => structuredClone(saved);
  ctx.mock.method(globalThis, "fetch", async (path, init) => {
    assert.equal(path, "/api/tasks/article");
    assert.equal(init.method, "PATCH");
    const patch = JSON.parse(init.body);
    assert.ok(!("review_history" in patch || "change_version" in patch));
    saved = { ...saved, ...patch };
    return Response.json({ data: saved });
  });
  async function run(action, access) {
    const patch = handoffPatch(read(), action, access, false);
    const result = await patchTask(task.id, task.event_id, patch);
    assert.deepEqual(read(), result);
  }
  await run(submit, owner);
  assert.equal(read().status, "in_review");
  await run({ type: "revise", note: "Sửa giờ" }, lead);
  assert.equal(read().review_note, "Sửa giờ");
  assert.equal(read().status, "changes_requested");
  await run({ ...submit, caption: "V2 · 18h" }, owner);
  assert.equal(read().review_note, null);
  await run(approve, lead);
  assert.equal(read().caption_text, "V2 · 18h");
  assert.equal(publicationOf(read()).publishable, true);
  assert.equal(publicationOf({ ...read(), needs_review: true }).publishable, false);
});
test("Input readiness and post readiness are separate, including missing and stale dependencies", () => {
  const ready = {
    ...task,
    status: "approved",
    caption_text: "ok",
    poster_url: submit.poster,
    depends_on: ["poster"],
  };
  const input = { ...task, id: "poster", status: "approved" };
  assert.equal(publicationOf(ready).publishable, false);
  assert.equal(publicationOf(ready, [{ ...input, needs_review: true }]).publishable, false);
  assert.equal(publicationOf(ready, [input]).publishable, true);
  const linked = publicationOf({ ...ready, status: "todo", caption_text: null, poster_url: null }, [input]);
  assert.equal(linked.waiting.length, 0);
  assert.equal(linked.publishable, false);
  assert.throws(() => handoffPatch({ ...task, status: "in_review" }, approve, lead, true));
  assert.throws(() => handoffPatch({ ...task, requires_approval: false }, { type: "finish" }, owner, true));
});
test("Versioned feedback from #11 is read without modifying the stored entries", () => {
  const log = reviewLog({
    review_history: [
      { version: 1, decision: "changes_requested", review_note: "Đổi giờ", caption_text: "V1" },
      { version: 2, decision: "approved", caption_text: "V2" },
    ],
  });
  assert.equal(log.version, 2);
  assert.match(log.history[0], /Đổi giờ/);
  assert.deepEqual(
    log.submissions.map((s) => s.caption),
    ["V1", "V2"],
  );
});
test("Reject API errors and inconsistent or missing response rows", async (ctx) => {
  for (const status of [400, 401, 403, 404, 409, 500]) {
    ctx.mock.method(globalThis, "fetch", async () => Response.json({ error: "invalid" }, { status }));
    await assert.rejects(patchTask(task.id, task.event_id, {}));
    ctx.mock.restoreAll();
  }
  for (const data of [null, { ...task, id: "different" }, { ...task, event_id: "other" }, task]) {
    ctx.mock.method(globalThis, "fetch", async () => Response.json({ data }));
    await assert.rejects(patchTask(task.id, task.event_id, { status: "approved" }));
    ctx.mock.restoreAll();
  }
});

test("A reviewed asset from another event cannot supply the linked post", () => {
  const foreign = { ...artwork, event_id: "different" };
  const result = publicationOf(publish, [approvedCopy, foreign]);
  assert.equal(result.publishable, false);
  assert.equal(result.poster, null);
  assert.deepEqual(result.waiting, ["art"]);
  assert.ok(result.reasons.includes("Thẻ phụ thuộc không cùng sự kiện"));
});

test("Shared checks keep input readiness separate from URL validity, review and publication", () => {
  const post = { ...publish, status: "todo", depends_on: ["copy", "art", "art"] };
  const bad = publicationOf(post, [approvedCopy, { ...artwork, poster_url: "invalid" }]);
  assert.deepEqual(bad.waiting, []);
  assert.equal(bad.publishable, false);
  assert.deepEqual(bad.reasons, ["Link poster không hợp lệ"]);
  assert.equal(publicationOf(post, [approvedCopy, artwork]).publishable, true);
  assert.equal(post.status, "todo");
  const direct = { ...task, caption_text: "Bài mời", poster_url: artwork.poster_url };
  assert.deepEqual(publicationOf(direct).reasons, ["Chưa được duyệt"]);
});

test("Form + caption + poster: stale poster reopens the post until its owner finishes again", () => {
  const form = { ...task, id: "form", result_kind: "result", status: "approved" };
  const post = { ...publish, depends_on: ["form", "copy", "art"] };
  const before = [form, approvedCopy, artwork, post];
  assert.equal(progressOf(before).percent, 100);
  const after = sync(before, [form, approvedCopy, { ...artwork, needs_review: true }, post]);
  assert.equal(progressOf(after).percent, 50);
  const restored = sync(after, [form, approvedCopy, artwork, after[3]]);
  assert.equal(progressOf(restored).percent, 75);
  assert.equal(publicationOf(restored[3], restored).publishable, true);
  assert.equal(restored[3].status, "in_progress");
});
