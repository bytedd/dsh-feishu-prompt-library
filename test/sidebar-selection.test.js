import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))
const chromiumPath = process.env.CHROMIUM_PATH
const playwrightModule = process.env.PLAYWRIGHT_MODULE

function loadInjectedCss() {
  let client
  let styleElement = null
  const react = {
    createElement() {},
    useEffect() {},
    useMemo() {},
    useRef() {},
    useState() {},
  }
  const document = {
    createElement() {
      return { id: '', textContent: '' }
    },
    getElementById(id) {
      return styleElement && styleElement.id === id ? styleElement : null
    },
    head: {
      appendChild(element) {
        styleElement = element
      },
    },
  }
  const context = {
    document,
    console,
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
  }

  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  client.apply({})
  assert.ok(styleElement && styleElement.textContent.length > 1000, 'plugin styles were not injected')
  return styleElement.textContent
}

function buildSelectionProbeHtml(css) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <style>
    html, body { width: 100%; height: 100%; margin: 0; }
    .pv-pro, .pv-pro * { transition: none !important; animation: none !important; }
    ${css}
  </style>
</head>
<body>
  <div class="pv-pro">
    <aside class="pv-pro-sidebar">
      <button class="pv-pro-overview active" data-destination="all" type="button">
        <span class="pv-pro-overview-icon"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"></svg></span>
        <span><span class="pv-pro-overview-title">全部提示词</span></span>
      </button>
      <div class="pv-pro-catlist">
        <button class="pv-pro-cat" data-destination="trade" type="button">
          <span class="pv-pro-cat-dot"></span>
          <span class="pv-pro-cat-name">交易</span>
        </button>
      </div>
    </aside>
  </div>
  <script>
    (() => {
      const buttons = Array.from(document.querySelectorAll('[data-destination]'));
      const overview = document.querySelector('[data-destination="all"]');
      const trade = document.querySelector('[data-destination="trade"]');
      const alpha = (color) => {
        const slashAlpha = color.match(/\\/\\s*([\\d.]+)\\s*\\)/);
        if (slashAlpha) return Number(slashAlpha[1]);
        const commaAlpha = color.match(/,\\s*([\\d.]+)\\)$/);
        if (commaAlpha) return Number(commaAlpha[1]);
        return 1;
      };
      const snapshot = (phase) => {
        const overviewStyle = getComputedStyle(overview);
        const overviewIconStyle = getComputedStyle(overview.querySelector('.pv-pro-overview-icon'));
        const tradeStyle = getComputedStyle(trade);
        return {
          phase,
          active: buttons.filter((button) => button.classList.contains('active')).map((button) => button.dataset.destination),
          overviewBackground: overviewStyle.backgroundColor,
          overviewBackgroundAlpha: alpha(overviewStyle.backgroundColor),
          overviewBorderAlpha: alpha(overviewStyle.borderTopColor),
          overviewShadow: overviewStyle.boxShadow,
          overviewIconBackgroundAlpha: alpha(overviewIconStyle.backgroundColor),
          tradeBackground: tradeStyle.backgroundColor,
          tradeBackgroundAlpha: alpha(tradeStyle.backgroundColor),
        };
      };
      for (const button of buttons) {
        button.addEventListener('click', () => {
          for (const candidate of buttons) candidate.classList.toggle('active', candidate === button);
        });
      }
      setTimeout(() => {
        trade.click();
        setTimeout(() => {
          const afterTrade = snapshot('after-trade');
          overview.click();
          setTimeout(() => {
            const afterAll = snapshot('after-all');
            const probe = document.createElement('pre');
            probe.hidden = true;
            probe.textContent = 'SELECTION_RESULT:' + JSON.stringify({ afterTrade, afterAll });
            document.body.appendChild(probe);
          }, 240);
        }, 240);
      }, 20);
    })();
  </script>
