# Recording guide

Keep credentials, unrelated browser tabs, and notifications out of the recording. Use your isolated Development environment. A video link has not yet been recorded or added.

## Before recording

1. Start `GUARDIAN_MODE=live` with `npm start` and open http://127.0.0.1:3000.
2. Use a reviewed, approved rollback if necessary so the flag starts Off. Clear any injected timeout.
3. Open the Flagsmith Development flag in a second tab.
4. Have a coding agent load `skills/flag-guardian/SKILL.md`. Provide the checkout implementation or a real proposed diff. Do not claim a diff exists if there is none.

## Suggested narrative (about two minutes)

**Problem:** “Coding agents can write features quickly. Teams still need a reviewed release target, explicit approval, and a verified way back.”

**Agent review:** Show the agent reading the skill and checkout code, checking the selected context and SDK state, then proposing the exact command, impact, and rollback. Show the approval pause. If the agent executes, record the actual approved action and verification; if you execute manually, say so.

**Console workflow:** Show LIVE FLAGSMITH and Off. Plan release, inspect the context and full command, approve, and wait for verification. Show the real flag enabled in Flagsmith. Place a successful v2 demo order.

**Recovery:** Inject the synthetic timeout and demonstrate the failed v2 order. Plan rollback, review, approve, and wait. With the fault still active, place another order: the original checkout succeeds. Show the flag disabled in Flagsmith. No app restart is needed.

**Evidence:** Show the event trail and export. “Verification waits for SDK propagation without repeating the write. Plans expire, stale approvals are rejected, and rollback needs its own approval.”

**Close:** “The reusable Agent Skill guides review, approval, execution, and verification through the Flagsmith CLI. The local console makes the workflow reproducible.” Show repository and actual token telemetry if available. Otherwise label token usage not measured.

## Final submission steps

1. Run `npm test` and `npm run check`.
2. Push only source, tests, skill, and documentation; exclude credentials, `flagsmith.json`, and `.guardian/`.
3. Upload the recording with a link judges can view and add it to the README.
4. Enter the public repository URL and video URL in the submission form.
5. Select Tracks 02 and 04 if both are available and accurately describe the agent's demonstrated behavior.
6. Review the form, submit, and save the confirmation.
