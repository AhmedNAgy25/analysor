// Analysor Chrome Extension — Background Service Worker
// Manages CDP recording session, HAR assembly, and export

let recording = false
let targetTabId = null
let entries = []
let requestMap = new Map()
let startTime = null

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)), units.length - 1)
  const v = bytes / 1024 ** i
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}

function parseQueryString(urlStr) {
  try {
    const url = new URL(urlStr)
    const qs = []
    url.searchParams.forEach((value, name) => {
      qs.push({ name, value })
    })
    return qs
  } catch {
    return []
  }
}

function jsonToDataUrl(jsonStr) {
  const bytes = new TextEncoder().encode(jsonStr)
  let binary = ''
  const chunkSize = 8192
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode.apply(null, chunk)
  }
  return 'data:application/json;base64,' + btoa(binary)
}

function parseCookiesFromHeaders(headers, targetHeader = 'cookie') {
  const cookies = []
  const isSetCookie = targetHeader.toLowerCase() === 'set-cookie'
  for (const h of headers) {
    if (h.name.toLowerCase() === targetHeader.toLowerCase()) {
      if (isSetCookie) {
        const firstPart = h.value.split(';')[0]
        const [name, ...rest] = firstPart.trim().split('=')
        if (name) {
          cookies.push({ name, value: rest.join('=') })
        }
      } else {
        const parts = h.value.split(';')
        for (const part of parts) {
          const [name, ...rest] = part.trim().split('=')
          if (name) {
            cookies.push({ name, value: rest.join('=') })
          }
        }
      }
    }
  }
  return cookies
}

function buildHarEntry(raw) {
  const response = raw.response || {}
  const timing = response.timing || {}

  const blocked = Math.max(0, timing.dnsStart ?? -1)
  const dns = timing.dnsEnd >= 0 && timing.dnsStart >= 0 ? Math.max(0, timing.dnsEnd - timing.dnsStart) : -1
  const connect =
    timing.connectEnd >= 0 && timing.connectStart >= 0 ? Math.max(0, timing.connectEnd - timing.connectStart) : -1
  const ssl = timing.sslEnd >= 0 && timing.sslStart >= 0 ? Math.max(0, timing.sslEnd - timing.sslStart) : -1
  const send = timing.sendEnd >= 0 && timing.sendStart >= 0 ? Math.max(0, timing.sendEnd - timing.sendStart) : 0
  const wait =
    timing.receiveHeadersEnd >= 0 && timing.sendEnd >= 0 ? Math.max(0, timing.receiveHeadersEnd - timing.sendEnd) : 0

  let totalDuration = 0
  if (raw.endTimestamp && raw.cdpTimestamp) {
    totalDuration = Math.max(0, (raw.endTimestamp - raw.cdpTimestamp) * 1000)
  } else {
    totalDuration = Math.max(0, (blocked > 0 ? blocked : 0) + (dns > 0 ? dns : 0) + (connect > 0 ? connect : 0) + send + wait)
  }

  const receive = Math.max(
    0,
    totalDuration -
      (blocked > 0 ? blocked : 0) -
      (dns > 0 ? dns : 0) -
      (connect > 0 ? connect : 0) -
      send -
      wait,
  )

  const requestHeaders = Object.entries(raw.headers || {}).map(([name, value]) => ({ name, value }))
  const responseHeaders = Object.entries(response.headers || {}).map(([name, value]) => ({ name, value }))
  const redirectURL = responseHeaders.find((h) => h.name.toLowerCase() === 'location')?.value || ''

  return {
    startedDateTime: new Date(raw.startedAt || Date.now()).toISOString(),
    time: Math.round(totalDuration),
    request: {
      method: raw.method || 'GET',
      url: raw.url || '',
      httpVersion: response.protocol || 'HTTP/1.1',
      headers: requestHeaders,
      queryString: parseQueryString(raw.url),
      cookies: parseCookiesFromHeaders(requestHeaders, 'cookie'),
      headersSize: -1,
      bodySize: raw.postData ? raw.postData.length : 0,
      postData: raw.postData
        ? {
            mimeType: requestHeaders.find((h) => h.name.toLowerCase() === 'content-type')?.value || '',
            text: raw.postData,
          }
        : undefined,
    },
    response: {
      status: response.status || 0,
      statusText: response.statusText || '',
      httpVersion: response.protocol || 'HTTP/1.1',
      headers: responseHeaders,
      cookies: parseCookiesFromHeaders(responseHeaders, 'set-cookie'),
      content: {
        size: raw.responseBase64
          ? Math.ceil(((raw.responseBody?.length || 0) * 3) / 4)
          : (raw.responseBody?.length || raw.encodedDataLength || 0),
        mimeType: response.mimeType || '',
        text: raw.responseBody || '',
        encoding: raw.responseBase64 ? 'base64' : undefined,
      },
      redirectURL,
      headersSize: -1,
      bodySize: raw.encodedDataLength ?? -1,
      _transferSize: raw.encodedDataLength ?? 0,
      _error: raw.error || undefined,
    },
    cache: {},
    timings: {
      blocked,
      dns,
      ssl,
      connect,
      send,
      wait,
      receive,
    },
    serverIPAddress: response.remoteIPAddress || '',
    pageref: 'page_1',
    _resourceType: raw.resourceType || '',
    _initiator: raw.initiator || {},
  }
}

