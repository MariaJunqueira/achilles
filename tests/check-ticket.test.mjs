// Runs the real command against the real example app, in a copy of example/.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const work = path.join(root, '.tmp', 'project')
const servers = []
const app = (fixed) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(root, 'example/app/server.mjs')], { env: { ...process.env, PORT: '0', APP_FIXED: fixed ? '1' : '' } })
  servers.push(child)
  child.stdout.once('data', (d) => resolve(String(d).trim()))
})
let shipped, fixed

before(async () => {
  fs.rmSync(work, { recursive: true, force: true })
  fs.cpSync(path.join(root, 'example'), work, { recursive: true, filter: (f) => !f.includes('.achilles') })
  ;[shipped, fixed] = await Promise.all([app(false), app(true)])
})
after(() => servers.forEach((s) => s.kill()))

const check = (id, url) => {
  const run = spawnSync(process.execPath, [path.join(root, 'cli/check-ticket.mjs'), id], { cwd: work, encoding: 'utf8', env: { ...process.env, PLAYWRIGHT_TEST_BASE_URL: url } })
  return { code: run.status, out: run.stdout + run.stderr, ...JSON.parse(fs.readFileSync(path.join(work, `.achilles/verdicts/${id}.json`), 'utf8')) }
}
const edit = (name, change) => {
  const f = path.join(work, 'qa', name)
  const before = fs.readFileSync(f, 'utf8')
  const next = change(before)
  assert.notEqual(next, before, 'the edit changed nothing')
  fs.writeFileSync(f, next)
  return () => fs.writeFileSync(f, before)
}

test('a working ticket waits for a reviewer, then passes', () => {
  const first = check('T-1', shipped)
  assert.equal(first.status, 'NEEDS_REVIEW', first.out)
  assert.equal(first.code, 1)
  const review = path.join(work, 'qa/T-1/review.json')
  fs.writeFileSync(review, JSON.stringify({ verdict: 'approved', fingerprint: first.fingerprint }))
  const second = check('T-1', shipped)
  assert.equal(second.status, 'PASSED', second.out)
  assert.equal(second.code, 0)

  const undo = edit('T-1/check.spec.mjs', (s) => s + '\n// changed after the review\n')
  assert.equal(check('T-1', shipped).status, 'NEEDS_REVIEW')
  undo()
  fs.rmSync(review)
})

test('a broken ticket is sent back, and its fix is recognised', () => {
  assert.equal(check('T-2', shipped).status, 'SEND_BACK')
  assert.equal(check('T-2', fixed).status, 'NEEDS_REVIEW')
})

test('a test that cannot fail proves nothing', () => {
  const undo = edit('T-1/check.spec.mjs', (s) => s.replace("await expect(page.getByText('Type an item first')).toBeVisible()", "await expect(page.getByRole('button')).toBeVisible()"))
  const v = check('T-1', shipped)
  assert.equal(v.status, 'NOT_PROVEN', v.out)
  assert.deepEqual(v.criteria.map((c) => c.result), ['PASSED', 'NOT_PROVEN'])
  undo()
})

test('a skipped or missing test never counts as a pass', () => {
  let undo = edit('T-1/check.spec.mjs', (s) => s.replace("test('AC2:", "test.skip('AC2:"))
  assert.notEqual(check('T-1', shipped).status, 'NEEDS_REVIEW')
  undo()
  undo = edit('T-1/check.spec.mjs', (s) => s.replace("'AC2:", "'Another:"))
  assert.equal(check('T-1', shipped).status, 'NOT_PROVEN')
  undo()
})

test('an app that does not answer blocks the ticket', () => {
  assert.equal(check('T-1', 'http://127.0.0.1:9').status, 'BLOCKED')
})
