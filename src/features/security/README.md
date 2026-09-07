# Feature: Security

## What Is It
Detects leaked credentials, API keys, JWTs, and sensitive tokens in loaded HAR archives. Provides a scan modal with findings breakdown and one-click redaction (privacy-safe export or in-place sanitization).

## Architecture

### Data Flow
```mermaid
flowchart LR
    A["HAR entries<br/>(from Ingest)"] --> B["scanHarForSecrets()"]
    B --> C["SecurityAuditResult<br/>(findings[])"]
    C --> D["SecurityAuditModal<br/>(UI)"]
    D -->|"User clicks Redact"| E["redactHarDoc()"]
    E --> F["Sanitized HarDoc"]
    F -->|"Download or<br/>in-place update"| G["fileSlice.sanitizeFile()"]
```

### Key Files & Functions
| File | Purpose | Key Exports |
|:---|:---|:---|
| `lib/scanner.ts` | Inspects NormalizedEntry[] for sensitive data | `scanHarForSecrets(entries): SecurityAuditResult` |
| `lib/redactor.ts` | Deep-clones and redacts HarDoc with [REDACTED] | `redactHarDoc(doc): HarDoc` |
| `lib/patterns.ts` | Regex patterns + sensitive header/param matchers | `containsSecret()`, `isSensitiveHeader()`, `isSensitiveParam()`, `JWT_REGEX`, `SECRET_REGEXES` |
| `lib/types.ts` | Finding and audit result interfaces | `SecurityFinding`, `SecurityAuditResult` |
| `lib/index.ts` | Barrel re-export | All of the above |
| `components/SecurityAuditModal.tsx` | Modal showing findings + redaction UI | `SecurityAuditModal` |
| `components/FindingsList.tsx` | Tabular findings display | `FindingsList` |
| `components/RedactionOptions.tsx` | Redaction toggle panel | `RedactionOptions` |

### Store Shape
Security does **not own a slice**. It integrates with Ingest's `fileSlice`:
- **Reads**: `securityNotice: { fileId, fileName, totalFindings } | null`
- **Actions consumed**: `dismissSecurityNotice()`, `sanitizeFile(fileId, options)`

## How to Use

### Public API (via `index.ts`)
```ts
// Domain logic — universal (works in Node CLI, MCP, browser)
import { scanHarForSecrets, redactHarDoc } from '@/features/security'
import type { SecurityFinding, SecurityAuditResult } from '@/features/security'

// UI component — browser only
import { SecurityAuditModal } from '@/features/security'
```

### UI Routes / Commands
- **Web GUI**: Auto-triggered banner on file load when findings > 0. Full modal via Header "🔒 Security" button.
- **CLI**: `analysor scan <archive> [--json]`
- **MCP**: `security_scan` tool (caps at 50 findings for context-window safety)

### Extension Points
- CLI adapter imports `scanHarForSecrets` from the barrel, formats with ANSI tables.
- MCP adapter imports same function, formats as structured JSON.
- Ingest's `fileSlice.loadFiles()` calls `scanHarForSecrets` on every loaded archive.

## Constraints
- All regex patterns MUST live in `patterns.ts` — no inline regex in scanner or redactor.
- `redactHarDoc` must be **pure** — deep-clone input, never mutate.
- `scanner.ts` must remain Node-safe (universal) for CLI/MCP consumption.
- Components < 250 LOC per AGENTS.md.
