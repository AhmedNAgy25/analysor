# Feature: What's New

## What Is It
A dialog with the release notes. It opens once after an update, and any time from the header or the command palette.

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["CHANGELOG.md<br/>(bundled at build time)"] --> B["parseReleases()"]
    B --> C["unseenReleases(lastSeenVersion)"]
    C --> D["useWhatsNew()"]
    D --> E["WhatsNewModal"]
    D -->|"records the version"| F["preferences (localStorage)"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/releaseNotes.ts` | Turns the changelog into releases and picks the unread ones | `parseReleases()`, `unseenReleases()`, `parseInline()` |
| `hooks/useWhatsNew.ts` | Decides when the dialog opens | `useWhatsNew()` |
| `components/WhatsNewModal.tsx` | The dialog | `WhatsNewModal` |

## How to Use

### Public API (via `index.ts`)
```ts
import { WhatsNewModal, useWhatsNew } from '@/features/whats-new'
```

### UI Routes / Commands
- **Web GUI**: sparkle button in the header, or "What's New in Analysor" in the command palette (Cmd+K)

## Constraints
- Nothing is fetched: the notes come from the changelog the build was made with.
- Someone new sees the tour, not this dialog.
- Notes are rendered as text, never as HTML.
