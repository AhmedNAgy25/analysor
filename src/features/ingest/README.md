# Ingest Feature

The Ingest feature handles loading, decompressing, parsing, validating, persisting, and exporting HTTP Archives (HAR).

## Boundaries & Responsibilities

- **Parsing & Normalization**: `lib/har.ts` converts raw HAR JSON into `NormalizedHar` and `NormalizedEntry` (`normalizeHarDoc()`, `parseHar()`, `parseArchive()`).
  - `content-encoding` response headers are **kept** (only `content-length` and `transfer-encoding` are dropped) so ROI/insights can detect uncompressed responses.
  - When a HAR leaves `queryString` empty, query parameters are parsed from the URL instead.
  - Corrupt or truncated JSON fails with `"<file>" is not a valid HAR file: the JSON is incomplete or corrupted (...)`.
- **Format Detection & Conversion**: `lib/detect-format.ts` (`detectFormat()`, `detectFormatFromText()`: `har` / `extension-json` / `unknown`) and `lib/convert-extension-json.ts` (`convertExtensionJsonToHar()`) turn the Chrome extension's "Analysor JSON" export into a HAR. Not re-exported from the barrel.
- **Background Worker**: `lib/parseWorker.ts` and `lib/parseClient.ts` parse large HAR payloads in a Web Worker to keep the UI thread responsive.
- **Decompression**:
  - `lib/decompress-core.ts` is the Node-safe byte-level module shared by the browser and the CLI/MCP (no DOM APIs, see ADR 0005): `gunzipCapped()`, `unzipCapped()` (only `.har` members are inflated; `MAX_ARCHIVE_FILES` = 100), and `harTextFromBytes(bytes, displayName)`, which detects plain text, gzip or ZIP from the leading bytes (a ZIP must hold exactly one `.har`; several are refused with a message naming them; binary junk gets a clear error).
  - `lib/decompress.ts` is the browser `File` wrapper, `decompressFile()`, and re-exports `gunzipCapped`, `unzipCapped`, `MAX_ARCHIVE_FILES`, `MAX_HAR_BYTES`. In the browser a `.zip` loads every `.har` member.
- **Accepted Upload Formats**: the Web UI (`UploadButton`, `DropZone`, `fileSlice.ts`) accepts `.har`, `.json` (HAR saved as JSON or the extension's Analysor JSON), `.har.gz`, `.gz`, and `.zip`. Unsupported files in a mixed drop are skipped with a toast. CLI and MCP use `harTextFromBytes` and so accept `.har`, `.json`, `.har.gz`/`.gz`, and a `.zip` with one `.har`.
- **Limits**: `lib/limits.ts` enforces `MAX_HAR_BYTES` and `MAX_HAR_ENTRIES`.
- **Export**: `lib/export.ts` provides `exportFilteredHar()`, `exportJson()`, `exportCsv()` (and re-exports the snippet builders from `detail`).
- **Storage**: `lib/storage.ts` manages persistence in browser IndexedDB (`har_visualizer_db`).
- **Diagnostics**: `lib/diagnostics.ts` collects system memory and storage telemetry for debugging.
- **State Management**: `state/fileSlice.ts` manages file loading, active selection, and storage hydration.
- **UI Components**:
  - `UploadButton.tsx`: Quick file selector button.
  - `ArchiveListItem.tsx` and `StorageQuotaBar.tsx`: rows and quota bar inside the storage manager.
  - `devtools/`: tabs (`StoreTab`, `LocalStorageTab`, `IndexedDbTab`, `WorkerTab`) rendered by `DevToolsModal`.
  - `StorageManagerModal.tsx`: Archive management and quota interface.
  - `DevToolsModal.tsx`: Real-time system diagnostics interface.