</body>
</html>`
}

async function measureSelection(css) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-selection-'))
  const htmlPath = path.join(directory, 'probe.html')
  try {
    await writeFile(htmlPath, buildSelectionProbeHtml(css))
    const { stdout } = await execFileAsync(chromiumPath, [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--window-size=900,720',
      '--run-all-compositor-stages-before-draw',
      '--virtual-time-budget=1200',
      '--dump-dom',
      htmlPath,
    ], { maxBuffer: 10 * 1024 * 1024 })
    const match = stdout.match(/SELECTION_RESULT:(\{.*?\})<\/pre>/)
    assert.ok(match, 'Chromium did not return sidebar selection measurements')
    return JSON.parse(match[1])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

test('switching between all prompts and a category keeps a light selected overview', {
  skip: chromiumPath ? false : 'Set CHROMIUM_PATH to run browser selection checks',
  timeout: 30000,
}, async () => {
  const result = await measureSelection(loadInjectedCss())

  assert.deepEqual(result.afterTrade.active, ['trade'])
  assert.deepEqual(result.afterAll.active, ['all'])
  assert.ok(
    result.afterAll.overviewBackgroundAlpha > 0 && result.afterAll.overviewBackgroundAlpha < 0.18,
    `the selected overview wash is too strong: ${result.afterAll.overviewBackground}`,
  )
  assert.ok(
    result.afterAll.overviewBackgroundAlpha < result.afterTrade.tradeBackgroundAlpha,
    'the overview should stay lighter than a selected category row',
  )
  assert.ok(
    result.afterAll.overviewBorderAlpha < 0.05,
    `the selected overview should not draw a visible outline: ${result.afterAll.overviewBorderAlpha}`,
  )
  assert.equal(result.afterAll.overviewShadow, 'none', 'the selected overview should not draw a left accent bar')
  assert.ok(
    result.afterAll.overviewIconBackgroundAlpha > 0 && result.afterAll.overviewIconBackgroundAlpha < 0.3,
    `the selected overview icon should use a light tint: ${result.afterAll.overviewIconBackgroundAlpha}`,
  )
})

test('an unfocused overview has no background or outline', {
  skip: chromiumPath ? false : 'Set CHROMIUM_PATH to run browser selection checks',
  timeout: 30000,
}, async () => {
  const result = await measureSelection(loadInjectedCss())

  assert.ok(
    result.afterTrade.overviewBackgroundAlpha < 0.02,
    `the unfocused overview still draws a background: ${result.afterTrade.overviewBackground}`,
  )
  assert.ok(
    result.afterTrade.overviewBorderAlpha < 0.02,
    `the unfocused overview still draws an outline: ${result.afterTrade.overviewBorderAlpha}`,
  )
})

test('active sidebar controls keep their selected surface while hovered', {
  skip: chromiumPath && playwrightModule
    ? false
    : 'Set CHROMIUM_PATH and PLAYWRIGHT_MODULE to run browser hover checks',
  timeout: 30000,
}, async () => {
  const require = createRequire(playwrightModule)
  const { chromium } = require('playwright')
  const browser = await chromium.launch({ executablePath: chromiumPath, headless: true })
  try {
    const page = await browser.newPage()
    await page.setContent(`<!doctype html>
      <html lang="zh-CN">
      <head><style>${loadInjectedCss()}</style></head>
      <body data-ds-dark-theme>
        <div class="pv-pro">
          <aside class="pv-pro-sidebar">
            <button class="pv-pro-overview active" type="button">
              <span class="pv-pro-overview-icon"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"></svg></span>
              <span><span class="pv-pro-overview-title">全部提示词</span></span>
            </button>
            <div class="pv-pro-catlist">
              <button class="pv-pro-cat active" type="button">
                <span class="pv-pro-cat-dot"></span>
                <span class="pv-pro-cat-name">交易</span>
              </button>
            </div>
          </aside>
        </div>
      </body>
      </html>`)

    for (const selector of ['.pv-pro-overview.active', '.pv-pro-cat.active']) {
      const control = page.locator(selector)
      const before = await control.evaluate((element) => getComputedStyle(element).backgroundColor)
      await control.hover()
      const after = await control.evaluate((element) => getComputedStyle(element).backgroundColor)
      assert.equal(after, before, `${selector} loses its selected surface on dark-theme hover`)
    }
  } finally {
    await browser.close()
  }
})
