// D-332: a critical PR passes the gate on an independent review alone.
import test from "node:test";
import assert from "node:assert/strict";
import { CRITICAL_QA_REQUIRED, evaluatePullRequest } from "./review-gate-core.mjs";

const HEAD = "a".repeat(40);
const OLD = "b".repeat(40);
const owner = "o";
const by = (body, slug = "claude") => ({
  body, user: { login: owner }, author_association: "OWNER", performed_via_github_app: { slug },
  created_at: "2026-12-25T12:00:00Z", updated_at: "2026-12-25T12:00:00Z",
});
const review = (verdict = "PASS", head = HEAD, who = "claude:b") =>
  by(`Agent-Review: ${who}:reviewer\nReview-Head: ${head}\nReview-Verdict: ${verdict}\n`);
const qa = (verdict) =>
  by(`QA-Agent: codex:c:qa\nQA-Head: ${HEAD}\nQA-Verdict: ${verdict}\nQA-Scope: replay\n`, "chatgpt-codex-connector");
const gate = (comments, path = "src/domain/evidence.ts") => evaluatePullRequest({
  pr: {
    number: 7, body: "Agent: claude:a:backend\nRisk: critical\nTask: B-1\n", changed_files: 1, user: { login: owner },
    head: { sha: HEAD, repo: { full_name: "o/r" } }, base: { ref: "main", repo: { full_name: "o/r" } },
  },
  files: [{ filename: path, status: "modified" }], comments, ownerLogin: owner,
});

test("the default does not require QA, and a review PASS alone passes a critical PR", () => {
  assert.equal(CRITICAL_QA_REQUIRED, false);
  const { result } = gate([review()]);
  assert.equal(result.state, "success");
  assert.match(result.description, /QA not required, D-332/);
  assert.equal(result.qaPass, undefined);
});

test("the review itself is still required, on this head and not from the author", () => {
  for (const comments of [[], [review("PASS", OLD)], [review("PASS", HEAD, "claude:a")], [qa("PASS")]]) {
    assert.equal(gate(comments).result.state, "pending");
  }
});

test("a FAIL or BLOCK of a review or of a voluntary QA still blocks", () => {
  for (const verdict of ["FAIL", "BLOCK"]) {
    assert.equal(gate([review(verdict)]).result.state, "pending", verdict);
    assert.equal(gate([review(), qa(verdict)]).result.state, "pending", verdict);
  }
});

test("without a separate QA PASS a critical PR still needs the owner's merge command", () => {
  for (const path of ["src/domain/evidence.ts", "scripts/engineering/review-gate-core.mjs"]) {
    assert.equal(gate([review()], path).mergeAuthorization.state, "pending", path);
    const command = { ...by(`Owner-Command: merge\nCommand-Head: ${HEAD}\n`), performed_via_github_app: null };
    assert.equal(gate([review(), command], path).mergeAuthorization.state, "success", path);
  }
});
