import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const contentSource = fs.readFileSync(new URL('../content.js', import.meta.url), 'utf8');
const startup = /  registerContentRuntimeMessages\(\);\s+init\(\);\s+\}\)\(\);\s*$/;
assert.match(contentSource, startup, 'Could not locate the content-script startup boundary');

// Exercise the production DOM readers, monitor and send paths. Only startup,
// rendering and persistence are replaced: no real browser, network or messages.
const instrumentedSource = contentSource.replace(startup, String.raw`
  renderUi = () => {};
  storageSet = async () => {};
  window.__CQS_GENERATION_TEST__ = {
    state,
    reset: resetResponseMonitor,
    tick: responseMonitorTick,
    busy: hasBusyEvidence,
    ready: isComposerReadyForQueue,
    canSubmit: isConversationReadyToSubmit,
    signature: getLastAssistantSignature,
    snapshot: makeSubmissionSnapshot,
    serialize: serializeQueueState,
    restore: applySavedQueueState,
    finish: waitForResponseFinished,
    sendOne,
    sendScheduledText,
  };
})();
`);

// Reduced from the reported ChatGPT HTML. The status deliberately has no known
// animation class, and aria-live="off" does not mean generation has completed.
const LIVE_ACTIVITY = String.raw`
<div class="group/activity-header relative flex">
  <button type="button" aria-expanded="true" aria-labelledby="_r_1v2_"></button>
  <span id="_r_1v2_"><span>
    <span data-response-starting="" role="status" aria-live="off"
          class="KzByP1mx ku_1aJh8 EvWTLCdu">
      <span class="WhDjhmlF">
        <span class="relative inline-block align-top uMTG1d7l truncate">正在思考<span
          aria-hidden="true" class="ICUAVHxh"><span class="VcX29hwt">正在思考</span></span></span>
      </span>
    </span>
  </span></span>
</div>`;

const HISTORY_ACTIVITY = String.raw`
<div class="group/activity-header relative flex">
  <button type="button" aria-expanded="true" aria-labelledby="history-heading"></button>
  <span id="history-heading"></span>
  <div data-local-conversation-item-target-ids="finished-tool-1">
    <div data-markdown-text-style="assistant-message" data-tone="primary">
      正在思考這個問題，以下是先前的工具執行紀錄。
    </div>
    <div data-markdown-text-style="assistant-message" data-tone="tertiary">
      Working with the previously generated files.
    </div>
  </div>
</div>`;

