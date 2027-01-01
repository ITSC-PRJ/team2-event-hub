import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const sourcePath = path.join(process.cwd(), "src/lib/notifications.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const notify = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("filterAffectedTasks selects only MC & reception when start_time changes", () => {
  const tasks = [
    { id: "mc", title: "Kịch bản MC", used_fields: ["start_time", "speaker"] },
    { id: "rec", title: "Đón khách", used_fields: ["start_time", "location"] },
    { id: "floor", title: "Sơ đồ chỗ ngồi", used_fields: ["location"] },
    { id: "none", title: "Slide demo", used_fields: [] },
  ];

  const affected = notify.filterAffectedTasks(tasks, "start_time");
  assert.deepEqual(
    affected.map((t) => t.id),
    ["mc", "rec"],
  );
});

test("validateEventFieldChange enforces format, non-empty, and changed values", () => {
  assert.deepEqual(
    notify.validateEventFieldChange("start_time", "18:00:00", "19:00"),
    { ok: true, field: "start_time", oldValue: "18:00", newValue: "19:00" },
  );
  assert.equal(
    notify.validateEventFieldChange("start_time", "18:00", "18:00").ok,
    false,
  );
  assert.equal(
    notify.validateEventFieldChange("start_time", "18:00", "25:99").ok,
    false,
  );
  assert.equal(
    notify.validateEventFieldChange("event_date", "2027-01-10", "2027-02-30")
      .ok,
    false,
  );
  assert.equal(
    notify.validateEventFieldChange("location", "Phòng 302", "   ").ok,
    false,
  );
  assert.equal(
    notify.validateEventFieldChange("unknown_field", "a", "b").ok,
    false,
  );
});

test("buildTaskDeepLink and buildEventChangeEmail escape HTML and link to task", () => {
  const url = notify.buildTaskDeepLink(
    "https://itsc-eventflow.vercel.app/",
    "evt-1",
    "task-2",
  );
  assert.equal(
    url,
    "https://itsc-eventflow.vercel.app/events/evt-1?task=task-2",
  );

  const email = notify.buildEventChangeEmail({
    eventTitle: "Workshop <GitHub>",
    taskTitle: "Kịch bản MC & Q&A",
    recipientName: 'Minh "Huy"',
    field: "start_time",
    oldValue: "18:00",
    newValue: "19:00",
    taskUrl: url,
  });

  assert.match(email.subject, /18:00 → 19:00/);
  assert.ok(email.text.includes(url));
  assert.ok(email.html.includes("Workshop &lt;GitHub&gt;"));
  assert.ok(!email.html.includes("Workshop <GitHub>"));
  assert.ok(email.html.includes("Kịch bản MC &amp; Q&amp;A"));
});

test("sendResendEmail handles missing key, success, HTTP 500, and network error without throwing", async () => {
  const skipped = await notify.sendResendEmail({
    to: "mc@example.com",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "",
  });
  assert.equal(skipped.status, "skipped");

  const sent = await notify.sendResendEmail({
    to: "mc@example.com",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "re_test_key",
    from: "Test <onboarding@resend.dev>",
    fetchImpl: async () =>
      new Response(JSON.stringify({ id: "email-123" }), { status: 200 }),
  });
  assert.deepEqual(sent, { ok: true, status: "sent", id: "email-123" });

  const failedHttp = await notify.sendResendEmail({
    to: "mc@example.com",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "re_test_key",
    fetchImpl: async () =>
      new Response(JSON.stringify({ message: "rate_limited" }), { status: 500 }),
  });
  assert.equal(failedHttp.ok, false);
  assert.equal(failedHttp.status, "failed");
  assert.equal(failedHttp.reason, "rate_limited");

  const failedNet = await notify.sendResendEmail({
    to: "mc@example.com",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "re_test_key",
    fetchImpl: async () => {
      throw new Error("socket hang up");
    },
  });
  assert.equal(failedNet.ok, false);
  assert.equal(failedNet.status, "failed");
  assert.equal(failedNet.reason, "socket hang up");
});

test("summarizeEmailStatus reports skipped, sent, partial, and failed accurately", () => {
  assert.equal(notify.summarizeEmailStatus([]), "skipped");
  assert.equal(notify.summarizeEmailStatus([{ status: "skipped" }]), "skipped");
  assert.equal(
    notify.summarizeEmailStatus([{ status: "sent" }, { status: "sent" }]),
    "sent",
  );
  assert.equal(
    notify.summarizeEmailStatus([{ status: "sent" }, { status: "failed" }]),
    "partial",
  );
  assert.equal(
    notify.summarizeEmailStatus([{ status: "failed" }, { status: "failed" }]),
    "failed",
  );
});

test("sendResendEmail skips .local demo emails without calling fetch", async () => {
  let called = false;
  const result = await notify.sendResendEmail({
    to: "mc.demo@itsc.local",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "re_test_key",
    fetchImpl: async () => {
      called = true;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(called, false);
  assert.deepEqual(result, {
    ok: false,
    status: "skipped",
    reason: "local_demo_email",
  });
});

test("sendResendEmail retries once on HTTP 429 and succeeds", async () => {
  let attempts = 0;
  const result = await notify.sendResendEmail({
    to: "mc@example.com",
    subject: "S",
    text: "T",
    html: "<p>H</p>",
    apiKey: "re_test_key",
    retryDelayMs: 0,
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ message: "Too many requests" }), {
          status: 429,
        });
      }
      return new Response(JSON.stringify({ id: "email-retry-ok" }), {
        status: 200,
      });
    },
  });
  assert.equal(attempts, 2);
  assert.deepEqual(result, {
    ok: true,
    status: "sent",
    id: "email-retry-ok",
  });
});
