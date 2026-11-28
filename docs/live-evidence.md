# Live Development evidence

Source: the author's `clean-guardian-evidence .json`, exported November 28, 2026 at 06:13:26 UTC. Mode: `LIVE FLAGSMITH`. Project and environment identifiers are omitted here; no credentials are needed to reproduce the demo in your own account.

| Event | UTC time | Result |
| --- | --- | --- |
| Baseline checkout | 06:10:01.320 | Original succeeded |
| Off → On approval | 06:10:21.117 | Human approved release |
| On verified | 06:10:27.250 | 3 SDK reads |
| v2 checkout | 06:11:30.913 | Succeeded |
| Fault injected | 06:11:39.442 | Synthetic v2 timeout active |
| v2 checkout | 06:11:45.452 | Failed as injected |
| On → Off approval | 06:12:02.613 | Human approved rollback |
| Off verified | 06:12:08.183 | 2 SDK reads |
| Recovery checkout | 06:12:16.294 | Original succeeded |

Approval-to-verification elapsed time: release **6.133 seconds**, rollback **5.570 seconds**. These include CLI execution, network latency, and polling. They are single-run observations, not performance benchmarks or Flagsmith latency guarantees. The JSON log is editable and is not independent attestation.

Live Flagsmith supplied the flag state and accepted enable/disable operations. The checkout order and timeout are simulated. No autonomous incident detector, payment transaction, percentage rollout, or A/B experiment is claimed.

The coding agent subsequently inspected the skill and checkout implementation, read this evidence, confirmed the Development context and disabled SDK state, and proposed exact release/rollback commands before any agent-side mutation. The author then executed those CLI commands manually. Do not describe that walkthrough as autonomous agent execution. Actual agent token usage was not measured.
