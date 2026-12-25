// The gate as it decides when a critical PR needs a QA PASS (before D-332). The
// tests of which QA PASS counts import the gate from here, so those rules stay
// covered; review-gate-critical-review-only.test.mjs covers the current default.
import * as core from "./review-gate-core.mjs";

export * from "./review-gate-core.mjs";
export const evaluateGate = (input) => core.evaluateGate({ criticalQaRequired: true, ...input });
export const evaluatePullRequest = (input) => core.evaluatePullRequest({ criticalQaRequired: true, ...input });
