import { promises as dns } from 'node:dns'
import { spawn } from 'node:child_process'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { Readable } from 'node:stream'

const MAX_TEXT_BYTES = 4 * 1024 * 1024
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_REDIRECTS = 3
const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|bilibili\.com|vimeo\.com|douyin\.com|x\.com|twitter\.com)$/i

const NON_PUBLIC_IPV4 = new net.BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]) {
  NON_PUBLIC_IPV4.addSubnet(address, prefix, 'ipv4')
}

const NON_PUBLIC_IPV6 = new net.BlockList()
for (const [address, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 32],
  ['2001:2::', 48],
  ['2001:10::', 28],
  ['2001:20::', 28],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
]) {
  NON_PUBLIC_IPV6.addSubnet(address, prefix, 'ipv6')
}

function stripIpBracketsAndZone(address) {
  return String(address || '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '')
}

export function classifySource(value) {
  return /^https?:\/\//i.test(String(value || '').trim()) ? 'url' : 'text'
}

export function isPrivateAddress(address) {
  const value = stripIpBracketsAndZone(address)
  if (net.isIPv4(value)) return NON_PUBLIC_IPV4.check(value, 'ipv4')
  if (net.isIPv6(value)) {
    return NON_PUBLIC_IPV4.check(value, 'ipv6')
      || NON_PUBLIC_IPV6.check(value, 'ipv6')
  }
  return false
}

async function assertPublicHttpUrl(value, lookupImpl) {
  let url
  try {
    url = new URL(String(value || ''))
  } catch (_) {
    throw new Error('请输入有效的 HTTP(S) URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('只支持 HTTP(S) URL')
  if (url.username || url.password) throw new Error('URL 不能包含账号或密码')
  const host = stripIpBracketsAndZone(url.hostname)
  if (host === 'localhost' || host.endsWith('.localhost')) throw new Error('不允许访问本机地址')
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error('不允许访问内网或私有地址')
    return { url, address: host, addresses: [host] }
  }
  const lookup = lookupImpl || ((name) => dns.lookup(name, { all: true, verbatim: true }))
  let addresses
  try {
    addresses = await lookup(host)
  } catch (_) {
    throw new Error('无法解析 URL 域名')
  }
  const list = Array.isArray(addresses) ? addresses : [addresses]
  const resolvedAddresses = list
    .map((item) => stripIpBracketsAndZone(typeof item === 'string' ? item : (item && item.address)))
    .filter(Boolean)
  if (!resolvedAddresses.length || resolvedAddresses.some((addr) => !net.isIP(addr) || isPrivateAddress(addr))) {
    throw new Error('不允许访问内网或私有地址')
  }
  const address = resolvedAddresses.find((item) => net.isIPv4(item)) || resolvedAddresses[0]
  return { url, address, addresses: resolvedAddresses }
}

const READ_TIMEOUT_MS = 20000

async function readLimited(response, limit, timeoutMs = READ_TIMEOUT_MS) {
  if (!response.body) return Buffer.alloc(0)
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  let timedOut = false
  const timer = timeoutMs > 0
    ? setTimeout(() => {
      timedOut = true
      reader.cancel(new Error('读取远程内容超时')).catch(() => {})
    }, timeoutMs)
    : null
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (timedOut) throw new Error('读取远程内容超时')
      if (done) break
      if (!value || !value.byteLength) continue
      size += value.byteLength
      if (size > limit) {
        try { await reader.cancel() } catch (_) {}
        throw new Error('远程内容超过大小限制')
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    }
    return Buffer.concat(chunks, size)
  } catch (error) {
    if (timedOut) throw new Error('读取远程内容超时')
    throw error
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function cancelResponseBody(response) {
  if (response && response.body && typeof response.body.cancel === 'function') {
    response.body.cancel().catch(() => {})
  }
}

function pinnedRequest(url, address) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http
    const rawHost = url.hostname.replace(/^\[|\]$/g, '')
    const headers = {
      'user-agent': 'Feishu-Cloud-Library/1.0',
      accept: 'text/html,text/plain,image/*;q=0.9,*/*;q=0.5',
    }
    const request = client.request(url, {
      method: 'GET',
      headers,
      servername: net.isIP(rawHost) ? undefined : rawHost,
      timeout: 15000,
      lookup(_hostname, lookupOptions, callback) {
        const family = net.isIP(address)
        if (lookupOptions && lookupOptions.all) {
          callback(null, [{ address, family }])
        } else {
          callback(null, address, family)
        }
      },
    }, (incoming) => {
      const responseHeaders = new Headers()
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) {
          for (const item of value) responseHeaders.append(name, item)
        } else if (value !== undefined) {
          responseHeaders.set(name, value)
        }
      }
      resolve(new Response(Readable.toWeb(incoming), {
        status: incoming.statusCode || 500,
        headers: responseHeaders,
      }))
    })
    request.on('timeout', () => request.destroy(new Error('读取远程内容超时')))
    request.on('error', reject)
    request.end()
  })
}

