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
  - `CommandPalette.tsx` (with `CommandItemRow.tsx`): `Cmd+K` / `Ctrl+K` quick switcher and command launcher.
  - `KeyboardShortcutsModal.tsx`: Shortcut cheatsheet (`?`).
  - `TourModal.tsx`: First-time user welcome onboarding modal.
- **Global Hooks**:
  - `useAutoLoad.ts`: `useAutoLoadArchive()` opens the archive named by `?archive=` (or `?file=`) once storage is hydrated. It selects an already-loaded archive, otherwise calls `loadArchiveFromBackend`, which reads the stored copy without re-uploading it, so following a link never creates a duplicate archive.
  - `useHashRouter.ts`: Synchronizes active tab with browser URL hash (`#/summary`, `#/requests`, `#/waterfall`, `#/diff`). Re-exports `tabFromHash` and `hashFromTab`.
  - `useKeyboardShortcuts.ts`: Global keyboard listeners for hotkeys.
  - `useCommandItems.ts`: Builds the command list shown by `CommandPalette` (`CommandItem`). Not re-exported from the barrel.
- **Tab Hash Helpers** (`lib/tabHash.ts`, browser-only; excluded from `tsconfig.cli.json`):
  - `tabFromHash(hash?)`: tab named by a hash such as `#/requests`, or `null`.
  - `hashFromTab(tab)`: the hash for a tab.
  - `initialTab(savedTab, hash?)`: a tab in the URL hash the app was opened with wins over the tab saved from the last visit; with no hash, the saved tab is restored. The launch hash is captured at module load, before the router rewrites the URL. Used by `uiSlice.initPreferences()`.
  - Example: `?archive=<id>#/requests` opens that archive on the Requests tab.
- **State Management**:
  - `state/uiSlice.ts`: Manages active view tab, column visibility preferences, column widths, and tour completion state.