function assembleHar(collectedEntries) {
  return {
    log: {
      version: '1.2',
      creator: { name: 'Analysor Chrome Extension', version: '1.0.0' },
      browser: {
        name: 'Chrome',
        version: typeof navigator !== 'undefined' ? navigator.userAgent?.match(/Chrome\/(\S+)/)?.[1] || '' : '',
      },
      pages: [
        {
          id: 'page_1',
          title: 'Analysor Capture',
          startedDateTime: new Date(startTime || Date.now()).toISOString(),
          pageTimings: { onLoad: -1, onContentLoad: -1 },
        },
      ],
      entries: collectedEntries.map(buildHarEntry).filter(Boolean),
    },
  }
}

function assembleExtJson(collectedEntries) {
  let tabUrl = ''
  try {
    if (collectedEntries.length > 0 && collectedEntries[0].url) {
      tabUrl = new URL(collectedEntries[0].url).origin
    }
  } catch {
    tabUrl = collectedEntries[0]?.url || ''
  }

  return {
    analysor: {
      version: '1.0.0',
      format: 'extension-capture',
      exportedAt: new Date().toISOString(),
      browser: {
        name: 'Chrome',
        version: typeof navigator !== 'undefined' ? navigator.userAgent?.match(/Chrome\/(\S+)/)?.[1] || '' : '',
      },
      extensionVersion: '1.0.0',
    },
    capture: {
      startTime: startTime || Date.now(),
      tabUrl,
      tabTitle: 'Analysor Capture',
      pages: [
        {
          id: 'page_1',
          title: 'Analysor Capture',
          startedAt: startTime || Date.now(),
        },
      ],
    },
    entries: collectedEntries.map((raw) => ({
      requestId: raw.requestId || '',
      startedAt: raw.startedAt || Date.now(),
      cdpTimestamp: raw.cdpTimestamp || 0,
      endTimestamp: raw.endTimestamp || 0,
      method: raw.method || 'GET',
      url: raw.url || '',
      headers: raw.headers || {},
      postData: raw.postData || null,
      initiator: raw.initiator || null,
      resourceType: raw.resourceType || '',
      response: raw.response || null,
      encodedDataLength: raw.encodedDataLength || 0,
      responseBody: raw.responseBody || '',
      responseBase64: raw.responseBase64 || false,
      error: raw.error || null,
    })),
  }
}

const UNFINISHED_ERROR = 'unfinished: still loading when the recording stopped'

function pickResponse(response) {
  return {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    mimeType: response.mimeType,
    protocol: response.protocol,
    remoteIPAddress: response.remoteIPAddress,
    timing: response.timing,
  }
}

/** Finished entries plus the requests that were still loading at `stoppedAt`, marked as unfinished */
function collectEntries(stoppedAt) {
  const pending = [...requestMap.values()].map((req) => {
    // Already loaded, only its body was still being read
    if (req.endTimestamp) return req
    const elapsedSeconds = Math.max(0, stoppedAt - req.startedAt) / 1000
    return { ...req, endTimestamp: req.cdpTimestamp + elapsedSeconds, error: UNFINISHED_ERROR }
  })
  return [...entries, ...pending]
}

