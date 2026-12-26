// Run with: node --test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../extension/inject.js'), 'utf8');

function loadPage() {
  const sent = [];
  let onMessage;
  class XMLHttpRequest { send(body) { sent.push(body); } }
  const page = {
    console, URLSearchParams, XMLHttpRequest,
    fetch: async (url, init) => { sent.push(init?.body); },
    addEventListener: (type, listener) => { onMessage = listener; },
  };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(source, page);
  const window = vm.runInContext('window', page);

  // Same shape as Facebook's loader: factory(global, require, ..., module, exports, namedExports).
  page.__d = (name, deps, factory) => {
    const module = { exports: {} };
    factory(page, null, null, null, module, module.exports, module.exports);
    page.modules[name] = module.exports;
  };
  page.modules = {};
  const configure = (settings) => onMessage({ source: window, data: { type: 'unseen-settings', settings } });
  return { page, sent, configure };
}

const ON = { read: true, typing: true, stories: true };
const OFF = { read: false, typing: false, stories: false };

test('read receipts are skipped, for both module formats', () => {
  const { page, configure } = loadPage();
  let calls = 0;
  const procedure = Object.assign(() => { calls++; }, { __name: 'kept' });
  page.__d('LSOptimisticMarkThreadReadV2', [], (a, b, c, d, module) => { module.exports = procedure; });
  page.__d('LSOptimisticMarkThreadReadV2StoredProcedure', [], (a, b, c, d, e, f, named) => { named.default = procedure; });
  const context = { resolve: (value) => ['resolved', value.length] };
  for (const fn of [page.modules.LSOptimisticMarkThreadReadV2, page.modules.LSOptimisticMarkThreadReadV2StoredProcedure.default]) {
    calls = 0;
    configure(ON);
    assert.deepEqual(fn('thread', context), ['resolved', 0]);
    assert.equal(calls, 0);
    assert.equal(fn.__name, 'kept');
    configure(OFF);
    fn('thread', context);
    assert.equal(calls, 1);
  }
});

test('encrypted chats: hooks run, their callbacks are skipped', () => {
  const { page, configure } = loadPage();
  let hooks = 0, calls = 0;
  const hook = () => { hooks++; return () => { calls++; }; };
  page.__d('useMAWMarkThreadAsRead', [], (a, b, c, d, e, f, named) => { named.default = hook; });
  page.__d('MAWSecureTypingState', [], (a, b, c, d, e, f, named) => { named.useOnTypingStateChanged = hook; });
  page.__d('MAWMarkThreadAsRead', [], (a, b, c, d, e, f, named) => { named.default = () => { calls++; }; });
  page.__d('MAWJobDefinitions', [], (a, b, c, d, e, f, named) => {
    named.jobSerializers = { markThreadAsRead: () => { calls++; } };
  });
  const runAll = () => {
    page.modules.useMAWMarkThreadAsRead.default()();
    page.modules.MAWSecureTypingState.useOnTypingStateChanged()();
    page.modules.MAWMarkThreadAsRead.default();
    page.modules.MAWJobDefinitions.jobSerializers.markThreadAsRead();
  };
  runAll();
  assert.deepEqual([hooks, calls], [2, 0]);
  configure(OFF);
  runAll();
  assert.deepEqual([hooks, calls], [4, 4]);
});

test('typing is reported as not typing', () => {
  const { page, configure } = loadPage();
  page.__d('LSSendTypingIndicator', [], (a, b, c, d, e, f, named) => { named.default = (...args) => args[2]; });
  assert.equal(page.modules.LSSendTypingIndicator.default(1, 2, true), false);
  configure(OFF);
  assert.equal(page.modules.LSSendTypingIndicator.default(1, 2, true), true);
});

test('only story views are held back from the network', () => {
  const { page, sent, configure } = loadPage();
  const seen = 'fb_api_req_friendly_name=storiesUpdateSeenStateMutation&variables={}';
  const send = (body) => { new page.XMLHttpRequest().send(body); page.fetch('/api/graphql/', { body }); };
  send(seen);
  send(new URLSearchParams(seen));
  assert.equal(sent.length, 0);
  send('fb_api_req_friendly_name=other');
  assert.equal(sent.length, 2);
  configure(OFF);
  send(seen);
  assert.equal(sent.length, 4);
});

test('other modules are left alone', () => {
  const { page } = loadPage();
  const fn = () => {};
  page.__d('Other', [], (a, b, c, d, e, f, named) => { named.default = fn; });
  assert.equal(page.modules.Other.default, fn);
});
