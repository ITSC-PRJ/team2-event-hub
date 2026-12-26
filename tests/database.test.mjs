import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const sourcePath = path.join(process.cwd(), "src/types/database.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const db = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

function makeTask(overrides = {}) {
  return {
    id: "t-base",
    event_id: "evt-1",
    title: "Thẻ mẫu",
    description: null,
    department: "media",
    assignee_id: null,
    due_at: "2027-01-08T14:00:00Z",
    status: "todo",
    blocker_note: null,
    checklist: [],
    caption_text: null,
    poster_url: null,
    review_note: null,
    used_fields: [],
    needs_review: false,
    impact_response: null,
    requires_approval: false,
    depends_on: [],
    review_history: [],
    change_version: 0,
    created_at: "2026-12-26T00:00:00Z",
    ...overrides,
  };
}

test("calculateProgress returns 0% when there are no tasks", () => {
  assert.deepEqual(db.calculateProgress([]), {
    completed: 0,
    total: 0,
    needsReview: 0,
    percent: 0,
  });
});

test("isTaskCompleted and calculateProgress exclude approved tasks needing review", () => {
  const tasks = [
    makeTask({ id: "t1", status: "approved", needs_review: false }),
    makeTask({ id: "t2", status: "approved", needs_review: true }),
    makeTask({ id: "t3", status: "in_review", needs_review: false }),
    makeTask({ id: "t4", status: "todo", needs_review: false }),
  ];

  assert.equal(db.isTaskCompleted(tasks[0]), true);
  assert.equal(db.isTaskCompleted(tasks[1]), false);
  assert.deepEqual(db.calculateProgress(tasks), {
    completed: 1,
    total: 4,
    needsReview: 1,
    percent: 25,
  });
});

test("getTaskStatusLabel distinguishes regular vs approval tasks", () => {
  assert.equal(
    db.getTaskStatusLabel({ status: "approved", requires_approval: false }),
    "Hoàn thành"
  );
  assert.equal(
    db.getTaskStatusLabel({ status: "approved", requires_approval: true }),
    "Đã duyệt"
  );
  assert.equal(
    db.getTaskStatusLabel({ status: "in_review", requires_approval: true }),
    "Chờ duyệt"
  );
});

test("isPostReady supports 1-arg calls only when task has no dependencies", () => {
  const standalonePost = makeTask({
    id: "post-solo",
    caption_text: "Caption hoàn chỉnh",
    poster_url: "https://example.com/poster.png",
    status: "approved",
    needs_review: false,
    depends_on: [],
  });

  assert.equal(db.isPostReady(standalonePost), true);
  assert.deepEqual(db.getPostReadiness(standalonePost), {
    ready: true,
    missingReasons: [],
  });
});

test("isPostReady returns false for both 1-arg and 2-arg calls when dependency needs review", () => {
  const posterTask = makeTask({
    id: "poster-1",
    title: "Thiết kế poster",
    status: "approved",
    needs_review: true,
    requires_approval: true,
  });
  const postTask = makeTask({
    id: "post-1",
    title: "Bài đăng Workshop",
    caption_text: "Caption đã duyệt",
    poster_url: "https://example.com/poster.png",
    status: "approved",
    needs_review: false,
    requires_approval: true,
    depends_on: ["poster-1"],
  });

  assert.equal(db.isPostReady(postTask), false);
  assert.deepEqual(db.getPostReadiness(postTask).missingReasons, [
    "Chưa đủ dữ liệu để kiểm tra công việc phụ thuộc",
  ]);

  assert.equal(db.isPostReady(postTask, [posterTask, postTask]), false);
  assert.deepEqual(
    db.getPostReadiness(postTask, [posterTask, postTask]).missingReasons,
    ["Cần rà soát đầu vào: Thiết kế poster"]
  );
});

test("getTaskReadiness evaluates handoff task dependencies independently of post fields", () => {
  const form = makeTask({ id: "a", title: "Tạo form đăng ký", status: "approved" });
  const caption = makeTask({
    id: "b",
    title: "Viết caption",
    status: "approved",
    requires_approval: true,
  });
  const poster = makeTask({
    id: "c",
    title: "Thiết kế poster",
    status: "approved",
    requires_approval: true,
  });
  const publish = makeTask({
    id: "d",
    title: "Đăng bài",
    status: "todo",
    depends_on: ["a", "b", "c", "c"],
  });

  assert.deepEqual(db.getTaskReadiness(publish, [form, caption, poster, publish]), {
    ready: true,
    missingReasons: [],
  });

  const posterInReview = { ...poster, status: "in_review" };
  assert.deepEqual(
    db.getTaskReadiness(publish, [form, caption, posterInReview, publish]),
    {
      ready: false,
      missingReasons: ["Đang chờ: Thiết kế poster"],
    }
  );

  const missingDep = { ...publish, depends_on: ["non-existent"] };
  assert.deepEqual(db.getTaskReadiness(missingDep, [publish]), {
    ready: false,
    missingReasons: ["Không tìm thấy thẻ phụ thuộc"],
  });

  const selfDep = { ...publish, depends_on: ["d"] };
  assert.deepEqual(db.getTaskReadiness(selfDep, [selfDep]), {
    ready: false,
    missingReasons: ["Thẻ không thể tự phụ thuộc vào chính nó"],
  });

  const crossEventTask = makeTask({
    id: "other-evt",
    event_id: "evt-2",
    title: "Thẻ sự kiện khác",
    status: "approved",
  });
  const crossDep = { ...publish, depends_on: ["other-evt"] };
  assert.deepEqual(db.getTaskReadiness(crossDep, [crossDep, crossEventTask]), {
    ready: false,
    missingReasons: ["Thẻ phụ thuộc không cùng sự kiện"],
  });
});

test("getPostReadiness reports missing caption, poster, approval, and review flags", () => {
  const incomplete = makeTask({
    id: "p-inc",
    caption_text: "  ",
    poster_url: null,
    status: "in_review",
    needs_review: true,
  });

  assert.deepEqual(db.getPostReadiness(incomplete), {
    ready: false,
    missingReasons: [
      "Thiếu caption",
      "Thiếu link poster",
      "Chưa được duyệt",
      "Cần rà soát sau khi đổi thông tin sự kiện",
    ],
  });
});

test("getTaskDependents returns reverse dependents and ignores self-references", () => {
  const poster = makeTask({ id: "c", depends_on: ["c"] });
  const publish = makeTask({ id: "d", depends_on: ["c"] });
  const unrelated = makeTask({ id: "e", depends_on: [] });

  const dependents = db.getTaskDependents("c", [poster, publish, unrelated]);
  assert.deepEqual(
    dependents.map((task) => task.id),
    ["d"]
  );
});
