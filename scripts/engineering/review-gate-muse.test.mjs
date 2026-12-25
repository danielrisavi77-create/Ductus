import test from "node:test";
import assert from "node:assert/strict";

import { evaluateGate } from "./review-gate-core.mjs";
import { evaluateGate as evaluateGateWithQa } from "./review-gate-with-qa.fixture.mjs";

// D-333: a Muse review (Hana), posted through the owner's account, counts as
// the Muse provider, but only with the `Review-Channel: muse` line.
const head = "c".repeat(40);
const ownerLogin = "danielrisavi77-create";
let counter = 0;
const createdAt = () => new Date(1_700_000_000_000 + counter++ * 1000).toISOString();

const prBody = (risk, agent) => `Agent: ${agent}\nRisk: ${risk}\nTask: D-333\n`;
const owner = (body, app) => ({
  body,
  user: { login: ownerLogin },
  author_association: "OWNER",
  ...(app ? { performed_via_github_app: { slug: app } } : {}),
  created_at: createdAt(),
});
const museReview = (verdict = "PASS", channel = "Review-Channel: muse\n") =>
  owner(`Agent-Review: muse:hana:reviewer\nReview-Head: ${head}\nReview-Verdict: ${verdict}\n${channel}`);
const evaluate = (input) => evaluateGate({ ownerLogin, comments: [], headSha: head, ...input });

test("a Muse review with the channel line passes a critical PR (D-332, no QA)", () => {
  const result = evaluate({ body: prBody("critical", "claude:a:platforma"), comments: [museReview()] });
  assert.equal(result.state, "success");
  assert.match(result.description, /Muse review \(D-333, owner account\)/);
});

test("without the channel line an owner comment without an App is not a verdict", () => {
  const result = evaluate({ body: prBody("critical", "claude:a:platforma"), comments: [museReview("PASS", "")] });
  assert.equal(result.state, "pending");
});

test("a Muse FAIL holds the gate blocked", () => {
  const result = evaluate({ body: prBody("critical", "claude:a:platforma"), comments: [museReview("FAIL")] });
  assert.notEqual(result.state, "success");
});

test("the Muse author cannot review itself", () => {
  const result = evaluate({ body: prBody("critical", "muse:hana:platforma"), comments: [museReview()] });
  assert.equal(result.state, "pending");
});

test("a comment naming two channels counts as neither", () => {
  const both = museReview("PASS", "Review-Channel: muse\nReview-Channel: codex-cli\n");
  const result = evaluate({ body: prBody("critical", "claude:a:platforma"), comments: [both] });
  assert.equal(result.state, "pending");
});

test("with QA required, Muse review and Claude QA are different providers", () => {
  const claudeQa = owner(
    `QA-Agent: claude:qa1:qa\nQA-Head: ${head}\nQA-Verdict: PASS\nQA-Scope: x\n`,
    "claude",
  );
  const result = evaluateGateWithQa({
    ownerLogin,
    headSha: head,
    body: prBody("critical", "claude:a:platforma"),
    comments: [museReview(), claudeQa],
  });
  assert.equal(result.state, "success");
});
