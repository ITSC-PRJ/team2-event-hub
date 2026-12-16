import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("repository template has required documentation and config files", () => {
  const root = process.cwd();
  const requiredFiles = [
    "README.md",
    "CONTRIBUTING.md",
    "AGENTS.md",
    "docs/design.md",
    "docs/team-progress.md",
    "components.json",
    ".env.example",
  ];

  for (const relPath of requiredFiles) {
    assert.equal(
      fs.existsSync(path.join(root, relPath)),
      true,
      `Missing required file: ${relPath}`
    );
  }
});
