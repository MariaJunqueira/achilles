---
name: check-ticket
description: Check one ticket against its acceptance criteria in the running app and return one verdict. Use for "check T-1", "QA this ticket" or "is this ticket done".
---

# Check one ticket

You need a ticket with acceptance criteria and the address of the running app. If either is missing, ask once and stop.

1. Write `qa/<id>/ticket.json` with the criteria word for word: `{ "id", "title", "criteria": [{ "id": "AC1", "text" }] }`.
2. Give the `tester` agent the ticket id and the app address. It writes the tests and runs the check.
3. Read `.achilles/verdicts/<id>.json`. Continue only on `NEEDS_REVIEW`.
4. Give a new `reviewer` agent the ticket id and the app address, and nothing the tester said. It writes `qa/<id>/review.json`.
5. Run `npx achilles-check <id>` again and report its verdict.

If the reviewer asks for changes, send its notes to the tester once, then use a new reviewer. After a second refusal, stop and report.

| Verdict | Meaning | On the board |
|---|---|---|
| `PASSED` | Criteria met, tests can fail, reviewer approved | Ready to move to Done |
| `SEND_BACK` | The app misses a criterion | Back to Building, with the reason as the note |
| `NOT_PROVEN` | The tests are too weak to say | Stays in Testing |
| `NEEDS_REVIEW` | Waiting for the reviewer | Stays in Testing |
| `BLOCKED` | The app or the tests could not run | Stays in Testing, needs a person |

Never change the app, a criterion or a verdict file. Report what the command printed. Moving the ticket is the person's decision.
