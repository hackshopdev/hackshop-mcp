// Exercise locally built viewer files while holding the model transfer.
// No server, external requests, saved projects or device access.
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const origin = 'https://guide.invalid'
const assets = new URL('../../public/', import.meta.url)

async function check(browser, slug, locale, hash, useStill = false, missing = false) {
  const mobile = locale === 'ja'
  const classic = ['twin-arm-table', 'camera-rover'].includes(slug)
  const page = await browser.newPage({
    viewport: { width: mobile ? 320 : 1366, height: 830 },
    isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
  })
  const { targetInfo } = await (await page.context().newCDPSession(page)).send('Target.getTargetInfo')
  console.log('opened', targetInfo.targetId, slug, locale, hash, { useStill, missing })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  let release
  const held = new Promise(resolve => { release = resolve })
  try {
    // Record context creation, including environment precomputation that isn't
    // visible in a screenshot. Ignore any separate canvases used for decoding.
    await page.addInitScript(() => {
      window.modelContexts = 0
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (['view', 'model3d'].includes(this.id) && kind.startsWith('webgl')) window.modelContexts++
        return get.call(this, kind, ...args)
      }
    })
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      const allowed = /^\/robot-guides\/(?:[a-z0-9-]+\/)?[\w.-]+$/.test(url.pathname) ||
        url.pathname === '/studio-assets/runtime/motion.json'
      if (url.origin !== origin || !allowed || route.request().method() !== 'GET') return route.abort()
      if (url.pathname.endsWith('/model.bin')) {
        await held
        if (missing) return route.abort()
      }
      return route.fulfill({ path: fileURLToPath(new URL(url.pathname.slice(1), assets)) })
    })
    const model = '**/model.bin'
    const started = page.waitForRequest(model)
    const path = '/robot-guides/' + slug + '/viewer' + (mobile ? '.ja' : '') + '.html'
    await Promise.all([page.goto(origin + path + '#' + hash, { waitUntil: 'domcontentloaded' }), started])
    const select = id => mobile ? page.tap(id) : page.click(id)
    const choice = useStill ? '#render' : classic ? '#drawing' : '#draw'
    const paper = page.locator(useStill ? '#photo' : classic ? '#paper svg' : '#paper').first()
    await select(choice)
    await paper.waitFor({ state: 'visible' })
    const done = missing
      ? page.waitForSelector((classic ? '#model' : '#simulate') + ':disabled', { state: 'attached' })
      : page.waitForResponse(model).then(response => response.finished())
    release()
    await done
    // Allow a late decode to steal the tab or prepare the renderer.
    await page.waitForTimeout(1000)
    assert.equal(await page.getAttribute(choice, 'aria-pressed'), 'true')
    assert.ok(await paper.isVisible())
    assert.equal(await page.evaluate(() => window.modelContexts), 0)
    if (!missing) {
      await select(classic ? '#model' : '#build')
      await page.waitForFunction(() => document.body.dataset.ready === 'yes' && window.modelContexts > 0)
      if (hash === 'step-3') {
        const step = page.locator('#steps [aria-current=true], #steps [aria-pressed=true]')
        assert.equal(await step.textContent(), '3')
      }
    }
    assert.deepEqual(errors, [])
    console.log('PASS', slug, locale, hash)
  } finally {
    release()
    await page.close()
    console.log('closed', targetInfo.targetId, page.isClosed())
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  await check(browser, 'tracking-camera', 'ja', 'step-3')
  await check(browser, 'twin-arm-table', 'ja', 'fit')
  await check(browser, 'camera-rover', 'en', 'layout')
  await check(browser, 'twin-arm-table', 'en', 'step-3', true)
  await check(browser, 'camera-rover', 'ja', 'step-3', false, true)
  await check(browser, 'voice-assistant', 'en', 'step-3', false, true)
} finally {
  await browser.close()
}
