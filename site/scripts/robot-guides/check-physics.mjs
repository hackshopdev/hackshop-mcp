// Compare the existing offline test interface in two published experiments.
// Run with two trusted local .bin files. No site access or physical arms.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'

const files = process.argv.slice(2)
assert.equal(files.length, 2, 'Supply the original and proposed twin-arm lab.bin paths')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  let previous
  for (const file of files) {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    const { targetInfo } = await (await page.context().newCDPSession(page)).send('Target.getTargetInfo')
    console.log('opened', targetInfo.targetId)
    try {
      const url = 'https://lab.invalid/experiment.html'
      const body = gunzipSync(readFileSync(file))
      await page.route('**/*', route => route.request().url() === url
        ? route.fulfill({ body, contentType: 'text/html;charset=utf-8' })
        : route.abort())
      await page.goto(url + '#qa', { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => window.labReady && window.qa?.rig, null, { timeout: 60000 })
      const samples = await page.evaluate(() => {
        const rig = window.qa.rig
        const state = () => ({
          tick: rig.frame, position: Array.from(rig.d.qpos), velocity: Array.from(rig.d.qvel),
          arms: rig.arms.map(arm => ({
            placed: arm.placed, peak: arm.peak, torque: arm.torque, lift: arm.high, error: arm.error,
          })),
        })
        // Repeat 24 g after the heavy condition to cover recovery.
        const runs = []
        for (const grams of [24, 10, 60, 90, 120, 24]) {
          for (const slip of [false, true]) {
            rig.setLoad(grams)
            rig.startDemo(slip)
            const rows = [state()]
            for (let i = 1; i <= Math.ceil(12 / rig.spec.dt); i++) {
              rig.tick()
              if (i === 1 || i === 10 || i % Math.round(0.1 / rig.spec.dt) === 0) rows.push(state())
            }
            runs.push({ grams, slip, rows })
          }
        }
        rig.reset()
        const reset = [state()]
        for (let n = 1; n <= 600; n++) {
          rig.tick()
          if (n === 1 || n === 3 || n % 50 === 0) reset.push(state())
        }
        rig.paused = true
        return { runs, reset }
      })
      for (const { grams, slip, rows } of samples.runs) {
        if (grams === 24) assert(rows.at(-1).arms.every(arm => arm.placed === !slip))
      }
      const hash = createHash('sha256').update(JSON.stringify(samples)).digest('hex')
      if (previous) assert.equal(hash, previous, 'Simulation poses or measurements changed')
      previous = hash
      console.log(samples.runs.reduce((n, run) => n + run.rows.length, samples.reset.length), 'samples', hash)
    } finally {
      const context = page.context()
      await page.close()
      console.log('closed', targetInfo.targetId, page.isClosed(), 'remaining', context.pages().length)
    }
  }
} finally {
  await browser.close()
  console.log('browser closed', !browser.isConnected())
}
