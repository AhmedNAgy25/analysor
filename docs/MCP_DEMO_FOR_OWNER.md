# MCP Demo for Owner — What We Built (Meet-in-5-min)

> **Goal:** Show owner the 7.8 → 9.2 upgrade is live, tested, and shippable.

---

## 1. Before / After — 30 sec pitch

| Before (7.8) | After (9.2) | File |
|---|---|---|
| `src/mcp/server.ts` **646 LOC monolith** violates <250 SRP | **`46 LOC` registry + 10 modules `src/mcp/tools/*.ts` (58-99 LOC each)** | `src/mcp/server.ts:1`, `src/mcp/tools/roi.ts:1` |
| No error codes — `"Failed to get summary: ..."` | **`ARCHIVE_NOT_FOUND:`, `HAR_INVALID:`, `ENTRY_NOT_FOUND:`, `PORT_IN_USE:`** + `DEBUG=analysor` log | `src/mcp/lib/errors.ts:1`, `src/mcp/lib/logger.ts:1` |
| Storage race — 2 concurrent imports could lose one | **File lock `.index.json.lock` (pid+stale 5s), re-entrant, atomic `withIndexLock`** | `src/cli/storage.ts:48` |
| ROI hardcoded weights 0.4/0.25... | **Custom `weights` + `thresholds` params, defaults unchanged** | `src/lib/roi.ts:58`, `src/mcp/tools/roi.ts:14` |
| Misses `ghp_`, `sk-proj`, `AKIA` | **8 `SECRET_REGEXES`, `containsSecret()`, scanner now catches body/query without keyword** | `src/lib/security/patterns.ts:48`, `src/lib/security/scanner.ts:5` |
| `open_in_ui` always “Launched” even if port busy | **Pre-checks port, returns `PORT_IN_USE` with fix hint** | `src/mcp/tools/ui.ts:1` |
| 2 smoke tests only | **112 vitest + `mcp-upgrade.test.ts` (17 new) + edge tests** | `tests/unit/mcp-upgrade.test.ts:1` |

---

## 2. Live Demo Script (copy-paste, ~3 min)

### A. Show the refactor (SRP)
```bash
wc -l src/mcp/server.ts src/mcp/tools/*.ts
# → server 46, each tool <100 vs old 646
npx tsc -p tsconfig.cli.json --noEmit && echo "✓ TSC still green"
```

### B. Error codes (ask owner: “what if file missing?”)
```bash
npx tsx bin/mcp.ts < tools-call
# In another terminal, use MCP inspector or run:
node tests/mcp-smoke.ts
# Show output now includes:
# ARCHIVE_NOT_FOUND: Failed to get summary: ARCHIVE_NOT_FOUND: Archive 'nope.har' ...
# ENTRY_NOT_FOUND: Entry index 9999 not found ...
```

Live one-liner:
```bash
node -e "import('./src/mcp/lib/errors.js').then(m=>console.log(m.classifyAndFormat(new Error('Archive not found: x'),'Failed')))"
# → ARCHIVE_NOT_FOUND: Failed: Archive not found: x
```

### C. ROI tuning (owner cares about performance)
```bash
# Default
npx tsx bin/analysor.ts roi sample-hars/nezuko-system.vercel.app-base.har --top 2

# Via MCP with custom weights (payload-heavy API):
# tools/call get_roi_analysis { archive: "sample-hars/...", topN:2, weights:{payload:0.6,duration:0.1} }
# → score differs证明 tunable
npx tsx tests/mcp-smoke.ts   # still passes
```

### D. Security — new secret catch
```bash
npx vitest run tests/unit/mcp-upgrade.test.ts --reporter=verbose | grep -A2 SECRET
# Shows ghp_, gho_, sk-proj, AKIA now detected even if param name is `foo`
```

Demo query that now flags (before it missed):
```
GET https://ex.com/?foo=ghp_abc123...
→ security_scan totalFindings >0 (Query Parameter)
```

### E. Port safety
```bash
# Occupy port, then call open_in_ui
node -e "import('node:net').then(m=>{const s=m.createServer(); s.listen(5255,()=>{console.log('holding 5255')})})" &
# then MCP: open_in_ui {port:5255} → PORT_IN_USE error (before it falsely said Launched)
```

### F. Tests prove it’s safe
```bash
npx vitest run --reporter=verbose | tail -20
# → 112 passed

npx tsx tests/mcp-smoke.ts
# → All 11 MCP tools passed

npx tsx tests/mcp-full-qa.ts
# → 12/12 QA passed

npx tsx tests/cli-smoke.ts
# → 7/7 CLI passed
```

---

## 3. What to say to owner (60 sec)

> “We took the 7.8 audit you approved and shipped all P0-P2 fixes in one branch, no breaking changes. Server went from 646-line monolith to modular 10 files, each under 100 lines, so future merges are clean. We added error codes so the AI can branch on `ARCHIVE_NOT_FOUND` vs `HAR_INVALID`, added file locking so parallel imports don’t lose data, made ROI tunable for payload-heavy APIs, extended secret detection to GitHub/OpenAI/AWS prefixes, and fixed the port-busy false-positive. All 112 tests pass, smoke and full QA green, TSC clean. Ready to merge.”

---

## 4. Files to show in meeting (open these)

1. `docs/MCP_AUDIT_HANDOFF.md:1` — original audit (7.8)
2. `src/mcp/server.ts:1` — now 46 lines (was 646)
3. `src/mcp/tools/` — 10 tool files
4. `src/cli/storage.ts:48` — lock logic
5. `src/lib/security/patterns.ts:48` — SECRET_REGEXES
6. `tests/unit/mcp-upgrade.test.ts:1` — 17 new tests

---

## 5. Next step — 1 click

- `git diff --stat` to show ~825 lines modular + tests
- `npm run verify:all` (if time) or the 3 commands above
- Merge → bump version to `1.1.0` if owner wants

*No action needed from owner — just approval to merge.*
