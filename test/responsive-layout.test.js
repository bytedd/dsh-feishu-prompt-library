import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))
const chromiumPath = process.env.CHROMIUM_PATH
const screenshotDir = process.env.LAYOUT_SCREENSHOT_DIR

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

function libraryMarkup() {
  const categories = Array.from({ length: 18 }, (_, index) => `
    <div class="pv-pro-catrow">
      <button class="pv-pro-cat">
        <span class="pv-pro-cat-dot"></span>
        <span class="pv-pro-cat-name">分类 ${index + 1}</span>
      </button>
      <button class="pv-pro-dots" aria-label="目录操作">⋯</button>
    </div>`).join('')

  const cards = Array.from({ length: 4 }, (_, index) => `
    <article class="pv-pro-card">
      <div class="pv-pro-cardtop">
        <span class="pv-pro-cardcat">研发效率</span>
        <span class="pv-pro-cardindex">0${index + 1}</span>
      </div>
      <h2 class="pv-pro-cardtitle">生产级代码审查提示词</h2>
      <p class="pv-pro-cardbody">请检查可能影响数据一致性、性能与可维护性的改动，并给出明确的阻塞项。</p>
      <div class="pv-pro-tagrow">
        <span class="pv-pro-tag">代码审查</span>
        <span class="pv-pro-cardmeta">8 分钟前</span>
      </div>
      <div class="pv-pro-cardactions">
        <button class="pv-pro-cardaction copy">复制</button>
        <button class="pv-pro-cardaction more" aria-label="更多操作">⋯</button>
      </div>
    </article>`).join('')

  return `
    <div class="pv-pro">
      <header class="pv-pro-topbar">
        <div class="pv-pro-brand">
          <span class="pv-pro-logo"></span>
          <span>
            <span class="pv-pro-brand-name">飞书云词库</span>
            <span class="pv-pro-brand-meta">PRIVATE COLLECTION</span>
          </span>
        </div>
        <div class="pv-pro-topmain">
          <label class="pv-pro-search"><input aria-label="搜索提示词" placeholder="搜索标题、正文或标签"></label>
        </div>
        <div class="pv-pro-topactions">
          <button class="pv-pro-iconbtn" aria-label="设置">⚙</button>
          <button class="pv-pro-btn secondary sync-now" aria-label="立即同步">
            <span class="sync-label">立即同步</span>
          </button>
          <button class="pv-pro-btn secondary import-action" aria-label="智能整理">
            <span class="import-label">智能整理</span>
          </button>
          <button class="pv-pro-btn primary" aria-label="新建提示词">
            <span class="new-label">新建提示词</span>
          </button>
        </div>
      </header>
      <section class="pv-pro-workspace">
        <aside class="pv-pro-sidebar">
          <p class="pv-pro-eyebrow">LIBRARY / 工作区</p>
          <button class="pv-pro-overview">
            <span class="pv-pro-overview-icon"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"></svg></span>
            <span>
              <span class="pv-pro-overview-title">全部提示词</span>
              <span class="pv-pro-overview-subtitle">ALL SAVED PROMPTS</span>
            </span>
          </button>
          <div class="pv-pro-sectionlabel">我的目录</div>
          <div class="pv-pro-catlist">${categories}</div>
          <button class="pv-pro-addcat">新建目录</button>
          <div class="pv-pro-sidebar-gap"></div>
          <div class="pv-pro-synccard">
            <div class="pv-pro-total">
              <span class="pv-pro-total-copy">
                <span class="pv-pro-total-label">总提示词</span>
                <span class="pv-pro-total-hint">ALL PROMPTS</span>
              </span>
              <strong class="pv-pro-total-number">18</strong>
            </div>
            <div class="pv-pro-rule"></div>
            <div class="pv-pro-syncrow"><span class="pv-pro-syncdot"></span><span>飞书已同步</span></div>
            <div class="pv-pro-syncdetail">最近同步：刚刚</div>
          </div>
        </aside>
        <main class="pv-pro-main">
          <div class="pv-pro-scroll">
            <div class="pv-pro-contenthead">
              <div class="pv-pro-titlewrap">
                <h1 class="pv-pro-title">把好用的表达，留在这里。</h1>
                <p class="pv-pro-subtitle">保存、检索并复用团队的提示词资产。</p>
              </div>
            </div>
            <div class="pv-pro-grid">${cards}</div>
          </div>
          <div class="pv-pro-capture">
            <div class="pv-pro-capturebar">
              <button class="pv-pro-capturetrigger">快速收藏一段提示词</button>
              <button class="pv-pro-btn primary">保存</button>
            </div>
          </div>
        </main>
      </section>
    </div>`
}

