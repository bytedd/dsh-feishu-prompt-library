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

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1800)
const continueButton = page.getByRole('button', { name: '继续' })
if (await continueButton.count()) {
  await continueButton.evaluate((button) => button.click())
  await page.waitForTimeout(200)
}

const editor = page.locator('[contenteditable="true"]').last()
await editor.focus()
await page.keyboard.insertText('/save')
await page.waitForTimeout(350)
await page.keyboard.press('Enter')
await page.waitForTimeout(250)
await editor.focus()

const suffix = Date.now().toString().slice(-6)
const title = '精确命令-' + suffix
const body = '\t正文第一行。\n\n正文第二行。'
const lines = [
  '标题：' + title,
  '分组：研发',
  '标签：命令测试, 精确保存',
  '---',
  '\t正文第一行。',
  '',
  '正文第二行。',
]
for (let index = 0; index < lines.length; index += 1) {
  if (index) await page.keyboard.press('Shift+Enter')
  await page.keyboard.insertText(lines[index])
}
await page.keyboard.press('Enter')

const drawer = page.locator('.pv-pro-import-drawer')
await drawer.waitFor({ state: 'visible', timeout: 5000 })
assert.equal(await drawer.locator('input.pv-pro-input').first().inputValue(), title)
assert.equal(await drawer.locator('textarea').inputValue(), body)
await drawer.getByRole('button', { name: '添加到词库' }).evaluate((button) => button.click())

await page.waitForTimeout(1200)
const state = await page.evaluate(async () => {
  const response = await fetch('/feishu-prompt-library/api/state')
  return response.json()
})
const saved = state.prompts.find((prompt) => prompt.title === title)
assert.ok(saved)
assert.equal(saved.content, body)

assert.deepEqual(runtimeErrors, [])
console.log(JSON.stringify({ title, content: saved.content, runtimeErrors }, null, 2))
await browser.close()
