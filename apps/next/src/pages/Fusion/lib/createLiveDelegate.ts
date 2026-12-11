const getMemberNames = (value: object) => {
  const names = new Set<string>();
  let current: object | null = value;

  while (current && current !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(current)) {
      if (name !== 'constructor') {
        names.add(name);
      }
    }
    current = Object.getPrototypeOf(current);
  }

  return names;
};

export const getCapabilitySignature = (value: object | null | undefined) =>
  value
    ? [...getMemberNames(value)]
        .filter(
          (name) =>
            typeof (value as Record<string, unknown>)[name] === 'function',
        )
        .sort()
        .join(',')
    : '';

// The transfer manager is built once per capability signature and kept alive
// across account/settings changes (see useTransferManager), so it is NOT rebuilt
// when the user switches accounts. The signer/provider objects it captured at
// build time would therefore go stale. This returns a stable stand-in that
// re-reads `getCurrent()` on every access, so the long-lived manager keeps
// talking to the current wallet.
export const createLiveDelegate = <T extends object>(getCurrent: () => T): T =>
  new Proxy({} as T, {
    get(_target, name) {
      const value = (getCurrent() as Record<PropertyKey, unknown>)[name];

      if (typeof value !== 'function') {
        return value;
      }

      // Resolve the method lazily per call rather than binding it now: a method
      // can disappear across an account switch (e.g. signBatch on wallets
      // without auto-sign), and we want that to fail loudly instead of silently
      // invoking a stale implementation.
      return (...args: unknown[]) => {
        const current = getCurrent() as Record<PropertyKey, unknown>;
        const method = current[name];

        if (typeof method !== 'function') {
          throw new Error(
            `"${String(name)}" is no longer supported by the active wallet.`,
          );
        }

        return Reflect.apply(method, current, args);
      };
    },
    has: (_target, name) => name in (getCurrent() as object),
    // getServiceInitializer spreads one of these objects (`{ type, ...fns }`).
    // A plain get-trap Proxy over an empty target would spread to nothing, so we
    // expose the latest value's members as own-enumerable keys; the spread then
    // copies the live-forwarding wrappers returned by `get`, which stay live.
    ownKeys: () => Reflect.ownKeys(getCurrent()),
    getOwnPropertyDescriptor: (_target, name) =>
      name in (getCurrent() as object)
        ? { enumerable: true, configurable: true }
        : undefined,
  });