export async function fetchPublicResource(value, options = {}) {
  const fetchImpl = options.fetchImpl
    || ((url, requestOptions) => pinnedRequest(url, requestOptions.address))
  let current = String(value || '')
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const checked = await assertPublicHttpUrl(current, options.lookupImpl)
    const response = await fetchImpl(checked.url, {
      address: checked.address,
      addresses: checked.addresses,
    })
    if (response.status >= 300 && response.status < 400) {
      cancelResponseBody(response)
      const location = response.headers.get('location')
      if (!location) throw new Error('远程地址返回了无效重定向')
      current = new URL(location, checked.url).toString()
      continue
    }
    if (!response.ok) {
      cancelResponseBody(response)
      throw new Error('读取远程内容失败：HTTP ' + response.status)
    }
    return { response, url: checked.url }
  }
  throw new Error('远程地址重定向次数过多')
}

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeEntities(text) {
  return String(text || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, token) => {
    const lower = token.toLowerCase()
    if (Object.hasOwn(NAMED_ENTITIES, lower)) return NAMED_ENTITIES[lower]
    if (lower.startsWith('#x')) {
      const codePoint = Number.parseInt(lower.slice(2), 16)
      if (Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff) {
        try { return String.fromCodePoint(codePoint) } catch (_) { return match }
      }
      return match
    }
    if (lower.startsWith('#')) {
      const codePoint = Number.parseInt(lower.slice(1), 10)
      if (Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff) {
        try { return String.fromCodePoint(codePoint) } catch (_) { return match }
      }
      return match
    }
    return match
  })
}

export function extractReadableText(html) {
  const source = String(html || '')
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(source)
  const descriptionMatch = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i.exec(source)
    || /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i.exec(source)
  const withoutNoise = source
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
  const body = (/<body[^>]*>([\s\S]*?)<\/body>/i.exec(withoutNoise) || [null, withoutNoise])[1]
  const text = decodeEntities(body
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
  return {
    title: decodeEntities(titleMatch ? titleMatch[1] : '').trim(),
    description: decodeEntities(descriptionMatch ? descriptionMatch[1] : '').trim(),
    text,
  }
}

function imageMediaType(buffer, contentType) {
  const type = String(contentType || '').split(';')[0].trim().toLowerCase()
  if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(type)) return type
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'image/webp'
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.subarray(0, 6).toString())) return 'image/gif'
  return ''
}

function extractCaptionText(value) {
  const lines = String(value || '')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .replace(/<[^>]+>/g, '')
    .split(/\r?\n/)
  const output = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || /^NOTE\b/.test(trimmed) || /^\d+$/.test(trimmed) || /-->/.test(trimmed)) continue
    if (output[output.length - 1] !== trimmed) output.push(trimmed)
  }
  return decodeEntities(output.join('\n'))
}

function pickCaptionUrl(info) {
  const groups = [info && info.subtitles, info && info.automatic_captions]
  for (const group of groups) {
    if (!group || typeof group !== 'object') continue
    const languages = Object.keys(group)
    languages.sort((a, b) => {
      const rank = (value) => /^zh/i.test(value) ? 0 : /^en/i.test(value) ? 1 : 2
      return rank(a) - rank(b)
    })
    for (const language of languages) {
      const tracks = Array.isArray(group[language]) ? group[language] : []
      const track = tracks.find((item) => item && typeof item.url === 'string')
      if (track) return track.url
    }
  }
  return ''
}

