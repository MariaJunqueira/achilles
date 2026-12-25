#!/usr/bin/env node
// check-ticket.mjs: one ticket in, one verdict out.
//
//   PLAYWRIGHT_TEST_BASE_URL=http://localhost:4173 achilles-check T-1
//
// Reads qa/<id>/ticket.json, check.spec.mjs, mutations.mjs and, when it exists, review.json.
// Writes .achilles/verdicts/<id>.json. Exit code: 0 PASSED, 1 any other verdict, 2 wrong usage.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const MUTATE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mutate.mjs')
const REPORT = path.resolve('.achilles/mutation-out/mutation-report.json')

const usage = (message) => {
  console.error(`✖ ${message}`)
  process.exit(2)
}

const id = process.argv[2]
if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) usage('Give one ticket id, for example: achilles-check T-1')
const base = process.env.PLAYWRIGHT_TEST_BASE_URL
if (!base) usage('Set PLAYWRIGHT_TEST_BASE_URL to the address of the running app.')

const dir = path.join('qa', id)
const file = (name) => path.join(dir, name)
for (const name of ['ticket.json', 'check.spec.mjs', 'mutations.mjs']) {
  if (!fs.existsSync(file(name))) usage(`${file(name)} is missing.`)
}

const ticket = JSON.parse(fs.readFileSync(file('ticket.json'), 'utf8'))
if (ticket.id !== id) usage(`${file('ticket.json')} is for ${ticket.id}, not ${id}.`)
if (!ticket.criteria?.length) usage(`${file('ticket.json')} has no acceptance criteria.`)

// A review counts only for the exact files the reviewer read.
const fingerprint = createHash('sha256')
for (const name of ['ticket.json', 'check.spec.mjs', 'mutations.mjs']) fingerprint.update(name).update(fs.readFileSync(file(name)))
const reviewed = fingerprint.digest('hex').slice(0, 16)

const finish = (status, reason, criteria = []) => {
  const verdict = { ticket: id, title: ticket.title, status, reason, criteria, fingerprint: reviewed, app: base, at: new Date().toISOString() }
  fs.mkdirSync('.achilles/verdicts', { recursive: true })
  fs.writeFileSync(`.achilles/verdicts/${id}.json`, JSON.stringify(verdict, null, 2) + '\n')
  console.log(`\n${id} ${ticket.title}`)
  for (const c of criteria) console.log(`  ${c.id} ${c.result.padEnd(11)} ${c.text}`)
  console.log(`${status}: ${reason}`)
  if (status === 'NEEDS_REVIEW') console.log(`fingerprint for review.json: ${reviewed}`)
  process.exit(status === 'PASSED' ? 0 : 1)
}

try {
  const res = await fetch(base, { signal: AbortSignal.timeout(10_000) })
  if (res.status >= 500) finish('BLOCKED', `The app answers with error ${res.status}.`)
} catch {
  finish('BLOCKED', `The app does not answer at ${base}.`)
}

// 1. Run the ticket's tests. Titles start with the criterion they prove: "AC1: ...".
const env = { ...process.env }
for (const k of Object.keys(env)) if (/^(E2E_MUTATION_|PLAYWRIGHT_JSON_OUTPUT_)/.test(k)) delete env[k]
const run = spawnSync('npx', ['playwright', 'test', file('check.spec.mjs'), '--reporter=json', '--retries=0', `--output=.achilles/evidence/${id}`], {
  encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, env,
})
let report
try {
  report = JSON.parse(run.stdout.slice(run.stdout.indexOf('{')))
} catch {
  finish('BLOCKED', `Playwright gave no report. ${(run.stderr || '').trim().slice(0, 300)}`)
}
const tests = []
const walk = (suites = []) => suites.forEach((s) => {
  for (const spec of s.specs ?? []) for (const t of spec.tests) {
    // test.skip and test.fail report as "expected", so ask for a real pass.
    tests.push({ title: spec.title, passed: t.status === 'expected' && t.expectedStatus === 'passed' })
  }
  walk(s.suites)
})
walk(report.suites)
if (report.errors?.length) finish('BLOCKED', `The tests could not run: ${report.errors[0].message?.split('\n')[0]}`)

const owns = (c, title) => title.startsWith(`${c.id}:`)
const criteria = ticket.criteria.map((c) => {
  const mine = tests.filter((t) => owns(c, t.title))
  return { ...c, result: !mine.length ? 'NO_TEST' : mine.every((t) => t.passed) ? 'PASSED' : 'FAILED' }
})
const ids = (result) => criteria.filter((c) => c.result === result).map((c) => c.id).join(', ')
if (ids('FAILED')) finish('SEND_BACK', `The app does not meet ${ids('FAILED')}.`, criteria)
if (ids('NO_TEST')) finish('NOT_PROVEN', `No test proves ${ids('NO_TEST')}.`, criteria)
if (tests.some((t) => !t.passed)) finish('NOT_PROVEN', 'A test that belongs to no criterion did not pass.', criteria)

// 2. Break the page once per criterion and see that criterion's own test fail.
fs.rmSync(REPORT, { force: true })
const mutate = spawnSync(process.execPath, [MUTATE, '--config', file('mutations.mjs')], { encoding: 'utf8', env, maxBuffer: 128 * 1024 * 1024 })
if (!fs.existsSync(REPORT)) finish('NOT_PROVEN', `The can-it-fail check did not run. ${(mutate.stderr || '').trim().slice(0, 300)}`, criteria)
const results = JSON.parse(fs.readFileSync(REPORT, 'utf8'))
for (const c of criteria) {
  const caught = results.some((m) => m.id !== 'noop' && m.ac === c.id && m.caught && m.failedTests.some((t) => owns(c, t)))
  if (!caught) c.result = 'NOT_PROVEN'
}
if (ids('NOT_PROVEN')) finish('NOT_PROVEN', `The tests stay green when ${ids('NOT_PROVEN')} is broken.`, criteria)
if (mutate.status !== 0) finish('NOT_PROVEN', 'One of the deliberate breaks was not caught. See .achilles/mutation-out/mutation-report.json.', criteria)

// 3. Someone other than the author has to approve these exact files.
let review = null
if (fs.existsSync(file('review.json'))) review = JSON.parse(fs.readFileSync(file('review.json'), 'utf8'))
if (review?.fingerprint !== reviewed) finish('NEEDS_REVIEW', review ? 'The files changed after the review.' : 'The checks hold. A reviewer has not read the tests yet.', criteria)
if (review.verdict !== 'approved') finish('NOT_PROVEN', `The reviewer asked for changes: ${review.notes ?? 'no notes'}`, criteria)
finish('PASSED', 'Every criterion is met, each test can fail, and a reviewer approved.', criteria)
