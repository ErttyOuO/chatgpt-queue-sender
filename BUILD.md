# Build

## Local test

1. Open Firefox.
2. Go to `about:debugging#/runtime/this-firefox`.
3. Click `Load Temporary Add-on`.
4. Select `manifest.json` from this folder.
5. Open or refresh `https://chatgpt.com/`.
6. Test the queue button beside `+`, the toolbar popup, the desktop-only `匯出與轉移` button, and the saved custom prompt actions.

## Automated checks

```bash
npm ci
npm run verify
```

`npm ci` installs the exact versions recorded in `package-lock.json`: `jsdom 26.1.0` and Mozilla `addons-linter 10.8.0`. `npm run verify` runs syntax/static checks, all simulation suites including jsdom, stages the current runtime files, builds the XPI with POSIX ZIP entry names, and lints both the staged extension and the actual XPI archive. The source archive must not include `node_modules` or `dist`.

## Create AMO XPI

Run from inside this folder:

```bash
npm run build:xpi
```

This first refreshes `dist/extension` from the current source with `prepare:lint`, then runs `scripts/build-xpi.py` to package that fresh directory and verify the raw ZIP entry names before replacing the output. Existing staging contents are never reused by `npm run build:xpi`. Run `npm run lint:amo` to build and lint both the staged files and the actual XPI, or `npm run verify` to include all regression tests. **Do not use PowerShell `Compress-Archive` for an XPI on Windows**: it can write backslashes into the ZIP central/local file-name fields even when common ZIP viewers display normalized `/` paths. Firefox rejects those entries. The Python builder writes explicit POSIX `/` separators and fails closed if any unsafe path is found.

The XPI archive root must directly contain `manifest.json`; do not zip the parent folder itself. Documentation, tests, `package.json`, `package-lock.json`, and `node_modules` are not required in the AMO package. The generated XPI is an unsigned AMO submission package: standard Firefox release builds require Mozilla signing before installing an XPI. For immediate local testing, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select this project's `manifest.json`.

## Create source ZIP

Run from the parent folder. Keep the project folder as the archive's top-level directory, and exclude development or temporary folders:

```bash
zip -X -r chatgpt-queue-sender-firefox-v0.9.12-source.zip \
  chatgpt-queue-sender \
  -x '*/.git/*' '*/node_modules/*' '*/dist/*' '*/.tmp.driveupload/*' '*/.tmp.drivedownload/*'
```

The source ZIP retains the manifest, runtime code, popup, locales, documentation, tests, and package metadata. It intentionally omits `.git`, `node_modules`, generated `dist`, and temporary Drive staging folders.

## Permission design

Required permissions:

```json
"permissions": ["storage", "alarms", "notifications"]
```

- `storage` persists conversation-scoped queues, reusable prompts, and one-time scheduled tasks.
- `alarms` creates absolute one-shot wakeups for scheduled sends.
- `notifications` reports scheduled-send trigger/success/failure. Ordinary response-completion notifications remain user-configurable in the popup.

Markdown and ZIP archive generation still use local `Blob` objects and the existing background attachment channel. v0.8.9+ additionally requests Firefox `downloads` permission for the user-clicked direct-download button shown beside ChatGPT-provided file citations. The background script first resolves an allowed ChatGPT/OpenAI/oaiusercontent URL, then passes only that selected file to Firefox `downloads.download()`.

Required host permissions cover the two supported ChatGPT pages plus OpenAI-controlled attachment hosts:

```json
"host_permissions": [
  "https://chatgpt.com/*",
  "https://*.chatgpt.com/*",
  "https://chat.openai.com/*",
  "https://openai.com/*",
  "https://*.openai.com/*",
  "https://oaiusercontent.com/*",
  "https://*.oaiusercontent.com/*"
]
```

AMO data collection declaration remains:

```json
"data_collection_permissions": {
  "required": ["none"]
}
```
