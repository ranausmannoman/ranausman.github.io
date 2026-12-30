# Technical due diligence checklist

[Architecture worksheets](https://ranausman.dev/resources/#diligence) · [Worked example](https://ranausman.dev/blog/software-technical-due-diligence.html)

Choose one customer promise and ask an incoming engineer to operate it from the assets that would actually transfer.

Use a private working copy. Keep credentials, identifying information and customer data out of the notes.

Project or exercise —

Decision owner —

Review date and time zone —

Evidence location and revision —

## 1. Agree on the test

- [ ] Record written permission, environment, people present and operations that are out of scope.
- [ ] Choose an essential customer workflow, a promised delivery time with time zone and an observable pass condition.
- [ ] Prepare synthetic inputs for two customers. Route all output to an isolated test destination.

## 2. Record what the buyer would receive

For each item mark **reproduced**, **demonstrated by seller**, **failed**, or **unknown**. Use local evidence references, never secret values.

| Item | Current owner | Transfer or replacement | Evidence and status | Next owner |
| --- | --- | --- | --- | --- |
| Source and release revision | | | | |
| Build dependencies and configuration | | | | |
| Runtime, domain and storage accounts | | | | |
| Scheduled tasks and background workers | | | | |
| Third-party terms to verify with advisers | | | | |
| Monitoring, support and restore procedure | | | | |

## 3. Run it without coaching

- [ ] Rebuild the agreed version in the buyer’s authorized sandbox.
- [ ] Run the scheduled operation across a date boundary. Compare the expected customer, contents and delivery time with the result.
- [ ] Interrupt one test delivery. Have the incoming team find the alert and recover only the missing output.
- [ ] Run the recovery again. Check that a previously delivered file was not duplicated.

## 4. Write one finding per unresolved item

Observed behavior → consequence → evidence → proposed remedy → person responsible → retest date.

**Technical decision** — proceed / proceed with named conditions / pause / evidence missing.

Record which findings must close before acceptance and which can wait. Keep legal, financial, privacy and security reviews separate.