function buildProbeHtml(css, width, height, rootFontSize) {
  const measuredSelectors = [
    '.pv-pro-brand-meta',
    '.pv-pro-cardcat',
    '.pv-pro-cardmeta',
    '.pv-pro-cardaction',
    '.pv-pro-syncdetail',
    '.pv-pro-subtitle',
  ]

  return `<!doctype html>
<html lang="zh-CN" style="font-size: ${rootFontSize}px">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <style>
    html, body { width: 100%; height: 100%; margin: 0; }
    body { overflow: hidden; }
    ${css}
  </style>
</head>
<body>
  ${libraryMarkup()}
  <script>
    (() => {
      const topbar = document.querySelector('.pv-pro-topbar');
      const sidebar = document.querySelector('.pv-pro-sidebar');
      const main = document.querySelector('.pv-pro-main');
      const list = document.querySelector('.pv-pro-catlist');
      const overview = document.querySelector('.pv-pro-overview');
      const selectors = ${JSON.stringify(measuredSelectors)};
      const fontSize = (element) => parseFloat(getComputedStyle(element).fontSize);
      const actionRects = Array.from(document.querySelectorAll('.pv-pro-topactions .pv-pro-btn'))
        .map((element) => element.getBoundingClientRect());
      const measuredText = selectors
        .map((selector) => document.querySelector(selector))
        .filter(Boolean)
        .map(fontSize);
      const result = {
        width: innerWidth,
        height: innerHeight,
        devicePixelRatio,
        documentOverflow: document.documentElement.scrollWidth - innerWidth,
        topbarOverflow: topbar.scrollWidth - topbar.clientWidth,
        topbarActionMinWidth: Math.min(...actionRects.map((rect) => rect.width)),
        topbarActionMaxShapeDelta: Math.max(...actionRects.map((rect) => Math.abs(rect.width - rect.height))),
        sidebarOverflow: sidebar.scrollWidth - sidebar.clientWidth,
        overviewOverflow: overview.scrollHeight - overview.clientHeight,
        minText: Math.min(...measuredText),
        topbarHeight: topbar.getBoundingClientRect().height,
        sidebarRight: sidebar.getBoundingClientRect().right,
        sidebarBottom: sidebar.getBoundingClientRect().bottom,
        mainLeft: main.getBoundingClientRect().left,
        mainTop: main.getBoundingClientRect().top,
        categoryOverflowY: getComputedStyle(list).overflowY,
        categoryClientHeight: list.clientHeight,
        categoryScrollable: list.scrollHeight > list.clientHeight + 1,
      };
      const probe = document.createElement('pre');
      probe.hidden = true;
      probe.textContent = 'LAYOUT_RESULT:' + JSON.stringify(result);
      document.body.appendChild(probe);
    })();
  </script>
</body>
</html>`
}

