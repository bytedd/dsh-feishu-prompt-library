import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const playwrightModule = process.env.PLAYWRIGHT_MODULE
if (!playwrightModule) throw new Error('PLAYWRIGHT_MODULE must point to playwright/package.json')
const require = createRequire(playwrightModule)
const { chromium } = require('playwright')

const url = process.env.DSH_WEB_URL
if (!url) throw new Error('DSH_WEB_URL is required')

const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH || undefined,
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const runtimeErrors = []
const apiErrors = []

page.on('pageerror', (error) => runtimeErrors.push(error.message))
page.on('response', (response) => {
  if (response.status() >= 400 && response.url().includes('/feishu-prompt-library/')) {
    apiErrors.push(`${response.status()} ${response.url()}`)
  }
})

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(2000)

const continueButton = page.locator('button').filter({ hasText: /^继续$/ }).last()
if (await continueButton.isVisible().catch(() => false)) {
  await continueButton.evaluate((button) => button.click())
  await page.waitForTimeout(300)
}

// The isolated web profile has no DSH account. Remove only DSH's sign-in modal
// so pointer-based acceptance tests can reach the plugin panel underneath it.
await page.evaluate(() => {
  document.querySelectorAll('[role="presentation"]').forEach((element) => element.remove())
})

const libraryButton = page.getByRole('button', { name: /飞书云词库/ }).first()
assert.equal(await libraryButton.count(), 1, 'Feishu Cloud Library sidebar entry is missing')

const openedAt = Date.now()
await libraryButton.click()
await page.locator('.pv-pro-title').waitFor({ state: 'visible', timeout: 3000 })
const pluginOpenMs = Date.now() - openedAt

assert.equal(await page.locator('.pv-pro select').count(), 0, 'Native select controls must not be used')
assert.ok(pluginOpenMs < 1000, `plugin opening took ${pluginOpenMs}ms`)
assert.ok(await page.locator('svg[data-icon="library-book"]').count() >= 2, 'library book icon is missing')
assert.equal(await page.getByRole('button', { name: '刷新' }).count(), 0, 'duplicate refresh control is visible')

const searchInput = page.locator('.pv-pro-search input')
await searchInput.click()
const focusVisuals = await page.evaluate(() => {
  const input = document.querySelector('.pv-pro-search input')
  const shell = document.querySelector('.pv-pro-search')
  const inputStyle = getComputedStyle(input)
  const shellStyle = getComputedStyle(shell)
  return {
    inputOutline: inputStyle.outlineStyle,
    inputShadow: inputStyle.boxShadow,
    shellRadius: shellStyle.borderRadius,
    shellShadow: shellStyle.boxShadow,
  }
})
assert.equal(focusVisuals.inputOutline, 'none')
assert.equal(focusVisuals.inputShadow, 'none')
assert.equal(focusVisuals.shellRadius, '12px')
assert.notEqual(focusVisuals.shellShadow, 'none')

const initialTotal = Number(await page.locator('.pv-pro-total-number').textContent())
const suffix = Date.now().toString().slice(-7)
const categoryName = `测试目录-${suffix}`
const renamedCategoryName = `已重命名-${suffix}`
const title = `多行空白回归-${suffix}`
const tags = '测试, 空白'
const content = '\n\tRole: editor\n\n\tKeep this indentation\tand tab\n\n'

await page.locator('.pv-pro-addcat').click()
const categoryInput = page.locator('.pv-pro-catinline').last()
await categoryInput.fill(categoryName)
await categoryInput.press('Enter')
await page.getByText(categoryName, { exact: true }).waitFor({ state: 'visible' })

const capture = page.locator('.pv-pro-capture')
const captureTrigger = capture.locator('.pv-pro-capturetrigger')
const captureContent = capture.locator('textarea')

await captureTrigger.click()
assert.ok(await capture.evaluate((element) => element.classList.contains('expanded')))
await page.waitForFunction(() => document.activeElement?.matches('.pv-pro-capture textarea'))
assert.equal(await captureContent.evaluate((element) => document.activeElement === element), true)

await page.locator('.pv-pro-search input').click()
assert.equal(await capture.evaluate((element) => element.classList.contains('expanded')), false)

await captureTrigger.click()
await capture.locator('.pv-pro-capturetitle').fill(title)
await capture.locator('.pv-pro-capturetags').fill(tags)
await captureContent.fill(content)
await capture.locator('.pv-pro-select-trigger').click()
await capture.locator('.pv-pro-selectmenu').getByText(categoryName, { exact: true }).click()
assert.equal(await capture.locator('.pv-pro-select-value').textContent(), categoryName)

await page.locator('.pv-pro-title').click()
assert.equal(await capture.evaluate((element) => element.classList.contains('expanded')), true)
assert.equal(await captureContent.inputValue(), content)

await capture.locator('button[type="submit"]').click()
await page.getByText('已收藏并同步', { exact: true }).waitFor({ state: 'visible' })
await page.getByText(title, { exact: true }).waitFor({ state: 'visible' })
assert.equal(
  await page.locator('.pv-pro-total-number').textContent(),
  String(initialTotal + 1).padStart(2, '0'),
)

