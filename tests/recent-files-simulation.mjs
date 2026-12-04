import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../export/recent-files.js', import.meta.url), 'utf8');

class FakeElement {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = String(tag).toUpperCase();
    this.attrs = { ...attrs };
    this.parentElement = null;
    this.children = [];
    this.dataset = {};
    this.className = '';
    this.hidden = false;
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  set innerHTML(_value) { this.children = []; }
  getClientRects() { return [{}]; }
  closest(selector) {
    if (selector.includes('#cqs-export-control') || selector.includes('#cqs-export-modal')) return null;
    if (selector.includes("[data-testid^='conversation-turn-']") || selector.includes('article') || selector.includes('[data-turn]')) {
      let node = this;
      while (node) {
        if (node.tagName === 'ARTICLE') return node;
        node = node.parentElement;
      }
    }
    return null;
  }
  querySelector(selector) {
    for (const child of this.children) {
      if (selector === "[data-cqs-recent-files-host='1']" && child.dataset.cqsRecentFilesHost === '1') return child;
      if (selector.startsWith('.') && child.className.split(/\s+/).includes(selector.slice(1))) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }
  append(...children) {
    for (const child of children) {
      child.parentElement = this;
      this.children.push(child);
    }
  }
  appendChild(child) { this.append(child); return child; }
}

const turn = new FakeElement('article');
const assistantRole = new FakeElement('div', { 'data-message-author-role': 'assistant' });
turn.append(assistantRole);
const nativeFileButton = new FakeElement('button');
turn.append(nativeFileButton);
let generation = { active: true, startedAt: 1_000, assistantSeen: false };
let collectCalls = 0;

const exportControl = new FakeElement('div');
const document = {
  readyState: 'loading',
  getElementById(id) { return id === 'cqs-export-control' ? exportControl : null; },
  createElement(tag) { return new FakeElement(tag); },
  querySelectorAll(selector) {
    if (selector === "[data-message-author-role='assistant']") return [assistantRole];
    return [];
  },
  addEventListener() {},
};

const context = {
  window: {},
  globalThis: null,
  document,
  Element: FakeElement,
  getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
  setTimeout,
  clearTimeout,
  setInterval: () => 1,
  clearInterval() {},
  MutationObserver: class { observe() {} disconnect() {} },
  console,
  Date,
  CQS_I18N: { t: (zh, en, values = {}) => String(en).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? `{${key}}`) },
};
context.globalThis = context;
context.window = context;
context.window.__CQS_QUEUE_API__ = { getGenerationStatus: () => ({ ...generation }) };
context.window.__CQS_DIRECT_DOWNLOAD__ = {
  collectCandidateButtons(root) {
    collectCalls += 1;
    assert.equal(root, turn);
    return [nativeFileButton];
  },
  isAssistantCitation() { return true; },
};

vm.runInNewContext(source, context, { filename: 'recent-files.js' });
const api = context.window.__CQS_RECENT_FILES__;
assert.ok(api, 'recent-files API missing');

assert.equal(api.fileExtension('consulting_v2.pdf'), 'pdf');
assert.equal(api.fileKind('pdf'), 'pdf');
assert.equal(api.fileAccent('pdf'), '#ff453a', 'PDF should use a red first-impression outline');
assert.equal(api.fileKind('md'), 'markdown');
assert.equal(api.fileAccent('markdown'), '#f2f2f7', 'Markdown should use a white/light first-impression outline');
assert.equal(api.fileKind('docx'), 'word');
assert.equal(api.fileAccent('word'), '#0a84ff', 'DOCX should use a blue first-impression outline');
assert.equal(api.fileKind('xlsx'), 'spreadsheet');
assert.equal(api.fileKind('zip'), 'archive');
assert.equal(api.formatExtension('notes.markdown'), 'MD', 'extension label should stay compact');
assert.equal(api.formatElapsed(0), '00:00');
assert.equal(api.formatElapsed(67_000), '01:07');
assert.equal(api.formatElapsed(3_661_000), '01:01:01');
assert.match(api.shortBaseName('this_is_a_very_very_long_report_filename_for_testing.docx'), /…/, 'long filenames should be compacted');

let collected = api.collectLatestButtons();
assert.equal(collected.buttons.length, 0, 'previous-response files must be hidden before the current assistant turn appears');
assert.equal(collectCalls, 0, 'old assistant files should not be scanned while the new response has not appeared');

generation = { active: true, startedAt: 1_000, assistantSeen: true };
collected = api.collectLatestButtons();
assert.equal(collected.buttons.length, 1, 'current assistant files should be shown during generation once the assistant turn exists');
assert.equal(collected.buttons[0], nativeFileButton);
assert.equal(collectCalls, 1);

generation = { active: false, startedAt: 0, assistantSeen: false };
collected = api.collectLatestButtons();
assert.equal(collected.buttons.length, 1, 'latest assistant files should remain visible after generation completes');

// Exercise the public refresh path so the status label and elapsed time are checked
// together as the response moves between working, waiting, and completed states.
context.Date = class extends Date { static now() { return 61_000; } };
generation = { active: true, phase: 'waiting', startedAt: 1_000, assistantSeen: false };
await api.refresh();
const activityHost = api.ensureHost();
assert.equal(activityHost.hidden, false);
assert.equal(activityHost.querySelector('.cqs-generation-timer-label').textContent, 'Waiting for response completion');
assert.equal(activityHost.querySelector('.cqs-generation-timer-time').textContent, '01:00', 'waiting must preserve the elapsed time of the current response');
assert.match(activityHost.querySelector('.cqs-generation-timer').title, /since this response started; waiting for completion confirmation/, 'the tooltip must explain what the waiting timer measures');

generation = { ...generation, phase: 'working' };
await api.refresh();
assert.equal(activityHost.querySelector('.cqs-generation-timer-label').textContent, 'Generating');
assert.equal(activityHost.querySelector('.cqs-generation-timer-time').textContent, '01:00', 'resuming work must not reset the response timer');

delete generation.phase;
await api.refresh();
assert.equal(activityHost.querySelector('.cqs-generation-timer-label').textContent, 'Generating', 'older generation status providers must retain the existing label');

context.window.__CQS_DIRECT_DOWNLOAD__.collectCandidateButtons = () => [];
generation = { active: false, phase: 'idle', startedAt: 1_000, assistantSeen: false };
await api.refresh();
assert.equal(activityHost.hidden, true, 'a completed response without files must hide the timer');

console.log(JSON.stringify({
  ok: true,
  pdfRed: true,
  markdownWhite: true,
  docxBlue: true,
  compactFilename: true,
  generationTimerFormatting: true,
  waitingStatusDistinguished: true,
  waitingElapsedTimePreserved: true,
  legacyGenerationStatusSupported: true,
  oldFilesSuppressedDuringNewGeneration: true,
  latestFilesRemainAfterCompletion: true,
}));
