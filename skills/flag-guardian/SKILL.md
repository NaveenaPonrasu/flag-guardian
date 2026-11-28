---
name: flag-guardian
description: Review a checkout change, propose a Flagsmith release or rollback, request human approval, execute through the CLI, and verify the result.
---

# Flag Guardian

1. Inspect `git diff --stat`, then the checkout diff only. Explain the risk and why `guardian_checkout_v2` guards the changed behavior. Stop if the mapping is unclear.
2. Inspect `flagsmith config --json` to confirm project and isolated demo environment. Never print credentials. Missing authentication: let the user run `flagsmith init` interactively.
3. Run `flagsmith evaluate guardian_checkout_v2 --json`. If missing, propose `flagsmith feature create guardian_checkout_v2 --description "Guardian demo"` and request approval of this project-wide creation. Never create enabled by default.
4. Propose `flagsmith flag enable guardian_checkout_v2` or `flagsmith flag disable guardian_checkout_v2`, including explicit `--project` and `--environment`. Report current/desired state, ALL-user exposure within that environment, risk, and rollback command. Stop for human approval of this exact command and target.
5. Re-evaluate before writing. If state or target changed, discard approval and re-propose. Apply once with `--json --no-input --yes`. Never automatically retry an ambiguous failure, delete flags, or broaden scope.
6. Re-evaluate and verify resolved enabled state. In the local console, place a demo order. For recovery: inject the synthetic v2 timeout, demonstrate failure, approve disable, and verify the original checkout succeeds without a restart.
7. Report command outcome, state verification, application check, and recovery action. Export console evidence. `.guardian/audit.jsonl` is a local editable log, not immutable evidence.

Keep output compact: target, before/after, command, risk, verification. Filter with `--jq` only after checking the actual JSON shape. Never dump all flags or tokens. Record actual agent token telemetry with model and measurement scope; if unavailable report “not measured.”

The coding agent supplies reasoning; the dashboard has no embedded LLM. `npm start` uses labelled local rehearsal. Live mode needs the CLI and authenticated context plus `GUARDIAN_MODE=live`, `FLAGSMITH_PROJECT`, and `FLAGSMITH_ENVIRONMENT`. Do not claim live verification until an actual live run passes. Global enable is not a percentage rollout. Fault injection is not automatic incident detection.
