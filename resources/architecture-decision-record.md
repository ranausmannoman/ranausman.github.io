# ADR [number] — [Start with a verb and name the decision]

| Field | Entry |
| --- | --- |
| Status | Proposed |
| Date | YYYY-MM-DD |
| Owner | Who can change this decision? |
| Reviewers | Who builds, operates and relies on it? |
| Scope | Systems, customers and operations covered |
| Related records | Links to earlier decisions and any replacements |

## Context and assumptions

What happened that makes a decision necessary now? Describe one real sequence of events. What must remain true even when part of the system fails?

Which facts have you checked? List the assumptions that would change your choice if they turned out to be false.

## Options and criteria

Write the constraint every option must satisfy. Then name the trade-off that separates the remaining options.

| Option | Does it satisfy the constraint? How? | Who bears the cost? |
| --- | --- | --- |
| Keep the current design | | |
| [Alternative A] | | |
| [Alternative B] | | |

## Decision and consequences

We will [action] because [decisive evidence]. We accept [specific cost or limitation]. When [dependency] is unavailable, [what the customer sees and what staff can do].

## Failure tests

Record the observable result that would disprove the decision. Link to test output, traces or a small reproduction.

| Starting state | Action or failure to introduce | Expected persistent state | Evidence |
| --- | --- | --- | --- |
| | | | |

## Rollout and review

- **First release** — Who switches over, in what order, and how will you verify it?
- **Stop condition** — What signal stops the rollout? Who can act on it?
- **Recovery** — How will you handle work already accepted before switching back?
- **Review trigger** — Specify a threshold, measurement window or change in requirements and name the person who will review it.

Once accepted, keep the reasoning intact. If the decision changes, link the replacement record in both directions and mark the affected scope as superseded.

---

[Worked example — reserving the last item at checkout](https://ranausman.dev/blog/architecture-decision-record.html)
