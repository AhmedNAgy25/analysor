// Types
export type Theme = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

// Constants
const STORAGE_KEY = 'analysor-theme'

// Read stored preference, default to 'system'
export function getStoredTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  return 'system'
}

// Resolve 'system' to actual theme using prefers-color-scheme
export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return theme
}

// Apply theme class to <html> and persist
export function applyTheme(theme: Theme): void {
  const resolved = resolveTheme(theme)
  document.documentElement.classList.toggle('dark', resolved === 'dark')
  document.documentElement.classList.toggle('light', resolved === 'light')
  localStorage.setItem(STORAGE_KEY, theme)
}

// Cycle: system → light → dark → system
export function cycleTheme(current: Theme): Theme {
  if (current === 'system') return 'light'
  if (current === 'light') return 'dark'
  return 'system'
}

// Initialize on page load (call before React render)
export function initTheme(): Theme {
  const theme = getStoredTheme()
  applyTheme(theme)
  return theme
}
