# Flag Guardian

Review a release. Approve the exact target. Verify the change. Recover a broken checkout without restarting the application.

Flag Guardian combines a reusable coding-agent skill with a local release console powered by the **Flagsmith CLI**. Built for Toggle Wars, Tracks 02 (AI Agents and Feature Flags) and 04 (Flagsmith Agent Skills).

**[Watch the demo video](https://youtu.be/KhbVFbWbaQo)**

![Flag Guardian release workspace in local rehearsal mode](docs/workspace-preview.png)

The workspace shows the selected target, flag state, review/approve/execute/verify timeline, operation progress, a checkout failure rehearsal, and measured verification time. Actions that would leave the state unchanged are disabled and rejected by the backend. Dismissing or replacing a proposal invalidates its approval.

## Why it exists

Agents can generate code quickly; releasing that code still requires a clear target, explicit human approval, and a tested recovery path. Flag Guardian guides the agent through that whole job and makes each step visible in a small checkout demo.

## Quick start

Requires **Node.js 22+**. The application has no npm dependencies.

```powershell
git clone https://github.com/NaveenaPonrasu/flag-guardian.git
cd flag-guardian
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Default mode is clearly labelled **LOCAL REHEARSAL** and needs no account.

1. Plan release, review the proposal, tick approval, and choose **Approve & verify**.
2. Place a demo order: checkout v2 succeeds.
3. Inject the v2 timeout and place another order: it fails.
4. Plan rollback, review, and approve.
5. Place another order: the original checkout succeeds while the injected v2 fault remains active.
6. Export JSON to save every event from the current server session.

No payment is processed. Checkout behavior and the timeout are synthetic; live mode uses a real Flagsmith flag to select the path.

## Live Flagsmith setup

Install the [official Flagsmith CLI](https://github.com/Flagsmith/flagsmith-cli), authenticate, and select a dedicated demo project and its Development environment:

```powershell
npm install -g @flagsmith/cli
flagsmith init
```

If it does not already exist, create the disabled feature below. Creation affects the project, including its environments; review the selected project first.

```powershell
flagsmith feature create guardian_checkout_v2 --description "Guardian checkout demo"
flagsmith evaluate guardian_checkout_v2 --json
```

Stop the rehearsal server with Ctrl+C, then start live mode:

```powershell
$env:GUARDIAN_MODE='live'
npm start
```

The server reads `project` and `environment` from the ignored `flagsmith.json` written by `flagsmith init`. Optional overrides:

| Variable | Purpose |
| --- | --- |
| `FLAGSMITH_PROJECT` | Target project ID or name |
| `FLAGSMITH_ENVIRONMENT` | Target environment SDK key |
| `FLAGSMITH_CONFIG_PATH` | Alternate CLI context file |
| `FLAGSMITH_BIN` | Absolute CLI executable path, if required |
| `FLAGSMITH_API_KEY` | Optional CLI authentication instead of OS keychain |
| `PORT` | Local port, default `3000` |

The standard Windows npm installation is detected automatically. Credentials stay in the CLI keychain or environment; config and local logs are ignored by Git. Use a Flagsmith server compatible with the current CLI's mutation commands. Open the console using `127.0.0.1`, matching its request-origin check.

## Use the Agent Skill

The reusable skill is [skills/flag-guardian/SKILL.md](skills/flag-guardian/SKILL.md). Install that folder into the skill directory supported by your coding agent, or explicitly ask the agent to read and follow the file.

Example prompt:

> Use the flag-guardian skill to inspect the checkout implementation and proposed change. Read the current Development flag, propose the exact release command with its target, risk, and rollback, then stop for my approval. After approval, recheck state, apply once, and verify SDK-visible state and checkout behavior.

The agent performs code review and reasoning. The console provides deterministic execution and evidence; it has no embedded LLM. With a proposed change, the skill examines its diff. Without a change, it reviews the existing implementation and must not claim a before/after code review occurred.

The workflow uses `flagsmith config`, `evaluate`, `flag enable`, and `flag disable`. It confirms context, requests human approval, rechecks state, applies once, and verifies the resolved flag. Use actual agent telemetry to record model, token count, and measurement scope. Token usage for the current interactive walkthrough was **not measured**.

## Approval and verification

- Each proposal binds the action, project, environment, current/desired state, and displayed command to an approval ID and digest.
- Plans expire after five minutes, are single-use, and are rejected if flag state changed since review. The review screen includes a countdown and recovery command. Dismissal invalidates the plan on the server; a newer proposal replaces the previous one.
- A release enables v2 for **all users in the selected environment**, not a percentage cohort.
- Writes run once. SDK reads poll up to six times to allow propagation; unresolved or unexpected responses remain failures.
- Rollback requires a separate approval and restores the original checkout path by disabling the same flag.
- The server binds to loopback and checks the request origin and a per-process token on writes. It is a local demo tool, not a production multi-user control plane.

There remains a race between reading state and applying a remote write; this is not an atomic compare-and-swap. Pending plans and rehearsal state reset on restart. The console retains in-memory recent events; `.guardian/audit.jsonl` appends local events across runs. Audit files are editable, not tamper-proof. CLI actions performed outside the console are not automatically imported into its audit trail.

## Verified live demonstration

The author completed a live Development run on November 28, 2026: original checkout succeeded → approved Off-to-On release → v2 succeeded → injected timeout failed → approved On-to-Off rollback → original checkout recovered. SDK propagation required additional reads; no repeated writes were needed by the verification loop.

See [docs/live-evidence.md](docs/live-evidence.md) for measured timings and boundaries. Raw account-specific exports stay local.

## Checks

```powershell
npm test
npm run check
```

Seven tests cover approval matching, expired/stale plans, cancellation, replacement, no-op rejection, recovery, explicit live context, exact command display, failed verification, and delayed propagation without duplicate writes. A headless Edge rehearsal also passed release, consent gating, dismissal, fault injection, rollback, recovery, evidence export, and desktop/mobile overflow checks without browser script errors. Live SDK evaluation, enable, and disable were exercised against the author's Development environment before the UI redesign; the new layout was verified in rehearsal. These checks do not guarantee compatibility with every self-hosted Flagsmith version.

## Demo and submission

Watch the [demo video](https://youtu.be/KhbVFbWbaQo). See [docs/demo-script.md](docs/demo-script.md) for the recording sequence. This app runs locally; no hosted deployment is claimed.

Project structure:

```text
lib/guardian.mjs             Approval, CLI execution, verification, checkout
server.mjs                  Local HTTP server and audit persistence
public/                     Release console and demo checkout UI
skills/flag-guardian/        Reusable agent instructions
test/                       Node tests
docs/                       Live evidence summary and video guide
```
