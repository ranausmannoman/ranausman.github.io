# Rana Usman · Technical Solution Architect

This repository serves [ranausman.dev](https://ranausman.dev/). The [software architecture guides](https://ranausman.dev/blog/topics/software-architecture/) pair design decisions with the tests a team can run before release.

## Architecture services and field guides

[Compare seven ways to work with Rana](https://ranausman.dev/services/) on a design decision, migration, AI integration or device rollout. Each service includes a worked example and links to relevant project work.

For a single workflow, see the [migration readiness review](https://ranausman.dev/services/migration-readiness-review/) and [sample cutover decision](resources/migration-review-example.md). The sample uses fictional proposals. The [cloud calculator](https://ranausman.dev/toolkit/cloud-cost/#guide-two) shows the cost of a second overlapping invoice.

The [architecture worksheets](https://ranausman.dev/resources/) are editable Markdown files. Use a private copy with synthetic examples and keep customer data, credentials and internal system details out of shared notes.

| Decision | Worked example | Blank worksheet |
| --- | --- | --- |
| Could an incoming team run the product? | [Test a scheduled export before acquisition](https://ranausman.dev/blog/software-technical-due-diligence.html) | [Technical due diligence](resources/software-due-diligence.md) |
| Who owns cross-team changes? | [Choose between a review and an ongoing role](https://ranausman.dev/blog/when-to-hire-a-solution-architect.html) | [Engineering handover](resources/engineering-handover.md) |
| Can we return to the previous system? | [Recover a booking after a failed rehearsal](https://ranausman.dev/blog/migration-recovery-plan.html) | [Migration readiness](resources/migration-readiness.md) |
| Does a model save time after corrections? | [Compare two AI pilots](https://ranausman.dev/blog/ai-integration-evaluation.html) | [AI pilot review](resources/ai-pilot-review.md) |
| Should a rollout expand? | [Check failures by release group](https://ranausman.dev/blog/production-release-checklist.html) | [Engineering handover](resources/engineering-handover.md) |

## Architecture Toolkit

The [15 free tools](https://ranausman.dev/toolkit/) run in the browser. To review a system before taking over delivery, start with a [diagram](https://ranausman.dev/toolkit/diagrams/), capture the [decision](https://ranausman.dev/toolkit/adr/) and export the [migration checks](https://ranausman.dev/toolkit/database-migration/) for the release team. Keep confidential data out of sample inputs.

- [Scope a software architecture review](https://ranausman.dev/blog/software-architecture-review.html) using a handover where label counts disagree.
- [Evaluate a health AI pilot](https://ranausman.dev/blog/health-ai-model-evaluation.html) by comparing two builds on the same synthetic observations.

The [Architecture Lab](https://ranausman.dev/toolkit/architecture-lab/) adds five short, downloadable scenarios. Start with a [failed database cutover](https://ranausman.dev/toolkit/migration-simulator/), compare [AI workflow costs](https://ranausman.dev/toolkit/ai-cost/), or test the [boundary of an agent’s permissions](https://ranausman.dev/toolkit/agent-security/). All examples use synthetic data or editable estimates. The [OpenVitals diagram](https://ranausman.dev/openvitals/#pipeline) illustrates the signal path without camera access.

## Try a decision review

A shop has one coffee grinder left. The sales desk and the website both show it in stock. Two customers try to buy it at once. How would you prevent a second sale?

1. Copy the [Markdown decision record](resources/architecture-decision-record.md) into your project. Or start with the [editable checkout example](https://ranausman.dev/toolkit/adr/#example). Give your record a short, numbered filename such as `014-reserve-stock.md`.
2. Write down what each checkout can promise if the stock service stops responding. Compare a fresh stock check, separate allocations and a shared reservation.
3. Test your choice in the [interactive checkout example](https://ranausman.dev/blog/architecture-decision-record.html). Read the sample record after you make your prediction.

For a second review, add a market stall that needs to sell offline. Which assumption breaks? Write a follow-up decision and link it to the first one.

## More design problems

| Question | Reading |
| --- | --- |
| What if the warehouse misses a cancellation? | [Reconcile an order after a missed webhook](https://ranausman.dev/blog/missed-webhook-recovery.html) |
| How can staff use two dashboards during a migration? | [Keep booking rules consistent across releases](https://ranausman.dev/notes/dashboard-migration.html) |
| How can a clinic test an update on a subset of kiosks? | [Plan a release around a client constraint](https://ranausman.dev/blog/technical-solution-architect.html) |

## Run locally

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open the [local homepage](http://127.0.0.1:8000/). The site uses root-relative links. Local previews leave Google Analytics disabled.
