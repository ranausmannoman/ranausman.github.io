# Engineering handover worksheet

[Architecture worksheets](https://ranausman.dev/resources/#handover) · [Worked example](https://ranausman.dev/blog/production-release-checklist.html)

Ask a second engineer to run a release or recovery using the written instructions. Record where the outgoing engineer had to step in.

Use a private working copy. Keep credentials, identifying information and customer data out of the notes.

Project or exercise —

Decision owner —

Review date and time zone —

Evidence location and revision —

## The handover

- Outgoing owner, incoming owner and reviewer —
- Product, environment, build and client versions —
- Customer action that must still work —
- Last known good revision and where to find the release record —
- Authorized test account owner and access request route —
- Person who can stop a rollout and next escalation route —

## A rehearsal with no prompting

Use synthetic data in a test environment. The outgoing engineer observes. Mark every prompt they supply, even if it seems obvious.

| Step | Expected evidence | What actually happened | Prompt needed? |
| --- | --- | --- | --- |
| Locate the deployed revision | Build and configuration match | | |
| Run a normal transaction | One receipt for one action | | |
| Interrupt the transaction in the test system | Recognizable pending or failed state | | |
| Find the affected record from the user’s perspective | Correct record and owner | | |
| Restore service or use the approved fallback | Customer can finish once | | |
| Confirm the outcome independently | No missing or duplicate work | | |

## Shift change

- [ ] Record open jobs, affected versions and the last point where going back was tested.
- [ ] Show the next person where alerts arrive and how to acknowledge them.
- [ ] Assign every missing instruction to an owner and agree on a repeat date.
- [ ] Change one input and have the incoming engineer repeat the drill from the corrected notes.

**Acceptance** — independent / assisted / blocked / not run.

List any remaining dependency on the outgoing team and name the person accepting it. Never copy access credentials into this worksheet.
