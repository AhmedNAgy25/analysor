# Ingest Feature

The Ingest feature handles loading, decompressing, parsing, validating, persisting, and exporting HTTP Archives (HAR).

## Boundaries & Responsibilities

- **Parsing & Normalization**: `lib/har.ts` converts raw HAR JSON into `NormalizedHar` and `NormalizedEntry`.
- **Background Worker**: `lib/parseWorker.ts` and `lib/parseClient.ts` parse large HAR payloads in a Web Worker to keep the UI thread responsive.
- **Decompression**: `lib/decompress.ts` handles streaming decompression for `.har.gz`, `.gz`, and `.zip` archives with safety bounds.
- **Limits**: `lib/limits.ts` enforces `MAX_HAR_BYTES` and `MAX_HAR_ENTRIES`.
- **Storage**: `lib/storage.ts` manages persistence in browser IndexedDB (`har_visualizer_db`).
- **Diagnostics**: `lib/diagnostics.ts` collects system memory and storage telemetry for debugging.
- **State Management**: `state/fileSlice.ts` manages file loading, active selection, and storage hydration.
- **UI Components**:
  - `UploadButton.tsx`: Quick file selector button.
  - `StorageManagerModal.tsx`: Archive management and quota interface.
  - `DevToolsModal.tsx`: Real-time system diagnostics interface.
