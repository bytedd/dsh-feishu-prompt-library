import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const playwrightModule = process.env.PLAYWRIGHT_MODULE
const url = process.env.DSH_WEB_URL
if (!playwrightModule || !url) throw new Error('PLAYWRIGHT_MODULE and DSH_WEB_URL are required')

const require = createRequire(playwrightModule)
const { chromium } = require('playwright')
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined,
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const runtimeErrors = []
page.on('pageerror', (error) => runtimeErrors.push(error.message))

await page.route('**/feishu-prompt-library/api/state', async (route) => {
  const response = await route.fetch()
  const state = await response.json()
  state.remote.linked = true
  state.remote.url = 'https://example.feishu.cn/base/example'
  state.remote.lastError = '写入新提示词失败：note has been deleted'
  await route.fulfill({ response, json: state })
})

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1800)
const continueButton = page.getByRole('button', { name: '继续' })
if (await continueButton.count()) {
  await continueButton.evaluate((button) => button.click())
  await page.waitForTimeout(200)
}

const entry = page.getByText('飞书云词库', { exact: true })
await entry.first().evaluate((element) => element.click())
const banner = page.locator('.pv-pro-banner.error')
await banner.waitFor({ state: 'visible', timeout: 5000 })
assert.match(await banner.innerText(), /note has been deleted/)

if (process.env.BANNER_SCREENSHOT) {
  await page.screenshot({ path: process.env.BANNER_SCREENSHOT, fullPage: true })
}

await page.getByRole('button', { name: '关闭错误提示' }).evaluate((button) => button.click())
await banner.waitFor({ state: 'hidden', timeout: 2000 })
await page.waitForTimeout(5500)
assert.equal(await banner.count(), 0)
assert.deepEqual(runtimeErrors, [])

console.log(JSON.stringify({ dismissedAfterPolling: true, runtimeErrors }, null, 2))
await browser.close()
