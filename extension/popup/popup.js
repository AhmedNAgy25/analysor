// Analysor Chrome Extension — Popup Controller

const statusPill = document.getElementById('status-pill')
const statusText = document.getElementById('status-text')
const reqCount = document.getElementById('req-count')
const sizeCount = document.getElementById('size-count')
const activeUrl = document.getElementById('active-url')

const btnStart = document.getElementById('btn-start')
const btnStop = document.getElementById('btn-stop')
const btnCancel = document.getElementById('btn-cancel')

const fmtButtons = document.querySelectorAll('.fmt-btn')
let currentFormat = 'har'

function updateFormatButtons(format) {
  fmtButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.format === format)
  })
}

try {
  chrome.runtime.sendMessage({ action: 'getExportFormat' }, (res) => {
    if (res?.format) {
      currentFormat = res.format
      updateFormatButtons(currentFormat)
    }
  })
} catch {
  // Ignored
}

fmtButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const format = btn.dataset.format
    if (!format) return
    currentFormat = format
    updateFormatButtons(format)
    chrome.runtime.sendMessage({ action: 'setExportFormat', format })
  })
})

let pollInterval = null

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  return tabs[0]
}

function updateUIState(recording, count = 0, size = '0 B') {
  if (recording) {
    statusPill.className = 'status-pill recording'
    statusText.textContent = 'REC'
    btnStart.classList.add('hidden')
    btnStop.classList.remove('hidden')
    btnCancel.classList.remove('hidden')
  } else {
    statusPill.className = 'status-pill idle'
    statusText.textContent = 'Idle'
    btnStart.classList.remove('hidden')
    btnStop.classList.add('hidden')
    btnCancel.classList.add('hidden')
  }
  reqCount.textContent = count
  sizeCount.textContent = size
}

async function refreshState() {
  try {
    const res = await chrome.runtime.sendMessage({ action: 'getState' })
    if (res) {
      updateUIState(res.recording, res.requestCount, res.transferSize)
    }
  } catch {
    // Ignored if background is asleep
  }
}

btnStart.addEventListener('click', async () => {
  const tab = await getActiveTab()
  if (!tab?.id) return

  activeUrl.textContent = tab.url || 'Capturing current tab...'
  btnStart.disabled = true

  try {
    const res = await chrome.runtime.sendMessage({ action: 'startRecording', tabId: tab.id })
    if (res?.ok) {
      updateUIState(true, 0, '0 B')
    } else {
      alert(`Could not start capture: ${res?.error || 'Unknown error'}`)
    }
  } finally {
    btnStart.disabled = false
  }
})

btnStop.addEventListener('click', async () => {
  btnStop.disabled = true
  try {
    await chrome.runtime.sendMessage({ action: 'stopRecording' })
    updateUIState(false)
    window.close()
  } finally {
    btnStop.disabled = false
  }
})

btnCancel.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ action: 'cancelRecording' })
  updateUIState(false)
  window.close()
})

// Initialize
getActiveTab().then((tab) => {
  if (tab?.url) {
    activeUrl.textContent = new URL(tab.url).hostname || tab.url
  }
})

refreshState()
pollInterval = setInterval(refreshState, 600)

window.addEventListener('unload', () => {
  if (pollInterval) clearInterval(pollInterval)
})
