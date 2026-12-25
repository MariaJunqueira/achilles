# Achilles lite

A cut-down branch of [Achilles](https://github.com/civitas-cerebrum/achilles) 0.3.1 (commit f7df9c9, MIT, Umut Ay Bora). It does one job: check one ticket against its acceptance criteria in the running app, and return one verdict.

## Try it

```bash
npm install
npx playwright install chromium
npm run app                    # the sample packing list, on http://127.0.0.1:4173
```

In a second terminal:

```bash
cd example
export PLAYWRIGHT_TEST_BASE_URL=http://127.0.0.1:4173
npx achilles-check T-1         # works: NEEDS_REVIEW
npx achilles-check T-2         # broken on purpose: SEND_BACK
```

Start the app with `APP_FIXED=1 npm run app` and T-2 becomes `NEEDS_REVIEW` too. `npm test` runs all of this and the ways a check could fool you.

In Claude Code, `claude --plugin-dir .` loads the `check-ticket` skill with its `tester` and `reviewer` agents.

## What a check does

1. Runs one Playwright test per criterion, with a video and screenshots in `.achilles/evidence/<id>/`.
2. Breaks the page on purpose, once per criterion, and expects that criterion's test to fail (`cli/mutate.mjs`, unchanged from Achilles).
3. Asks for a reviewer who did not write the tests. An approval counts only for the exact files that were read.

The verdict is in `.achilles/verdicts/<id>.json`. [The skill](skills/check-ticket/SKILL.md) lists what each one means.

A project needs its own `qa/fixture.mjs` and a Playwright config like the ones in `example/`. Keep `outputDir` set: Playwright empties that folder at every run.

## Left out of the original

Onboarding, bug hunts, suite repair, mobile, performance, API and database tests, captioned videos, the separate defect check, the comparison with a build without the change, and the hooks that block dangerous commands. The reviewer rule is an instruction here, not something the tool can enforce. Use the original for tickets that touch money, permissions or stored data.