const DEFAULT_EXPORT_FORMAT = 'har'

async function getExportFormat() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      const result = await chrome.storage.local.get('exportFormat')
      return result.exportFormat || DEFAULT_EXPORT_FORMAT
    }
    return DEFAULT_EXPORT_FORMAT
  } catch {
    return DEFAULT_EXPORT_FORMAT
  }
}

async function setExportFormat(format) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ exportFormat: format })
  }
}

async function startRecording(tabId) {
  if (recording) return
  targetTabId = tabId
  entries = []
  requestMap = new Map()
  startTime = Date.now()
  recording = true

  try {
    await chrome.debugger.attach({ tabId }, '1.3')
    await chrome.debugger.sendCommand({ tabId }, 'Network.enable', {
      maxTotalBufferSize: 100 * 1024 * 1024,
      maxResourceBufferSize: 10 * 1024 * 1024,
    })

    chrome.action.setBadgeText({ text: 'REC', tabId })
    chrome.action.setBadgeBackgroundColor({ color: '#EF4444', tabId })
  } catch (err) {
    recording = false
    targetTabId = null
    throw err
  }
}

async function stopRecording() {
  if (!recording) return
  recording = false
  const stoppedAt = Date.now()

  const tabIdToDetach = targetTabId
  targetTabId = null

  if (tabIdToDetach) {
    try {
      chrome.action.setBadgeText({ text: '', tabId: tabIdToDetach })
      await chrome.debugger.detach({ tabId: tabIdToDetach })
    } catch {
      // Ignored if already detached
    }
  }

  const format = await getExportFormat()
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
  const collected = collectEntries(stoppedAt)

  if (format === 'har' || format === 'both') {
    const har = assembleHar(collected)
    const jsonStr = JSON.stringify(har, null, 2)
    const url = jsonToDataUrl(jsonStr)
    const filename = `analysor-capture-${timestamp}.har`

    chrome.downloads.download({
      url,
      filename,
      saveAs: false,
    })
  }

  if (format === 'json' || format === 'both') {
    const extJson = assembleExtJson(collected)
    const jsonStr = JSON.stringify(extJson, null, 2)
    const url = jsonToDataUrl(jsonStr)
    const filename = `analysor-capture-${timestamp}.analysor.json`

    chrome.downloads.download({
      url,
      filename,
      saveAs: false,
    })
  }

  entries = []
  requestMap = new Map()
}

function cancelRecording() {
  recording = false
  if (targetTabId) {
    try {
      chrome.action.setBadgeText({ text: '', tabId: targetTabId })
      chrome.debugger.detach({ tabId: targetTabId })
    } catch {
      // Ignored
    }
  }
  targetTabId = null
  entries = []
  requestMap = new Map()
}

