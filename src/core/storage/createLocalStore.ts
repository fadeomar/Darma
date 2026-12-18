export type LocalStoreOptions<TValue> = {
  key: string;
  version: number;
  fallback: TValue;
  normalise?: (value: TValue) => TValue;
};

type StoredPayload<TValue> = {
  version: number;
  value: TValue;
};

export const createLocalStore = <TValue>(options: LocalStoreOptions<TValue>) => {
  const read = (): TValue => {
    try {
      if (typeof window === "undefined") return options.fallback;
      const raw = window.localStorage.getItem(options.key);
      if (!raw) return options.fallback;

      const payload = JSON.parse(raw) as StoredPayload<TValue>;
      if (!payload || payload.version !== options.version || !Object.hasOwn(payload, "value")) return options.fallback;

      return options.normalise ? options.normalise(payload.value) : payload.value;
    } catch {
      return options.fallback;
    }
  };

  const write = (value: TValue) => {
    const normalised = options.normalise ? options.normalise(value) : value;
    try {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(options.key, JSON.stringify({ version: options.version, value: normalised }));
    } catch {
      // Storage may be blocked or full.
    }
  };

  const reset = () => {
    try {
      if (typeof window !== "undefined") window.localStorage.removeItem(options.key);
    } catch {
      // Storage may be blocked.
    }
  };

  return { read, write, reset };
};
