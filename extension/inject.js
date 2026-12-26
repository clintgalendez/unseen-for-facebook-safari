// Runs in the page's own JavaScript world, before Facebook's code loads.
(() => {
  'use strict';

  // Everything is blocked until bridge.js reports the saved settings, so nothing leaks at startup.
  let settings = { read: true, typing: true, stories: true };
  window.addEventListener('message', (event) => {
    if (event.source === window && event.data?.type === 'unseen-settings') {
      settings = event.data.settings;
    }
  });

  // Proxies keep the static properties Facebook attaches to its functions.
  const block = (setting, whenBlocked) => (fn) => new Proxy(fn, {
    apply: (target, self, args) =>
      settings[setting] ? whenBlocked(args, target, self) : Reflect.apply(target, self, args),
  });
  // React hooks must still run on every render, so only the callback they return is blocked.
  const blockHookResult = (setting, whenBlocked) => (hook) => new Proxy(hook, {
    apply(target, self, args) {
      const result = Reflect.apply(target, self, args);
      return typeof result === 'function' ? block(setting, whenBlocked)(result) : result;
    },
  });

  // Stored procedures receive a context as last argument and must resolve through it.
  const skipProcedure = (args) => {
    const context = args[args.length - 1];
    return typeof context?.resolve === 'function' ? context.resolve([]) : Promise.resolve([]);
  };
  const skipAsync = () => Promise.resolve();
  const skip = () => {};

  // Facebook module name -> [exported function, wrapper]. MAW modules serve end-to-end encrypted chats.
  const MODULES = {
    LSOptimisticMarkThreadReadV2: ['default', block('read', skipProcedure)],
    LSOptimisticMarkThreadReadV2StoredProcedure: ['default', block('read', skipProcedure)],
    MAWMarkThreadAsRead: ['default', block('read', skipAsync)],
    useMAWMarkThreadAsRead: ['default', blockHookResult('read', skipAsync)],
    MAWJobDefinitions: ['jobSerializers.markThreadAsRead', block('read', skip)],
    LSSendTypingIndicator: ['default', block('typing', (args, target, self) => {
      args[2] = false; // isTyping
      return Reflect.apply(target, self, args);
    })],
    MAWSecureTypingState: ['useOnTypingStateChanged', blockHookResult('typing', skip)],
  };

  function patchExports(name, module, namedExports) {
    const [path, wrap] = MODULES[name];
    if (typeof module?.exports === 'function') {
      module.exports = wrap(module.exports);
      return;
    }
    const keys = path.split('.');
    const last = keys.pop();
    for (const exports of new Set([module?.exports, namedExports])) {
      const owner = keys.reduce((object, key) => object?.[key], exports);
      if (typeof owner?.[last] === 'function') owner[last] = wrap(owner[last]);
    }
  }

  // Facebook registers modules with __d(name, dependencies, factory, ...).
  const wrapDefine = (define) => typeof define !== 'function' ? define : new Proxy(define, {
    apply(target, self, args) {
      const [name, , factory] = args;
      if (Object.hasOwn(MODULES, name) && typeof factory === 'function') {
        args[2] = new Proxy(factory, {
          apply(run, that, factoryArgs) {
            const result = Reflect.apply(run, that, factoryArgs);
            try {
              patchExports(name, factoryArgs[4], factoryArgs[6]);
            } catch (error) {
              console.warn('[Unseen] could not patch', name, error);
            }
            return result;
          },
        });
      }
      return Reflect.apply(target, self, args);
    },
  });
  let define = wrapDefine(window.__d);
  Object.defineProperty(window, '__d', {
    configurable: true,
    enumerable: true,
    get: () => define,
    set: (value) => { define = wrapDefine(value); },
  });

  // Story views are a GraphQL request that is named in its body. It is never sent, and stays pending.
  const isStorySeen = (body) =>
    settings.stories && (typeof body === 'string' || body instanceof URLSearchParams) &&
    String(body).includes('storiesUpdateSeenStateMutation');
  const { send } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.send = function (body) {
    if (!isStorySeen(body)) return send.apply(this, arguments);
  };
  const { fetch } = window;
  window.fetch = function (input, init) {
    return isStorySeen(init?.body) ? new Promise(() => {}) : fetch.apply(this, arguments);
  };
})();