const firstCard = page.locator('.pv-pro-card').first()
assert.equal(await firstCard.locator('.pv-pro-cardcat').textContent(), categoryName)
assert.equal(await firstCard.locator('.pv-pro-cardmenu').count(), 0)
assert.equal(await firstCard.getByText('删除提示词', { exact: true }).count(), 0)

await firstCard.locator('.pv-pro-cardaction.more').click()
await firstCard.getByText('编辑提示词', { exact: true }).click()
const editor = page.locator('.pv-pro-drawer')
await editor.waitFor({ state: 'visible' })
assert.equal(await editor.locator('.pv-pro-textarea').inputValue(), content)
await editor.getByRole('button', { name: '关闭编辑' }).click()
await editor.waitFor({ state: 'hidden' })

await firstCard.locator('.pv-pro-cardaction.more').click()
assert.equal(await firstCard.getByText('复制正文', { exact: true }).count(), 0)
await firstCard.getByText('删除提示词', { exact: true }).waitFor({ state: 'visible' })
await page.keyboard.press('Escape')
await firstCard.getByText('删除提示词', { exact: true }).waitFor({ state: 'hidden' })

const testCategory = page.locator('.pv-pro-catrow').filter({ hasText: categoryName })
await testCategory.locator('.pv-pro-dots').click()
await testCategory.getByText('重命名目录', { exact: true }).click()
const renameInput = page.locator('.pv-pro-catinline')
await renameInput.fill(renamedCategoryName)
await renameInput.press('Enter')
await page.locator('.pv-pro-cat-name').filter({ hasText: renamedCategoryName }).waitFor({ state: 'visible' })

await searchInput.fill(title)
assert.equal(await page.locator('.pv-pro-card').count(), 1)
await searchInput.fill('')

await firstCard.locator('.pv-pro-cardaction.more').click()
await firstCard.getByText('删除提示词', { exact: true }).click()
const confirm = page.locator('.pv-pro-confirm')
await confirm.waitFor({ state: 'visible' })
await confirm.getByRole('button', { name: '确认删除' }).click()
await page.getByText(title, { exact: true }).waitFor({ state: 'hidden' })
assert.equal(
  await page.locator('.pv-pro-total-number').textContent(),
  String(initialTotal).padStart(2, '0'),
)

const renamedCategory = page.locator('.pv-pro-catrow').filter({ hasText: renamedCategoryName })
await renamedCategory.locator('.pv-pro-dots').click()
await renamedCategory.getByText('删除目录', { exact: true }).click()
await confirm.waitFor({ state: 'visible' })
await confirm.getByRole('button', { name: '确认删除' }).click()
await page.locator('.pv-pro-cat-name').filter({ hasText: renamedCategoryName }).waitFor({ state: 'hidden' })

await page.locator('.pv-pro-syncaction.settings').click()
const settingsModal = page.locator('.pv-pro-modal')
await settingsModal.locator('.pv-pro-dialogtitle').filter({ hasText: /^设置$/ }).waitFor({ state: 'visible' })
const backupInput = settingsModal.getByPlaceholder('绝对路径，或 ~/backups')
await backupInput.waitFor({ state: 'visible' })
assert.ok((await backupInput.inputValue()).length > 0)
await page.route('**/feishu-prompt-library/api/backup/open', async (route) => {
  assert.equal(route.request().method(), 'POST')
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true }),
  })
})
await settingsModal.getByRole('button', { name: '打开目录' }).click()
await page.getByText('已打开备份目录', { exact: true }).waitFor({ state: 'visible' })
await page.unroute('**/feishu-prompt-library/api/backup/open')
const customBackupDir = `/private/tmp/feishu-library-e2e-backups-${suffix}`
await backupInput.fill(customBackupDir)
await settingsModal.getByRole('button', { name: '保存路径' }).click()
await page.getByText('备份已迁移到新目录', { exact: true }).waitFor({ state: 'visible' })
assert.equal(await backupInput.inputValue(), customBackupDir)
await settingsModal.getByRole('button', { name: '恢复默认' }).click()
await page.getByText('已恢复默认备份目录', { exact: true }).waitFor({ state: 'visible' })
assert.notEqual(await backupInput.inputValue(), customBackupDir)
await page.keyboard.press('Escape')
await settingsModal.waitFor({ state: 'hidden' })

await page.setViewportSize({ width: 900, height: 720 })
await page.waitForTimeout(250)
const compactMetrics = await page.evaluate(() => ({
  width: window.innerWidth,
  scrollWidth: document.documentElement.scrollWidth,
}))
assert.ok(compactMetrics.scrollWidth <= compactMetrics.width, 'Plugin causes horizontal overflow at 900px')

await page.setViewportSize({ width: 1280, height: 900 })
await page.waitForTimeout(250)
await page.screenshot({
  path: '/Users/pony/work/soft/lark/docs/images/dsh-feishu-prompt-library-live.png',
  fullPage: true,
})

assert.deepEqual(runtimeErrors, [])
assert.deepEqual(apiErrors, [])

console.log(JSON.stringify({
  pluginOpenMs,
  compactMetrics,
  runtimeErrors,
  apiErrors,
}, null, 2))

await browser.close()
