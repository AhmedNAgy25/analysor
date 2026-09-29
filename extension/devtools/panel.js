// Analysor DevTools Panel Controller
let recording = false
let capturedCount = 0

const btnRecord = document.getElementById('btn-record')
const btnExport = document.getElementById('btn-export')
const btnClear = document.getElementById('btn-clear')
const statCount = document.getElementById('stat-count')
const emptyState = document.getElementById('empty-state')
const requestList = document.getElementById('request-list')
const tableRows = document.getElementById('table-rows')

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** i).toFixed(1)} ${units[i]}`
}

function handleRequestFinished(request) {
  if (!recording) return

  capturedCount++
  statCount.textContent = `${capturedCount} requests`
  btnExport.disabled = false

  emptyState.classList.add('hidden')
  requestList.classList.remove('hidden')

  const row = document.createElement('div')
  row.className = 'table-row'

  const status = request.response?.status || 0
  let statusClass = 'status-ok'
  if (status >= 400) statusClass = 'status-err'
  else if (status >= 300) statusClass = 'status-warn'

  const time = Math.round(request.time || 0)
  const size = formatBytes(request.response?.bodySize || request.response?._transferSize || 0)
  const method = request.request?.method || 'GET'
  const url = request.request?.url || ''

  // Build cells with textContent (never innerHTML): method and URL come from
  // the inspected page and may contain markup-significant characters.
  const statusCell = document.createElement('span')
  statusCell.className = statusClass
  statusCell.textContent = status ? String(status) : 'ERR'

  const methodCell = document.createElement('span')
  methodCell.textContent = method

  const urlCell = document.createElement('span')
  urlCell.className = 'col-url'
  urlCell.setAttribute('title', url)
  urlCell.textContent = url

  const timeCell = document.createElement('span')
  timeCell.textContent = `${time} ms`

  const sizeCell = document.createElement('span')
  sizeCell.textContent = size

  row.append(statusCell, methodCell, urlCell, timeCell, sizeCell)

  tableRows.appendChild(row)
  row.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

btnRecord.addEventListener('click', () => {
  if (!recording) {
    recording = true
    btnRecord.classList.add('recording')
    btnRecord.innerHTML = '<span class="record-dot"></span> Stop'
    chrome.devtools.network.onRequestFinished.addListener(handleRequestFinished)
  } else {
    recording = false
    btnRecord.classList.remove('recording')
    btnRecord.innerHTML = '<span class="record-dot"></span> Record'
    chrome.devtools.network.onRequestFinished.removeListener(handleRequestFinished)
  }
})

const exportMenu = document.getElementById('export-menu')

btnExport.addEventListener('click', (e) => {
  e.stopPropagation()
  exportMenu?.classList.toggle('hidden')
})

document.addEventListener('click', () => {
  exportMenu?.classList.add('hidden')
})

document.querySelectorAll('.export-option').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    const format = btn.dataset.format
    exportMenu?.classList.add('hidden')

    chrome.devtools.network.getHAR((harLog) => {
      const harDoc = { log: harLog }
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')

      if (format === 'har' || format === 'both') {
        const jsonStr = JSON.stringify(harDoc, null, 2)
        chrome.runtime.sendMessage({
          action: 'downloadHar',
          data: jsonStr,
          filename: `analysor-devtools-${timestamp}.har`,
        })
      }

      if (format === 'json' || format === 'both') {
        const extJson = {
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
            startTime: Date.now(),
            tabUrl: '',
            tabTitle: 'Analysor DevTools Capture',
            pages: harLog.pages || [],
          },
          harEntries: harLog.entries || [],
          entries: [],
        }
        const extJsonStr = JSON.stringify(extJson, null, 2)
        chrome.runtime.sendMessage({
          action: 'downloadExtJson',
          data: extJsonStr,
          filename: `analysor-devtools-${timestamp}.analysor.json`,
        })
      }
    })
  })
})

btnClear.addEventListener('click', () => {
  capturedCount = 0
  statCount.textContent = '0 requests'
  tableRows.innerHTML = ''
  btnExport.disabled = true
  requestList.classList.add('hidden')
  emptyState.classList.remove('hidden')
})
