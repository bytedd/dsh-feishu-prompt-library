import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifySource,
  extractReadableText,
  isPrivateAddress,
  resolveSource,
} from '../lib/import-sources.js'

test('source classification separates text from HTTP URLs', () => {
  assert.equal(classifySource('  https://example.com/article  '), 'url')
  assert.equal(classifySource('分析这段文字'), 'text')
})

test('private address detection covers IPv4, IPv6, and public addresses', () => {
  assert.equal(isPrivateAddress('127.0.0.1'), true)
  assert.equal(isPrivateAddress('10.1.2.3'), true)
  assert.equal(isPrivateAddress('192.168.1.2'), true)
  assert.equal(isPrivateAddress('169.254.1.1'), true)
  assert.equal(isPrivateAddress('100.64.0.1'), true)
  assert.equal(isPrivateAddress('224.0.0.1'), true)
  assert.equal(isPrivateAddress('::1'), true)
  assert.equal(isPrivateAddress('::ffff:127.0.0.1'), true)
  assert.equal(isPrivateAddress('::ffff:7f00:1'), true)
  assert.equal(isPrivateAddress('fe80::1'), true)
  assert.equal(isPrivateAddress('ff02::1'), true)
  assert.equal(isPrivateAddress('fd00::1'), true)
  assert.equal(isPrivateAddress('8.8.8.8'), false)
  assert.equal(isPrivateAddress('::ffff:8.8.8.8'), false)
})

test('HTML extraction keeps readable content and removes scripts', () => {
  const result = extractReadableText(`
    <html><head>
      <title>测试文章</title>
      <meta name="description" content="文章简介">
      <style>.x { display:none }</style>
    </head><body>
      <script>alert('bad')</script>
      <h1>核心标题</h1>
      <p>第一段&nbsp;内容。</p>
      <p>第二段内容。</p>
    </body></html>
  `)

  assert.equal(result.title, '测试文章')
  assert.match(result.text, /核心标题/)
  assert.match(result.text, /第一段 内容/)
  assert.doesNotMatch(result.text, /bad|display:none/)
})

test('safe source resolution rejects redirected private addresses', async () => {
  const fakeFetch = async () => new Response(null, {
    status: 302,
    headers: { location: 'http://127.0.0.1/private' },
  })

  await assert.rejects(
    resolveSource({ kind: 'url', value: 'https://example.com/start' }, {
      fetchImpl: fakeFetch,
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
    }),
    /内网|私有|localhost/i,
  )
})

test('image URLs resolve to a bounded base64 payload', async () => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const fakeFetch = async () => new Response(bytes, {
    status: 200,
    headers: { 'content-type': 'image/png' },
  })

  const result = await resolveSource({ kind: 'url', value: 'https://example.com/image.png' }, {
    fetchImpl: fakeFetch,
    lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
  })

  assert.equal(result.kind, 'image')
  assert.equal(result.image.mediaType, 'image/png')
  assert.equal(result.image.data, bytes.toString('base64'))
})

test('source fetching receives the DNS address that was checked', async () => {
  let connectedAddress = ''
  const result = await resolveSource({ kind: 'url', value: 'https://example.com/article' }, {
    fetchImpl: async (_url, options) => {
      connectedAddress = options && options.address
      return new Response('<html><body>正文</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    },
    lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
  })

  assert.equal(result.kind, 'web')
  assert.equal(connectedAddress, '93.184.216.34')
})

test('video metadata uses available captions when yt-dlp can resolve them', async () => {
  const fakeFetch = async (url) => {
    if (String(url).includes('caption')) {
      return new Response('WEBVTT\n\n00:00.000 --> 00:02.000\n第一句字幕\n\n00:02.000 --> 00:04.000\n第二句字幕', {
        status: 200,
        headers: { 'content-type': 'text/vtt' },
      })
    }
    return new Response('<html><head><title>视频页面</title></head><body>简介</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  }
  const result = await resolveSource({
    kind: 'url',
    value: 'https://www.youtube.com/watch?v=test',
  }, {
    fetchImpl: fakeFetch,
    lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
    videoInfoImpl: async () => ({
      title: '测试视频',
      description: '视频简介',
      subtitles: { zh: [{ url: 'https://example.com/caption.vtt' }] },
    }),
  })

  assert.equal(result.kind, 'video')
  assert.equal(result.title, '测试视频')
  assert.match(result.text, /第一句字幕/)
  assert.match(result.text, /第二句字幕/)
})
