# Analysor Chrome Extension (Manifest V3)

The Analysor Chrome Extension captures complete, authenticated HTTP/HTTPS network traffic directly from your active browser tab without third-party proxy dependencies or headless automation limitations.

---

## Installation

1. Open Google Chrome (or any Chromium browser: Edge, Brave, Arc, Opera).
2. Navigate to `chrome://extensions/`.
3. Toggle on **Developer mode** in the top-right corner.
4. Click **Load unpacked** in the top-left corner.
5. Select the `extension/` folder located in your local Analysor checkout (replace `/path/to/analysor` with its actual path):
   ```
   /path/to/analysor/extension
   ```
6. The **Analysor - Network Capture** icon will appear in your browser toolbar.

---

## Usage Modes

The extension provides two complementary interfaces:

### 1. Toolbar Popup (1-Click Capture)
*Best for fast workflows, testing authenticated user journeys, or capturing without DevTools open.*

1. Navigate to the website or application you want to benchmark (e.g. `http://localhost:3000` or production).
2. Click the **Analysor** icon in your browser toolbar.
3. Click **▶ Start Recording**.
   - A pulsing red **REC** badge with request counter appears on the extension icon.
4. Perform your user journey (click buttons, fill forms, navigate pages).
4. Choose an **Export Format** in the popup: **HAR** (default), **JSON**, or **Both**.
5. Click **■ Stop & Save**.
6. The extension assembles the capture and downloads it to your `Downloads` folder as:
   ```
   analysor-capture-YYYY-MM-DD-HH-MM-SS.har          (HAR 1.2)
   analysor-capture-YYYY-MM-DD-HH-MM-SS.analysor.json (Analysor JSON)
   ```
   depending on the selected format. **Cancel** discards the recording.

Every hop of a redirect is its own request in the capture. Requests that are still loading when you stop are exported too, with the error `unfinished: still loading when the recording stopped`.

### 2. DevTools Panel (F12)
*Best when you already have Chrome Developer Tools open.*

1. Press `F12` or right-click anywhere on the page and select **Inspect**.
2. Click on the **Analysor** tab in the top DevTools tab bar.
3. Click **Record** to begin capturing requests in real time.
4. When finished, click **Export ▾** and choose **Export as HAR (.har)**, **Export as JSON (.analysor.json)**, or **Export Both**. Files are named `analysor-devtools-<timestamp>.har` / `.analysor.json`.

---

## Importing into Analysor

Both export formats can be analyzed directly. The web UI opens a `.har` or the extension's `.analysor.json` export by drag-and-drop or the Upload button (it also accepts `.har.gz` and `.zip`). The CLI and MCP server accept `.har`, extension `.json`, `.har.gz`, and a single-capture `.zip`; extension JSON is converted to HAR on import. To convert explicitly, run `analysor convert <file>.analysor.json [out.har]`.

Import a downloaded file into your workspace using the Analysor CLI:

```bash
# Import into project storage (.analysor/archives/)
analysor import ~/Downloads/analysor-capture-*.har --tag auth-flow

# Inspect the captured requests instantly in terminal
analysor summary 2026-09-05-capture

# Hunt for 22-second bottlenecks (ROI Mode)
analysor roi 2026-09-05-capture

# Open the capture in the interactive Web GUI
analysor view 2026-09-05-capture
```
