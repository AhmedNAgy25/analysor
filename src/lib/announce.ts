export function announce(message: string): void {
  const el = document.getElementById('announcements')
  if (el) {
    el.textContent = ''
    requestAnimationFrame(() => { el.textContent = message })
  }
}
