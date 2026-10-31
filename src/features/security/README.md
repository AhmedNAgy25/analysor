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
| `lib/scanner.ts` | Inspects NormalizedEntry[] for sensitive data in headers, cookies, query params, request payloads, and response bodies | `scanHarForSecrets(entries): SecurityAuditResult` |
| `lib/redactor.ts` | Deep-clones and redacts HarDoc with [REDACTED] (headers, cookies, params, request bodies, response bodies) | `redactHarDoc(doc): HarDoc` |
| `lib/patterns.ts` | Regex patterns + sensitive header/param/response-key matchers | `containsSecret()`, `isSensitiveHeader()`, `isSensitiveParam()`, `isResponseSecretKey()`, `textContainsSecret()`, `redactSecretsInText()`, `isAlreadyRedacted()`, `JWT_REGEX`, `SECRET_REGEXES`, `SENSITIVE_HEADER_EXACT`, `SENSITIVE_PARAM_NAMES` |
| `lib/types.ts` | Finding and audit result interfaces | `SecurityFinding`, `SecurityAuditResult` |
| `lib/index.ts` | Barrel re-export | All of the above |

### Response Bodies
- **Scanning** (`scanner.ts`): text response bodies are also scanned (base64 bodies are skipped). A finding with location `Response Body` is raised when a JSON body has a string value under a credential key (`isResponseSecretKey`) or any string matching a known secret pattern, or, for non-JSON text, when `textContainsSecret()` matches.
- **Response key list** (`isResponseSecretKey`): deliberately strict, compared without case, `_` or `-`: `token`, `access_token`, `refresh_token`, `id_token`, `auth_token`, `session_token`, `bearer_token`, `jwt`, `api_key`, `client_secret`, `secret`, `secret_key`, `password`, `private_key`. Ordinary fields such as `author` or `keywords` are not flagged.
- **Value patterns** (`textContainsSecret`, `redactSecretsInText`): `SECRET_REGEXES` plus a JWT-anywhere pattern. `redactSecretsInText` replaces every match in free text with `[REDACTED]`.
- **Redaction** (`redactor.ts`): known secret values are redacted anywhere in request and response bodies; response-body credential keys are redacted using the strict key list. `redactHarDoc` backs the UI's "Redact In-Place" and "Download Sanitized Copy" actions; the CLI has no sanitize command.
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
