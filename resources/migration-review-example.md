# Migration readiness review

**Fictional example · Proposal ownership · Decision for the release lead**

## Recommendation

Hold the switch. Keep the original system as the only writer until the team verifies ownership and rehearses recovery. The release lead makes the final decision.

## Evidence from the sample import

| Proposal | Expected project | Imported project | Result |
| --- | --- | --- | --- |
| P-17 | Apron | Tote | Wrong project |
| P-24 | Tote | Apron | Wrong project |

Both rows arrived. Each project still has one proposal. Neither link is correct. A customer could see another team’s work.

## Evidence needed before reconsidering

- [ ] Migration engineer — correct the ID mapping, repeat the rehearsal from a fresh test copy and compare each proposal with its expected project. Attach the comparison.
- [ ] Application owner — use one synthetic account per project. Verify each account can open its own proposal and cannot open the other one. Record both positive and negative checks.
- [ ] Operations lead — accept a test order in the new environment. Rehearse a switch back. Show that the order survives exactly once and the customer receives only one confirmation.
- [ ] Release lead — agree the stop time, confirm who controls writes at each step and review the evidence. Record any remaining risks and the decision.

## Decision record

- Release owner and date
- Evidence reviewed
- Proceed or hold, with reason
- Next check, responsible person and deadline

Use synthetic references only. Keep private records, credentials and customer information out of shared notes.

[Migration readiness review · Rana Usman](https://ranausman.dev/services/migration-readiness-review/) · [Database migration validation checklist](https://ranausman.dev/toolkit/database-migration/)
