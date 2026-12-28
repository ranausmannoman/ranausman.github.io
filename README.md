# Rana Usman · Technical Solution Architect

This repository serves [ranausman.dev](https://ranausman.dev/). The [software architecture guides](https://ranausman.dev/blog/topics/software-architecture/) pair design decisions with the tests a team can run before release.

## Try a decision review

A shop has one coffee grinder left. The sales desk and the website both show it in stock. Two customers try to buy it at once. How would you prevent a second sale?

1. Copy the [Markdown decision record](resources/architecture-decision-record.md) into your project. Give it a short, numbered filename such as `014-reserve-stock.md`.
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
