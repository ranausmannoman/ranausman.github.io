# Migration readiness assessment

[Architecture worksheets](https://ranausman.dev/resources/#cutover) · [Worked example](https://ranausman.dev/blog/migration-recovery-plan.html)

Find the last safe time to stop a cutover. Account for writes, customer messages and the work needed to reopen the previous system.

Use a private working copy. Keep credentials, identifying information and customer data out of the notes.

Project or exercise —

Decision owner —

Review date and time zone —

Evidence location and revision —

## Work out the recovery deadline

- Opening commitment, date and time zone —
- Time to restore routing —
- Time to reconcile accepted writes and queued work —
- Time for the receiving team to check a complete transaction —
- Additional reserve and why —
- Latest decision time = opening commitment minus elapsed recovery time minus reserve.

Use the measured sequence. Count parallel work once only if the rehearsal showed it could overlap. Repeat the calculation when the backlog changes.

## Check each boundary

| Check | Evidence required | Owner | Status and evidence reference |
| --- | --- | --- | --- |
| Last common point | Shared snapshot or verified checkpoint | | |
| Writers | Web, API, support, imports and retry queues accounted for | | |
| New writes | IDs, amendments and cancellations reconciled | | |
| Effects | Messages, inventory and payments repeat safely | | |
| Previous version | Can read data accepted after the switch | | |
| Recovery rehearsal | Timed, verified and witnessed | | |
| Operator check | A user can finish a real workflow with test data | | |

## Reconcile one transaction

Use a synthetic reference. Record the old state, the new state, any effect already delivered and the single outcome that should survive recovery. Run the same recovery twice in the sandbox. Record the second result.

## Make the call

- [ ] Identify who can pause writes and who approves reopening.
- [ ] Identify the backup procedure if the latest decision time passes.
- [ ] Record outstanding differences. Mark each as unresolved, accepted with reason or retested.

**Decision** — proceed / hold / run the approved recovery plan.
Record decision owner, time, evidence, customer communication owner and next checkpoint. An unchecked critical dependency needs a decision of its own.