function defaultVideoInfo(value) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn('yt-dlp', ['--dump-single-json', '--skip-download', '--no-playlist', '--', value], {
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      })
    } catch (_) {
      resolve(null)
      return
    }
    let stdout = ''
    let finished = false
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch (_) {}
      finish(null)
    }, 25000)
    function finish(result) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      resolve(result)
    }
    child.stdout.on('data', (chunk) => {
      stdout += chunk
      if (stdout.length > 4 * 1024 * 1024) {
        try { child.kill('SIGKILL') } catch (_) {}
        finish(null)
      }
    })
    child.on('error', () => finish(null))
    child.on('close', (code) => {
      if (code !== 0) return finish(null)
      try {
        const parsed = JSON.parse(stdout)
        finish(parsed && typeof parsed === 'object' ? parsed : null)
      } catch (_) {
        finish(null)
      }
    })
  })
}

export async function resolveSource(source, options = {}) {
  const input = source || {}
  if (input.image && input.image.data) {
    return {
      kind: 'image',
      title: input.title || '图片',
      text: input.text || '',
      image: input.image,
      warnings: [],
    }
  }
  if (input.mode === 'exact' || input.kind === 'text') {
    const text = String(input.value || '')
    return { kind: 'text', title: input.title || '', text, image: null, warnings: [] }
  }
  if (classifySource(input.value) === 'text') {
    return { kind: 'text', title: '', text: String(input.value || ''), image: null, warnings: [] }
  }

  const { response, url } = await fetchPublicResource(input.value, options)
  const contentType = String(response.headers.get('content-type') || '').toLowerCase()
  if (VIDEO_HOSTS.test(url.hostname)) {
    let info = null
    try {
      info = await (options.videoInfoImpl || defaultVideoInfo)(url.toString())
    } catch (_) {
      info = null
    }
    if (info) {
      cancelResponseBody(response)
      const captionUrl = pickCaptionUrl(info)
      let captions = ''
      let captionFailed = false
      if (captionUrl) {
        try {
          const captionResource = await fetchPublicResource(captionUrl, options)
          const captionBody = await readLimited(captionResource.response, MAX_TEXT_BYTES)
          captions = extractCaptionText(captionBody.toString('utf8'))
        } catch (_) {
          captionFailed = true
        }
      }
      const warnings = captions.length
        ? []
        : [captionFailed ? '视频字幕读取失败，只读取了标题和简介' : '视频没有可用字幕，只读取了标题和简介']
      return {
        kind: 'video',
        title: String(info.title || url.hostname),
        text: [String(info.description || ''), captions].filter(Boolean).join('\n\n'),
        image: null,
        url: url.toString(),
        warnings,
      }
    }
  }
  if (contentType.startsWith('video/')) {
    cancelResponseBody(response)
    return {
      kind: 'video',
      title: url.hostname,
      text: '',
      image: null,
      url: url.toString(),
      warnings: ['无法读取视频正文；请补充字幕或文字说明'],
    }
  }
  const buffer = await readLimited(response, contentType.startsWith('image/') ? MAX_IMAGE_BYTES : MAX_TEXT_BYTES)
  const mediaType = imageMediaType(buffer, contentType)
  if (mediaType) {
    return {
      kind: 'image',
      title: url.hostname,
      text: '',
      image: { data: buffer.toString('base64'), mediaType },
      warnings: [],
    }
  }

  const isVideo = contentType.startsWith('video/') || VIDEO_HOSTS.test(url.hostname)
  const extracted = extractReadableText(buffer.toString('utf8'))
  const warnings = []
  if (isVideo) warnings.push('目前只读取到视频页面标题和简介，未读取视频字幕')
  return {
    kind: isVideo ? 'video' : 'web',
    title: extracted.title || url.hostname,
    text: [extracted.description, extracted.text].filter(Boolean).join('\n\n'),
    image: null,
    url: url.toString(),
    warnings,
  }
}