// Listen to CDP events and runtime messages
if (typeof chrome !== 'undefined' && chrome.debugger) {
  chrome.debugger.onEvent.addListener(async (source, method, params) => {
    if (source.tabId !== targetTabId || !recording) return

    switch (method) {
      case 'Network.requestWillBeSent': {
        const { requestId, request, timestamp, wallTime, initiator, type, redirectResponse } = params

        // A redirect reuses the requestId, so finish the previous hop before it is replaced
        const previousHop = redirectResponse && requestMap.get(requestId)
        if (previousHop) {
          previousHop.response = pickResponse(redirectResponse)
          previousHop.encodedDataLength = redirectResponse.encodedDataLength
          previousHop.endTimestamp = timestamp
          entries.push(previousHop)
        }

        requestMap.set(requestId, {
          requestId,
          startedAt: wallTime ? wallTime * 1000 : Date.now(),
          cdpTimestamp: timestamp,
          method: request.method,
          url: request.url,
          headers: request.headers,
          postData: request.postData,
          initiator,
          resourceType: type,
        })
        chrome.action.setBadgeText({ text: String(requestMap.size), tabId: targetTabId })
        break
      }

      case 'Network.responseReceived': {
        const { requestId, response } = params
        const req = requestMap.get(requestId)
        if (req) {
          req.response = pickResponse(response)
        }
        break
      }

      case 'Network.loadingFinished': {
        const { requestId, timestamp, encodedDataLength } = params
        const req = requestMap.get(requestId)
        if (req) {
          req.encodedDataLength = encodedDataLength
          req.endTimestamp = timestamp

          // Try getting response body if resource is small enough
          if (targetTabId) {
            try {
              const bodyRes = await chrome.debugger.sendCommand(
                { tabId: targetTabId },
                'Network.getResponseBody',
                { requestId },
              )
              if (bodyRes && typeof bodyRes.body === 'string') {
                req.responseBody = bodyRes.body
                req.responseBase64 = bodyRes.base64Encoded
              }
            } catch {
              // Body may be empty or unavailable
            }
          }

          // The recording can stop while the body is read, and its export then has this request already
          if (requestMap.get(requestId) === req) {
            entries.push(req)
            requestMap.delete(requestId)
          }
        }
        break
      }

      case 'Network.loadingFailed': {
        const { requestId, errorText, timestamp } = params
        const req = requestMap.get(requestId)
        if (req) {
          req.error = errorText
          req.endTimestamp = timestamp
          entries.push(req)
          requestMap.delete(requestId)
        }
        break
      }
    }
  })

  // Auto stop when tab closes
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (tabId === targetTabId && recording) {
      stopRecording()
    }
  })

  // Handle manual debugger detach
  chrome.debugger.onDetach.addListener((source) => {
    if (source.tabId === targetTabId && recording) {
      recording = false
      const stoppedAt = Date.now()
      if (entries.length > 0 || requestMap.size > 0) {
        getExportFormat().then((format) => {
          const timestamp = Date.now()
          const collected = collectEntries(stoppedAt)
          if (format === 'har' || format === 'both') {
            const har = assembleHar(collected)
            const url = jsonToDataUrl(JSON.stringify(har, null, 2))
            chrome.downloads.download({
              url,
              filename: `analysor-capture-${timestamp}.har`,
              saveAs: false,
            })
          }
          if (format === 'json' || format === 'both') {
            const extJson = assembleExtJson(collected)
            const url = jsonToDataUrl(JSON.stringify(extJson, null, 2))
            chrome.downloads.download({
              url,
              filename: `analysor-capture-${timestamp}.analysor.json`,
              saveAs: false,
            })
          }
          cancelRecording()
        }).catch(() => cancelRecording())
      } else {
        cancelRecording()
      }
    }
  })

  // Message handler for popup and devtools
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    switch (msg.action) {
      case 'startRecording':
        startRecording(msg.tabId)
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: err.message }))
        return true

      case 'stopRecording':
        stopRecording()
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: err.message }))
        return true

      case 'cancelRecording':
        cancelRecording()
        sendResponse({ ok: true })
        break

      case 'getState': {
        const totalBytes = entries.reduce((acc, e) => acc + (e.encodedDataLength || 0), 0)
        sendResponse({
          recording,
          requestCount: entries.length,
          transferSize: formatBytes(totalBytes),
        })
        break
      }

      case 'getExportFormat':
        getExportFormat()
          .then((format) => sendResponse({ format }))
          .catch(() => sendResponse({ format: DEFAULT_EXPORT_FORMAT }))
        return true

      case 'setExportFormat':
        setExportFormat(msg.format)
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: err.message }))
        return true

      case 'downloadHar': {
        const url = jsonToDataUrl(msg.data)
        chrome.downloads.download({
          url,
          filename: msg.filename || `analysor-devtools-${Date.now()}.har`,
          saveAs: false,
        })
        sendResponse({ ok: true })
        break
      }

      case 'downloadExtJson': {
        const url = jsonToDataUrl(msg.data)
        chrome.downloads.download({
          url,
          filename: msg.filename || `analysor-devtools-${Date.now()}.analysor.json`,
          saveAs: false,
        })
        sendResponse({ ok: true })
        break
      }
    }
  })
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    formatBytes,
    parseQueryString,
    jsonToDataUrl,
    parseCookiesFromHeaders,
    buildHarEntry,
    assembleHar,
    assembleExtJson,
    DEFAULT_EXPORT_FORMAT,
    getExportFormat,
    setExportFormat,
  }
}