async function measureLayout(css, {
  width,
  height,
  rootFontSize,
  deviceScaleFactor,
  screenshotName,
}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-layout-'))
  const htmlPath = path.join(directory, 'probe.html')
  try {
    await writeFile(htmlPath, buildProbeHtml(css, width, height, rootFontSize))
    const browserArgs = [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      `--window-size=${width},${height}`,
      '--run-all-compositor-stages-before-draw',
      '--virtual-time-budget=100',
      '--dump-dom',
    ]
    if (deviceScaleFactor) browserArgs.push(`--force-device-scale-factor=${deviceScaleFactor}`)
    if (screenshotDir && screenshotName) {
      browserArgs.push(`--screenshot=${path.join(screenshotDir, screenshotName)}`)
    }
    browserArgs.push(htmlPath)
    const { stdout } = await execFileAsync(chromiumPath, browserArgs, { maxBuffer: 10 * 1024 * 1024 })
    const match = stdout.match(/LAYOUT_RESULT:(\{[^<]+\})/)
    assert.ok(match, 'Chromium did not return layout measurements')
    return JSON.parse(match[1])
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

function assertViewportWidth(actual, expected) {
  assert.ok(
    actual <= expected && actual >= expected - 16,
    `expected a ${expected}px logical viewport, measured ${actual}px`,
  )
}

test('production layout remains legible and reflows across compact viewports', {
  skip: chromiumPath ? false : 'Set CHROMIUM_PATH to run browser layout checks',
  timeout: 30000,
}, async () => {
  const css = loadInjectedCss()
  if (screenshotDir) await mkdir(screenshotDir, { recursive: true })

  const compact = await measureLayout(css, {
    width: 900,
    height: 720,
    rootFontSize: 16,
    deviceScaleFactor: 2,
    screenshotName: 'compact.png',
  })
  assertViewportWidth(compact.width, 900)
  assert.ok(compact.devicePixelRatio >= 2, 'Retina scale factor was not applied')
  assert.ok(compact.documentOverflow <= 0, `document overflows horizontally by ${compact.documentOverflow}px`)
  assert.ok(compact.topbarOverflow <= 1, `topbar content overflows by ${compact.topbarOverflow}px`)
  assert.ok(compact.sidebarOverflow <= 1, `sidebar content overflows by ${compact.sidebarOverflow}px`)
  assert.ok(compact.overviewOverflow <= 1, `library overview clips its content by ${compact.overviewOverflow}px`)
  assert.ok(compact.minText >= 11, `compact text is too small: ${compact.minText}px`)
  assert.ok(compact.sidebarRight <= compact.mainLeft + 1, 'sidebar and content should remain side by side at 900px')
  assert.equal(compact.categoryOverflowY, 'auto')
  assert.ok(compact.categoryClientHeight >= 40, `category list collapsed to ${compact.categoryClientHeight}px`)
  assert.equal(compact.categoryScrollable, true)

  const narrow = await measureLayout(css, {
    width: 640,
    height: 600,
    rootFontSize: 16,
    screenshotName: 'narrow.png',
  })
  assertViewportWidth(narrow.width, 640)
  assert.ok(narrow.documentOverflow <= 0, `narrow layout overflows horizontally by ${narrow.documentOverflow}px`)
  assert.ok(narrow.topbarOverflow <= 1, `narrow topbar content overflows by ${narrow.topbarOverflow}px`)
  assert.ok(narrow.sidebarOverflow <= 1, `narrow sidebar content overflows by ${narrow.sidebarOverflow}px`)
  assert.ok(narrow.minText >= 11, `narrow text is too small: ${narrow.minText}px`)
  assert.ok(narrow.topbarHeight > 72, 'narrow topbar should become two rows')
  assert.ok(narrow.mainTop >= narrow.sidebarBottom - 1, 'narrow workspace should stack the library navigation above content')

  const smallHostRoot = await measureLayout(css, { width: 900, height: 720, rootFontSize: 13 })
  assert.ok(smallHostRoot.documentOverflow <= 0, `small host root overflows horizontally by ${smallHostRoot.documentOverflow}px`)
  assert.ok(smallHostRoot.minText >= 11, `small host root reduces helper text to ${smallHostRoot.minText}px`)

  const enlargedText = await measureLayout(css, {
    width: 900,
    height: 720,
    rootFontSize: 32,
    screenshotName: 'large-text.png',
  })
  assertViewportWidth(enlargedText.width, 900)
  assert.ok(enlargedText.documentOverflow <= 0, `enlarged text overflows horizontally by ${enlargedText.documentOverflow}px`)
  assert.ok(enlargedText.topbarOverflow <= 1, `enlarged-text topbar overflows by ${enlargedText.topbarOverflow}px`)
  assert.ok(enlargedText.topbarActionMinWidth >= 64, `enlarged-text icon actions are only ${enlargedText.topbarActionMinWidth}px wide`)
  assert.ok(enlargedText.topbarActionMaxShapeDelta <= 1, `enlarged-text icon actions are not square: ${enlargedText.topbarActionMaxShapeDelta}px delta`)
  assert.ok(enlargedText.sidebarOverflow <= 1, `enlarged-text sidebar overflows by ${enlargedText.sidebarOverflow}px`)
  assert.ok(enlargedText.overviewOverflow <= 1, `enlarged-text overview clips its content by ${enlargedText.overviewOverflow}px`)
  assert.ok(enlargedText.categoryClientHeight >= 40, `enlarged-text category list collapsed to ${enlargedText.categoryClientHeight}px`)
  assert.ok(enlargedText.mainTop >= enlargedText.sidebarBottom - 1, 'enlarged text should stack navigation above content before it becomes inaccessible')
  assert.ok(enlargedText.minText >= 22, `enlarged text did not scale with the root font size: ${enlargedText.minText}px`)
})

test('prompt cards, sync summary, and inline controls keep consistent alignment rules', () => {
  const css = loadInjectedCss()

  assert.match(css, /\.pv-pro-grid\s*\{[^}]*auto-fill[^}]*grid-auto-rows:\s*1fr;[^}]*align-items:\s*stretch;/)
  assert.match(css, /\.pv-pro-cardbody\s*\{[^}]*flex:\s*0 0 auto;[^}]*max-height:\s*calc\(1\.78em \* 5\);/)
  assert.match(css, /\.pv-pro-tagrow\s*\{[^}]*min-height:\s*22px;[^}]*margin-top:\s*auto;/)
  assert.match(css, /\.pv-pro-synctime\s*\{[^}]*justify-self:\s*end;[^}]*font-size:\s*var\(--pv-font-xs\);[^}]*font-weight:\s*650;[^}]*text-align:\s*right;/)
  assert.match(css, /\.pv-pro-inline \.pv-pro-input\s*\{[^}]*min-height:\s*max\(36px,\s*2\.25rem\);/)
  assert.match(css, /\.pv-pro-capturetags,\s*\.pv-pro-capture \.pv-pro-select\.small \.pv-pro-select-trigger\s*\{[^}]*min-height:\s*max\(34px,\s*var\(--pv-control-sm\)\);/)
})
