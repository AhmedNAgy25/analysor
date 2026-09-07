# Shell Feature

The Shell feature hosts top-level application navigation, frame chrome, modal orchestrations, global routing, and keyboard shortcuts.

## Boundaries & Responsibilities

- **Application Layout**:
  - `Header.tsx`: Application title, actions, and open file tabs.
  - `HeaderActions.tsx`: Theme toggling, security badge, storage stats, and command triggers.
  - `FileTabs.tsx`: Multi-file tabs with comparison selection.
  - `Tabs.tsx`: Primary view tabs (`Summary`, `Requests`, `Waterfall`, `Diff`).
  - `StatusBar.tsx`: Bottom status readout with capture statistics.
  - `DropZone.tsx`: Full-screen drag-and-drop overlay for HAR imports.
- **Global Modals**:
  - `CommandPalette.tsx`: `Cmd+K` / `Ctrl+K` quick switcher and command launcher.
  - `KeyboardShortcutsModal.tsx`: Shortcut cheatsheet (`?`).
  - `TourModal.tsx`: First-time user welcome onboarding modal.
- **Global Hooks**:
  - `useAutoLoad.ts`: Auto-loads captures specified via query parameter or stored defaults.
  - `useHashRouter.ts`: Synchronizes active tab with browser URL hash (`#/summary`, etc.).
  - `useKeyboardShortcuts.ts`: Global keyboard listeners for hotkeys.
- **State Management**:
  - `state/uiSlice.ts`: Manages active view tab, column visibility preferences, column widths, and tour completion state.
