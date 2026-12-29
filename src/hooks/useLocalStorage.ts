import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

type NullOrUndefinedAble<T> = T | null | undefined;

export class LocalStorage<T = unknown> {
  constructor(public key: string) {}

  get value(): NullOrUndefinedAble<T> {
    try {
      const val = localStorage.getItem(this.key);
      return val !== null ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  }

  /** Storage may be full or switched off. Then the value lasts until the page is closed. */
  set value(value: NullOrUndefinedAble<T>) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(this.key);
      else localStorage.setItem(this.key, JSON.stringify(value));
    } catch {}
  }

  clear() {
    this.value = null;
  }
}

export const useLocalStorage = function <T>(
  key: string,
  initial: NullOrUndefinedAble<T> = undefined
): [NullOrUndefinedAble<T>, Dispatch<SetStateAction<NullOrUndefinedAble<T>>>] {
  const storage = useRef(new LocalStorage<T>(key));
  const [data, setData] = useState<NullOrUndefinedAble<T>>(storage.current.value);

  const setNewData: Dispatch<SetStateAction<NullOrUndefinedAble<T>>> = (
    s: SetStateAction<NullOrUndefinedAble<T>>
  ) => {
    //@ts-expect-error force convert to function
    const newData = typeof s === 'function' ? s.call(s, data) : s;
    storage.current.value = newData;
    setData(s);
  };

  useEffect(() => {
    setNewData(storage.current.value ?? initial);
  }, []);

  useEffect(() => {
    // Another tab changed the value, removed it, or cleared everything, which comes without a key.
    const update = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setData(storage.current.value ?? initial);
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [key]);

  return [data, setNewData];
};