function createHarness() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <main id="conversation"></main>
    <section id="work-region"></section>
    <form id="composer-form">
      <button type="button" data-testid="composer-plus-btn" aria-label="Add files and more">+</button>
      <div id="prompt-textarea" contenteditable="true" aria-label="Message"></div>
      <button type="button" data-testid="send-button" aria-label="Send message">Send</button>
    </form>
  </body></html>`, {
    url: 'https://chatgpt.com/c/generation-regression',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const { document } = window;
  let now = 10_000;
  let timeoutCount = 0;
  let waitHook = null;
  let clicks = 0;
  const conversation = document.querySelector('#conversation');
  const input = document.querySelector('#prompt-textarea');
  const send = document.querySelector('[data-testid="send-button"]');

  window.HTMLElement.prototype.getBoundingClientRect = function () {
    const turn = this.closest('article');
    const index = turn ? [...conversation.children].indexOf(turn) : -1;
    const top = index >= 0 ? 100 + index * 100 : 700;
    const width = this.hidden ? 0 : 200;
    const height = this.hidden ? 0 : 36;
    return { x: 20, y: top, top, left: 20, right: 20 + width, bottom: top + height, width, height };
  };
  window.HTMLElement.prototype.getClientRects = function () {
    return this.hidden ? [] : [this.getBoundingClientRect()];
  };
  window.getComputedStyle = (element) => ({
    display: element.hidden || element.closest('[hidden]') ? 'none' : 'block',
    visibility: 'visible',
    animationName: 'none',
  });
  window.HTMLElement.prototype.focus = function () {};
  window.Date.now = () => now;
  window.setInterval = () => 1;
  window.clearInterval = () => {};
  window.setTimeout = (callback, delay = 0) => {
    now += Math.max(1, Number(delay) || 0);
    timeoutCount += 1;
    waitHook?.(Number(delay) || 0);
    // A stuck wait must terminate without a real half-hour timeout.
    if (timeoutCount > 80) window.__CQS_GENERATION_TEST__.state.abort = true;
    queueMicrotask(callback);
    return timeoutCount;
  };
  window.clearTimeout = () => {};
  window.browser = {
    storage: {
      local: { async get() { return {}; }, async set() {}, async remove() {} },
      onChanged: { addListener() {} },
    },
    runtime: {
      getURL: (path) => 'moz-extension://generation-test/' + path,
      onMessage: { addListener() {} },
      async sendMessage(message) {
        if (message.type === 'CQS_GET_TAB_CONTEXT') return { tabId: 101 };
        if (message.type === 'CQS_SCHEDULE_LIST') return { ok: true, items: [] };
        return { ok: true, token: 'mock-lease' };
      },
    },
  };
  send.addEventListener('click', () => {
    clicks += 1;
    input.textContent = '';
  });
  window.eval(instrumentedSource);
  const hooks = window.__CQS_GENERATION_TEST__;
  hooks.state.initialized = true;
  hooks.state.tabId = 101;
  hooks.state.scopeKey = 'conversation:generation-regression';
  hooks.state.scopePath = window.location.pathname;

  function turn(role, id, text, { completed = false } = {}) {
    const article = document.createElement('article');
    const sequence = Number(/(\d+)$/.exec(id)?.[1]) || 1;
    article.dataset.testid = 'conversation-turn-' + (sequence * 2 - (role === 'user' ? 1 : 0));
    article.dataset.turnId = id;
    const body = document.createElement('div');
    body.dataset.messageAuthorRole = role;
    body.dataset.messageId = id;
    body.textContent = text;
    article.appendChild(body);
    if (completed) {
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.dataset.testid = 'copy-turn-action-button';
      copy.setAttribute('aria-label', 'Copy response');
      article.appendChild(copy);
    }
    conversation.appendChild(article);
    return { article, body };
  }

  function activity(parent = document.querySelector('#work-region')) {
    const container = document.createElement('div');
    container.innerHTML = LIVE_ACTIVITY;
    const element = container.firstElementChild;
    parent.appendChild(element);
    return element;
  }

  return {
    dom, window, document, hooks, conversation, input, send, turn, activity,
    status: () => window.__CQS_QUEUE_API__.getGenerationStatus(),
    setNow(value) { now = value; },
    getNow: () => now,
    onWait(fn) { waitHook = fn; },
    getClicks: () => clicks,
    close: () => dom.window.close(),
  };
}

const results = [];
async function check(name, body) {
  const env = createHarness();
  try {
    await body(env);
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: error.message });
  } finally {
    env.close();
  }
}

for (const location of ['assistant', 'global']) {
  await check('response-starting-' + location + '-blocks-enabled-send', (env) => {
    env.turn('user', 'user-1', '目前的問題');
    const assistant = env.turn('assistant', 'assistant-1', '工作已開始');
    env.activity(location === 'assistant' ? assistant.article : undefined);
    env.input.textContent = '下一則提示詞';
    assert.equal(env.send.disabled, false, 'the native Send control must remain enabled in this fixture');
    env.hooks.reset({ keepBusy: true });
    assert.equal(env.status().active, true, 'data-response-starting must keep generation active without animation');
    assert.equal(env.hooks.ready(), false, 'an enabled Send control must not override active work evidence');
  });
}

await check('expanded-tool-history-does-not-stay-busy', (env) => {
  env.turn('user', 'user-1', '已完成的問題');
  const assistant = env.turn('assistant', 'assistant-1', '已完成回覆', { completed: true });
  assistant.article.insertAdjacentHTML('afterbegin', HISTORY_ACTIVITY);
  env.hooks.reset({ keepBusy: true });
  assert.equal(env.hooks.busy(), false, 'expanded tool history and prose about work are not live work signals');
  assert.equal(env.status().active, false, 'completed conversation must not keep its timer active');
  assert.equal(env.hooks.ready(), true, 'expanded history must not prevent sending after completion');
});

await check('completed-history-details-ignore-a-retained-starting-marker', (env) => {
  env.turn('user', 'user-1', '已完成的工作');
  const assistant = env.turn('assistant', 'assistant-1', '先前的工具說明');
  const header = env.document.createElement('div');
  header.className = 'group/activity-header';
  header.innerHTML = '<button aria-expanded="true">工具歷史</button>';
  const details = env.document.createElement('div');
  details.setAttribute('data-local-conversation-item-target-ids', 'finished-tool');
  assistant.article.append(header, details);
  env.activity(details);
  const finalBody = env.document.createElement('div');
  finalBody.dataset.messageAuthorRole = 'assistant';
  finalBody.dataset.messageId = 'assistant-final';
  finalBody.textContent = '所有工作完成後的最終回答';
  const copy = env.document.createElement('button');
  copy.dataset.testid = 'copy-turn-action-button';
  assistant.article.append(finalBody, copy);
  env.hooks.reset({ keepBusy: true });
  assert.equal(env.hooks.busy(), false, 'a retained marker in completed historical details must not remain busy');
  assert.equal(env.status().active, false, 'the completed final response must finish its timer');
});

await check('current-activity-header-overrides-a-visible-copy-action', (env) => {
  env.turn('user', 'user-1', '目前的工作');
  const assistant = env.turn('assistant', 'assistant-1', '已顯示部分回答', { completed: true });
  const header = env.activity(assistant.article);
  assistant.article.insertBefore(header, assistant.body);
  env.hooks.reset({ keepBusy: true });
  assert.equal(env.hooks.busy(), true, 'a current top-level activity header must win over a visible Copy action');
  assert.equal(env.hooks.ready(), false, 'the queue must keep waiting while the current activity header is active');
});

await check('virtualized-new-user-restarts-generation-clock', (env) => {
  const user = env.turn('user', 'user-1', '相同的提示詞也可能再次送出');
  const assistant = env.turn('assistant', 'assistant-1', '第一輪工作');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.hooks.reset({ keepBusy: true });
  const oldStart = env.status().startedAt;
  const countBefore = env.document.querySelectorAll('[data-message-author-role="user"]').length;

  // Virtualization removes old turns as new turns enter; total user count stays 1.
  user.article.remove();
  assistant.article.remove();
  env.turn('user', 'user-2', '相同的提示詞也可能再次送出');
  env.turn('assistant', 'assistant-2', '第二輪工作');
  env.setNow(90_000);
  env.hooks.tick();
  assert.equal(env.document.querySelectorAll('[data-message-author-role="user"]').length, countBefore);
  assert.notEqual(env.status().startedAt, oldStart, 'a new user message ID must replace the previous generation start');
  assert.equal(env.status().startedAt, 90_000, 'the new turn must own its own elapsed clock');

  // Replacing DOM nodes with the same message IDs is only a rerender.
  env.conversation.innerHTML = env.conversation.innerHTML;
  env.setNow(95_000);
  env.hooks.tick();
  assert.equal(env.status().startedAt, 90_000, 'same-message rerenders must preserve elapsed time');

  // Scrolling back can leave only older turns mounted in a virtualized view.
  env.conversation.replaceChildren();
  env.turn('user', 'user-1', '相同的提示詞也可能再次送出');
  env.turn('assistant', 'assistant-1', '第一輪工作');
  env.setNow(100_000);
  env.hooks.tick();
  assert.equal(env.status().startedAt, 90_000, 'older virtualized turns must not move the generation clock backwards');
});

await check('assistant-tail-mutation-is-observed-after-260-characters', (env) => {
  env.turn('user', 'user-1', '產生長答案');
  const prefix = 'x'.repeat(350);
  const assistant = env.turn('assistant', 'assistant-1', prefix + 'A');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.hooks.reset({ keepBusy: true });
  const before = env.hooks.signature();
  env.setNow(20_000);
  assistant.body.textContent = prefix + 'B';
  env.hooks.tick();
  assert.notEqual(env.hooks.signature(), before, 'equal-length edits after the preview prefix must change the response signature');
  assert.equal(env.status().lastAssistantChangeAt, 20_000, 'tail changes must refresh response-stability timing');
});

await check('quiet-incomplete-response-never-unlocks-on-time-alone', async (env) => {
  env.turn('user', 'user-1', '工作仍在執行');
  env.turn('assistant', 'assistant-1', '這段文字暫時不再變動，但工作尚未完成');
  env.hooks.reset({ keepBusy: true });
  env.hooks.state.running = true;
  env.hooks.state.activeRunScope = env.hooks.state.scopeKey;
  const item = { id: 'quiet-item', text: '必須等到完成', status: 'pending' };
  env.hooks.state.queue = [item];
  let error;
  try {
    await env.hooks.sendOne(item);
  } catch (cause) {
    error = cause;
  }
  assert.ok(env.getNow() > 22_000, 'the fixture must wait beyond the former 12-second shortcut');
  assert.equal(env.getClicks(), 0, 'unchanged text without a completion control is not proof that work finished');
  assert.notEqual(item.status, 'awaiting-response', 'an unconfirmed response must retain the queued item');
  if (error) assert.notEqual(error.name, 'ReferenceError', error.message);
});

for (const mode of ['queue', 'scheduled']) {
  await check(mode + '-rechecks-busy-after-composer-insertion', async (env) => {
    env.turn('user', 'user-1', '上一輪問題');
    env.turn('assistant', 'assistant-1', '上一輪已完成', { completed: true });
    env.hooks.reset({ keepBusy: true });
    let inserted = false;
    env.onWait((delay) => {
      if (delay === 450 && !inserted) {
        inserted = true;
        env.activity();
      }
    });
    const item = { id: 'race-item', text: '不可打斷目前工作', status: 'pending' };
    let error;
    try {
      if (mode === 'queue') {
        env.hooks.state.running = true;
        env.hooks.state.activeRunScope = env.hooks.state.scopeKey;
        env.hooks.state.queue = [item];
        await env.hooks.sendOne(item);
      } else {
        await env.hooks.sendScheduledText({ text: item.text, scopeKey: env.hooks.state.scopeKey });
      }
    } catch (cause) {
      error = cause;
    }
    assert.equal(inserted, true, 'the test must reach the post-insertion 450ms wait');
    assert.equal(env.getClicks(), 0, 'new busy evidence before the final click must prevent submission');
    assert.notEqual(item.status, 'awaiting-response', 'a blocked item must not be recorded as submitted');
    if (error) assert.notEqual(error.name, 'ReferenceError', error.message);
  });
}

await check('earlier-commentary-copy-does-not-complete-a-later-body', async (env) => {
  env.turn('user', 'user-1', '等待所有工作完成');
  const assistant = env.turn('assistant', 'assistant-1', '前段說明已完成', { completed: true });
  const laterBody = env.document.createElement('div');
  laterBody.dataset.messageAuthorRole = 'assistant';
  laterBody.dataset.messageId = 'assistant-later-body';
  laterBody.textContent = '後續工具工作仍未結束';
  assistant.article.appendChild(laterBody);
  env.hooks.reset({ keepBusy: true });
  env.hooks.state.running = true;
  env.hooks.state.activeRunScope = env.hooks.state.scopeKey;
  const item = { id: 'later-body-item', text: '必須等完整回答結束', status: 'pending' };
  env.hooks.state.queue = [item];
  try {
    await env.hooks.sendOne(item);
  } catch (error) {
    assert.notEqual(error.name, 'ReferenceError', error.message);
    assert.notEqual(error.name, 'TypeError', error.message);
  }
  assert.equal(env.getClicks(), 0, 'a Copy action before the newest assistant body must not unlock the queue');
});

await check('known-current-assistant-can-complete-after-user-unmounts', async (env) => {
  env.turn('user', 'user-1', '前一輪');
  env.turn('assistant', 'assistant-1', '前一輪回答', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const submission = env.hooks.snapshot();
  env.turn('user', 'user-2', '本輪工作');
  const answer = env.turn('assistant', 'assistant-2', '本輪執行中');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.setNow(20_000);
  env.hooks.tick();
  const currentStart = env.status().startedAt;

  for (const user of env.document.querySelectorAll('[data-message-author-role="user"]')) {
    user.closest('article').remove();
  }
  stop.remove();
  answer.body.textContent = '本輪已完成';
  const copy = env.document.createElement('button');
  copy.dataset.testid = 'copy-turn-action-button';
  copy.setAttribute('aria-label', 'Copy response');
  answer.article.appendChild(copy);
  const completed = await env.hooks.finish(submission, 10_000);
  assert.equal(completed, true, 'the already-owned current assistant must be allowed to finish after user virtualization');
  assert.equal(env.status().active, false, 'the elapsed timer must finish with the owned response');
  assert.equal(env.status().pendingUser, false, 'the current response must not remain pending forever');
  assert.equal(env.status().startedAt, currentStart, 'unmounting the user must not restart the current timer');
});

await check('unknown-assistant-cannot-complete-after-user-unmounts', async (env) => {
  env.turn('user', 'user-1', '前一輪');
  env.turn('assistant', 'assistant-1', '前一輪回答', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const submission = env.hooks.snapshot();
  env.turn('user', 'user-2', '本輪工作');
  env.turn('assistant', 'assistant-2', '本輪執行中');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.setNow(20_000);
  env.hooks.tick();

  env.conversation.replaceChildren();
  stop.remove();
  env.turn('assistant', 'assistant-1', '較早的已完成回覆', { completed: true });
  let completed = false;
  try {
    completed = await env.hooks.finish(submission, 10_000);
  } catch (error) {
    assert.match(error.message, /逾時|Timed out|尚未確認|completion.*confirmed/i);
  }
  assert.notEqual(completed, true, 'an unrelated completed assistant must not inherit current-response ownership');
  assert.equal(env.status().active, true, 'the unknown older response must not finish the current timer');
});

await check('previous-response-ui-change-cannot-complete-a-new-submission', async (env) => {
  env.turn('user', 'user-1', '前一輪');
  const answer = env.turn('assistant', 'assistant-1', '前一輪已完成的回答', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const submission = env.hooks.snapshot();
  // A cleared composer is possible before the submitted user turn mounts.
  env.input.textContent = '';
  let changed = false;
  env.onWait(() => {
    if (changed) return;
    changed = true;
    const label = env.document.createElement('span');
    label.textContent = 'Copy response';
    answer.article.appendChild(label);
  });
  let completed = false;
  try {
    completed = await env.hooks.finish(submission, 10_000);
  } catch (error) {
    assert.match(error.message, /逾時|Timed out|尚未確認|completion.*confirmed/i);
  }
  assert.equal(changed, true, 'the preceding response UI must change during the wait');
  assert.equal(env.document.querySelectorAll('[data-message-author-role="user"]').length, 1);
  assert.notEqual(completed, true, 'a previous answer changing without a new user identity is not the new response');
});

await check('virtualized-submission-keeps-known-user-through-persistence', async (env) => {
  const user = env.turn('user', 'user-1', '前一輪');
  const answer = env.turn('assistant', 'assistant-1', '前一輪已完成', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const knownUser = env.hooks.state.responseMonitor.lastUserKey;
  user.article.remove();
  const submission = env.hooks.snapshot();
  assert.equal(submission.userKeyBefore, '', 'the final-click guard must retain the actual empty DOM identity');
  assert.equal(submission.knownUserKeyBefore, knownUser, 'response ownership must retain the virtualized user identity');

  const saved = env.hooks.serialize({
    queue: [{ id: 'virtualized-item', text: '下一輪', status: 'awaiting-response', submission }],
  });
  env.hooks.restore(JSON.parse(JSON.stringify(saved)));
  const restored = env.hooks.state.queue[0].submission;
  assert.equal(restored.userKeyBefore, '');
  assert.equal(restored.knownUserKeyBefore, knownUser, 'persisting a submission must preserve its known-user baseline');
  let changed = false;
  env.onWait(() => {
    if (changed) return;
    changed = true;
    const label = env.document.createElement('span');
    label.textContent = 'Copy response';
    answer.article.appendChild(label);
  });
  await assert.rejects(env.hooks.finish(restored, 10_000), /逾時|Timed out|尚未確認|completion.*confirmed/i);
  assert.equal(changed, true, 'the prior response UI must change during the wait');
  assert.equal(env.document.querySelectorAll('[data-message-author-role="user"]').length, 0);

  env.onWait(null);
  env.turn('user', 'user-2', '真正的新提問');
  env.turn('assistant', 'assistant-2', '真正的新回覆已完成', { completed: true });
  env.hooks.reset({ keepBusy: true });
  assert.equal(await env.hooks.finish(restored, 10_000), true, 'a restored submission must finish when its new user and answer exist');
  assert.equal(env.getClicks(), 0, 'resuming a persisted response must not resubmit it');
});

await check('queue-can-send-and-complete-after-prior-user-unmounts', async (env) => {
  const user = env.turn('user', 'user-1', '前一輪');
  env.turn('assistant', 'assistant-1', '前一輪已完成', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const knownUser = env.hooks.state.responseMonitor.lastUserKey;
  user.article.remove();
  env.hooks.state.running = true;
  env.hooks.state.activeRunScope = env.hooks.state.scopeKey;
  const item = { id: 'virtualized-send-item', text: '下一則真正的訊息', status: 'pending' };
  env.hooks.state.queue = [item];
  let newUserMounted = false;
  env.onWait(() => {
    if (newUserMounted || env.getClicks() === 0) return;
    newUserMounted = true;
    env.turn('user', 'user-2', item.text);
    env.turn('assistant', 'assistant-2', '新回覆已完成', { completed: true });
  });
  const outcome = await env.hooks.sendOne(item);
  assert.equal(env.getClicks(), 1, 'the separate known-user baseline must not block the DOM click guard');
  assert.equal(newUserMounted, true);
  assert.equal(outcome.completed, true, 'the actual newly submitted response must complete');
  assert.equal(item.submission.userKeyBefore, '');
  assert.equal(item.submission.knownUserKeyBefore, knownUser);
});

for (const legacyFormat of ['counts', 'dom-identity']) {
  await check('persisted-' + legacyFormat + '-submission-remains-compatible', async (env) => {
    env.turn('user', 'user-1', '前一輪');
    env.turn('assistant', 'assistant-1', '前一輪已完成', { completed: true });
    env.hooks.reset({ keepBusy: true });
    const submission = env.hooks.snapshot();
    delete submission.knownUserKeyBefore;
    if (legacyFormat === 'counts') {
      delete submission.userKeyBefore;
      delete submission.assistantSignatureBefore;
    }
    const saved = env.hooks.serialize({
      queue: [{ id: 'legacy-item', text: '已送出的訊息', status: 'awaiting-response', submission }],
    });
    env.hooks.restore(JSON.parse(JSON.stringify(saved)));
    const restored = env.hooks.state.queue[0].submission;
    assert.equal(restored.knownUserKeyBefore, null, 'unknown historical baseline must remain absent');
    if (legacyFormat === 'counts') assert.equal(restored.userKeyBefore, null);

    env.turn('user', 'user-2', '已送出的訊息');
    env.turn('assistant', 'assistant-2', '重新載入前已完成', { completed: true });
    env.hooks.reset({ keepBusy: true });
    assert.equal(await env.hooks.finish(restored, 10_000), true, 'legacy persisted submissions must resume without sending again');
    assert.equal(env.getClicks(), 0);
  });
}

await check('editing-an-earlier-user-starts-and-finishes-a-new-branch', (env) => {
  env.turn('user', 'user-1', '原本的第一個問題');
  env.turn('assistant', 'assistant-1', '原本的第一個回答', { completed: true });
  env.turn('user', 'user-2', '後來的問題');
  env.turn('assistant', 'assistant-2', '後來的回答', { completed: true });
  env.hooks.reset({ keepBusy: true });
  const previousUser = env.hooks.state.responseMonitor.lastUserKey;

  env.conversation.replaceChildren();
  env.turn('user', 'edited-user-1', '編輯後的第一個問題');
  const answer = env.turn('assistant', 'edited-assistant-1', '新分支執行中');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.setNow(90_000);
  env.hooks.tick();
  assert.equal(env.status().active, true, 'editing a known earlier turn must start generation');
  assert.equal(env.status().phase, 'working');
  assert.equal(env.status().startedAt, 90_000, 'the edited branch must receive a new clock');
  assert.notEqual(env.hooks.state.responseMonitor.lastUserKey, previousUser);
  assert.equal(env.hooks.state.responseMonitor.lastUserTurnOrder, 1);

  stop.remove();
  answer.body.textContent = '編輯後的新分支完成';
  const copy = env.document.createElement('button');
  copy.dataset.testid = 'copy-turn-action-button';
  answer.article.appendChild(copy);
  for (let index = 0; index < 3; index += 1) env.hooks.tick();
  assert.equal(env.status().active, false, 'the edited response must finish its timer');
  assert.equal(env.hooks.canSubmit(), true, 'the queue must unlock on the completed edited branch');
});

await check('unseen-earlier-history-does-not-replace-the-current-cycle', (env) => {
  env.turn('user', 'user-3', '目前的問題');
  env.turn('assistant', 'assistant-3', '目前仍在工作');
  const stop = env.document.createElement('button');
  stop.dataset.testid = 'stop-button';
  env.document.querySelector('#composer-form').appendChild(stop);
  env.hooks.reset({ keepBusy: true });
  const knownUser = env.hooks.state.responseMonitor.lastUserKey;
  const startedAt = env.status().startedAt;

  env.conversation.replaceChildren();
  env.turn('user', 'user-1', '捲動後才第一次掛載的舊提問');
  env.turn('assistant', 'assistant-1', '舊提問已完成', { completed: true });
  stop.remove();
  env.setNow(90_000);
  for (let index = 0; index < 3; index += 1) env.hooks.tick();
  assert.equal(env.hooks.state.responseMonitor.lastUserKey, knownUser, 'an unseen older ordinal must remain history');
  assert.equal(env.status().startedAt, startedAt, 'scrolling to unknown earlier history must preserve elapsed time');
  assert.equal(env.status().active, true, 'an old completed answer cannot finish the current response');
  assert.equal(env.hooks.canSubmit(), false);
});

console.log(JSON.stringify({ ok: results.every((result) => result.ok), results }, null, 2));
if (results.some((result) => !result.ok)) process.exitCode = 1;
