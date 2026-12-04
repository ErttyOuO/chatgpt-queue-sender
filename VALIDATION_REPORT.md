# Validation Report — v0.9.12

Validation date: 2026-12-04 (Asia/Taipei).

## Result

The final `npm run verify` completed with exit code **0** after all release changes were in place. The generation-state regression suite passed **20/20** cases and the DOM integration suite passed **11/11** scenarios. Both the staged extension and the actual XPI passed Mozilla addons-linter with **0 errors, 0 notices, and 6 warnings**.

The automated cases and independent code review found no remaining release-blocking defect in the reviewed changes. This is not a claim that every live ChatGPT or Firefox state is bug-free. No real ChatGPT messages were sent and no live Firefox installation test or Mozilla submission was performed during this validation.

## Scope and fixes

The reported problems were premature queue submission while ChatGPT still showed thinking/tool activity, and generation timers spanning multiple user messages.

- Recognize the provided `data-response-starting` activity marker even with hashed CSS classes and `aria-live="off"`.
- Separate live activity from expanded historical tool details.
- Require completion evidence belonging to the latest response segment. An enabled Send button or 12 seconds of quiet text does not unlock the queue.
- Track each generation by user-message identity, with protection against virtualized history and stable rerenders.
- Check the full assistant content fingerprint, including changes after character 260.
- Recheck conversation identity, response state, and composer contents after insertion and immediately before ordinary or scheduled submission.
- Preserve manual drafts and show a distinct waiting-for-completion state when actual work cannot be confirmed.

Independent regression review found two additional problems before release; both were fixed and reproduced in tests:

1. With the previous user message already virtualized out, a previous assistant UI change could falsely complete a new submission. Submission snapshots now keep the DOM click guard separate from the monitor's known-user baseline, and preserve both through storage.
2. Editing a previously observed earlier question could be mistaken for scrolling into history, leaving the new branch stuck. A new identity at a known earlier turn position now starts a new cycle, while known or previously unseen older history remains conservative.

The release also refreshes runtime staging on every `npm run build:xpi`, checks manifest/package/lockfile version consistency, and uses the installed manifest version in exported Markdown headers.

## Final automated verification

| Gate | Observed result |
| --- | --- |
| `npm run check` | Passed: JavaScript syntax, static/manifest/version checks, and i18n checks |
| `npm run test:unit` | Passed: all pure simulations, export integration, handoff integration, and generation-state regressions |
| `test:generation-state` within the final run | 20/20 passed |
| `npm run test:dom` | 11/11 passed |
| `npm run build:xpi` within `lint:amo` | Created v0.9.12 from freshly staged runtime files |
| Mozilla addons-linter on `dist/extension` | 0 errors, 0 notices, 6 warnings |
| Mozilla addons-linter on the generated XPI | 0 errors, 0 notices, 6 warnings |
| Independent archive/source/staging comparison | All 29 files matched byte-for-byte; ZIP CRC passed |

The unit suite includes background leases, conversation isolation, archive selection/downloads, structured and React attachment handling, saved-prompt persistence and storage-failure protection, bilingual UI, composer safety, scheduled-send background/content/manager behavior, direct downloads, recent files, dictation, generation timers/images, Markdown export, and handoff.

The storage-safety test deliberately logs simulated Firefox storage-read failures. Its assertions passed: existing prompts survived and those simulated failures did not allow destructive writes.

### Generation-state regression coverage

The 20 cases cover current and global response-starting markers, enabled Send controls during work, expanded history, retained historical markers, live headers beside Copy controls, unchanged DOM counts across new users, full-content fingerprints, quiet incomplete responses, post-insertion busy races in both send paths, earlier commentary Copy controls, known versus unknown assistant ownership after user unmounting, and previous-response UI changes.

They also cover the new known-user baseline through persistence, a complete ordinary send after user virtualization, compatibility with older count-based and identity-based snapshots, an edited earlier branch finishing normally, and scrolling to previously unseen earlier history without replacing the active cycle.

### DOM integration scenarios

All of the following passed in the final run:

1. Sequential queued messages.
2. Adding a message during an active run.
3. Stopping before submission.
4. Manual draft protection.
5. Reload recovery without duplicate submission.
6. Manual completion notification.
7. Conversation isolation.
8. Continued tool work after Send reappears.
9. Queue button placement beside the composer plus button after image upload.
10. Long-press scheduled-send panel and unified manager.
11. Background-triggered scheduled submission.

## Review of the six linter warnings

All six warnings are `UNSAFE_VAR_ASSIGNMENT` for `innerHTML`. Each reported assignment was inspected; these sites were not introduced or changed by this release.

| Location | Reviewed input |
| --- | --- |
| `content.js`: schedule panel, queue button, preview bar, manager | Fixed extension templates with bundled Chinese/English labels. The reported assignments do not interpolate user messages or page-derived HTML. |
| `export/direct-download.js`: download icon | One of four fixed SVG strings selected by state; filename/error text is assigned through attributes rather than inserted into the SVG markup. |
| `export/recent-files.js`: download status icon | Fixed SVG selected by a fixed download state; error messages are assigned to `title`. |

No unsafe untrusted-input path was identified at these six sites. The warnings remain visible and are not suppressed; this report does not describe the lint result as warning-free.

## Verified XPI

- File: `C:\Users\luo\Desktop\程式碼\chatgpt-queue-sender-firefox-v0.9.12-amo.xpi`
- Version: **0.9.12**
- Size: **554,557 bytes**
- File entries: **29**
- SHA-256: `9ce2765b9c7c6296c67cf969192c0b4348e50a121c28934322daf44d2bb6dfcc`
- Root-level `manifest.json`: present.
- ZIP entry paths: explicit POSIX separators; raw backslash paths: 0.
- ZIP CRC: passed.
- Every archived file matched both current source and staging byte-for-byte.
- Gecko extension ID remains `chatgpt-queue-sender@local.dev`.
- No permissions or host permissions were added.

This is an **unsigned AMO submission package**, not a Mozilla-signed store build. It has not been uploaded to AMO. See [BUILD.md](./BUILD.md) for temporary loading from source and the distinction between building and signing.

## Environment

Validation ran against the Windows working copy with:

- Node.js **v22.18.0**
- npm **11.21.2**
- Python **3.12.6**

## Live Firefox checks still required for real-page confirmation

After reloading the extension and the ChatGPT tab:

1. Queue a message while thinking/tool activity is visible and the native Send button is already enabled. Confirm the queued message waits until the current final answer is complete.
2. Send several separate messages and confirm each new user message starts a new timer, while ordinary rerenders and scrolling through history do not.
3. Let a tool task remain quiet for more than 12 seconds; confirm it does not trigger a queued send.
4. Edit an earlier question to create a new branch, then let it complete and confirm the queue can proceed.
5. Reload while an already-submitted item is awaiting its response and confirm it resumes without sending that item again.

The automated suite uses supplied DOM structures and simulated browser APIs. It cannot establish compatibility with every future ChatGPT UI experiment or measure actual Mozilla review/signing behavior.
