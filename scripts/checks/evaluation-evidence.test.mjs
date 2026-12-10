// The evaluation guide is evidence a reviewer can trust, so every repository path it names must
// exist and every criterion must keep its section. A moved file fails here instead of leaving a
// dead link in the review packet.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const guide = readFileSync(path.join(root, "docs/EVALUATION.md"), "utf8");
const readme = readFileSync(path.join(root, "README.md"), "utf8");

const criteria = [
  "Code Quality",
  "Security",
  "Efficiency",
  "Testing",
  "Accessibility",
  "Problem Statement Alignment",
];

/** Backticked repository paths only: commands, prose and URLs are not paths. */
function repoPaths(markdown) {
  return [...markdown.matchAll(/`([^`\s]+)`/g)]
    .map((match) => match[1])
    .filter(
      (token) =>
        token.includes("/") &&
        !token.startsWith("http") &&
        !token.startsWith("--") &&
        !token.includes("<") &&
        !token.includes(">"),
    );
}

test("the evaluation guide covers every criterion exactly once", () => {
  for (const criterion of criteria) {
    const heading = `## ${criterion}`;
    const count = guide.split(heading).length - 1;
    assert.equal(count, 1, `docs/EVALUATION.md needs one ${heading} section`);
  }
});

test("every repository path the review documents name exists", () => {
  for (const doc of [
    "docs/EVALUATION.md",
    "docs/TESTING.md",
    "docs/ACCESSIBILITY.md",
    "docs/PROBLEM_STATEMENT.md",
    "docs/PERFORMANCE.md",
    "SECURITY.md",
  ]) {
    const text = readFileSync(path.join(root, doc), "utf8");
    const missing = [...new Set(repoPaths(text))].filter(
      (token) => !token.includes("*") && !existsSync(path.join(root, token)),
    );
    assert.deepEqual(missing, [], `${doc} names missing paths: ${missing.join(", ")}`);
  }
});

test("the README points a reviewer at the evaluation guide and its companions", () => {
  for (const doc of [
    "docs/EVALUATION.md",
    "docs/TESTING.md",
    "docs/ACCESSIBILITY.md",
    "docs/PROBLEM_STATEMENT.md",
    "docs/PERFORMANCE.md",
    "SECURITY.md",
  ]) {
    assert.ok(existsSync(path.join(root, doc)), `${doc} is missing`);
    assert.ok(readme.includes(doc), `README.md should link ${doc}`);
  }
});
