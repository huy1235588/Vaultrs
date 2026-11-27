/**
 * useLocalStorage — Hook for reading/writing values to localStorage,
 * with cross-component live sync within the same window.
 */
import { useCallback, useEffect, useState } from "react";

const LOCAL_STORAGE_SYNC_EVENT = "vaultrs:local-storage";

interface LocalStorageSyncDetail {
    key: string;
    value: unknown;
}

export function useLocalStorage<T>(
    key: string,
    initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void] {
    const [storedValue, setStoredValue] = useState<T>(() => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? (JSON.parse(item) as T) : initialValue;
        } catch (error) {
            console.warn(`Error reading localStorage key "${key}":`, error);
            return initialValue;
        }
    });

    useEffect(() => {
        function handleCustomSync(e: Event) {
            const custom = e as CustomEvent<LocalStorageSyncDetail>;
            if (custom.detail?.key === key) {
                setStoredValue(custom.detail.value as T);
            }
        }

        function handleStorage(e: StorageEvent) {
            if (e.key !== key) return;
            try {
                setStoredValue(
                    e.newValue ? (JSON.parse(e.newValue) as T) : initialValue,
                );
            } catch {
                // ignore malformed external storage updates
            }
        }

        window.addEventListener(LOCAL_STORAGE_SYNC_EVENT, handleCustomSync);
        window.addEventListener("storage", handleStorage);
        return () => {
            window.removeEventListener(
                LOCAL_STORAGE_SYNC_EVENT,
                handleCustomSync,
            );
            window.removeEventListener("storage", handleStorage);
        };
    }, [key, initialValue]);

    const setValue = useCallback(
        (value: T | ((prev: T) => T)) => {
            setStoredValue((prev) => {
                const newValue =
                    value instanceof Function ? value(prev) : value;
                try {
                    window.localStorage.setItem(
                        key,
                        JSON.stringify(newValue),
                    );
                    window.dispatchEvent(
                        new CustomEvent<LocalStorageSyncDetail>(
                            LOCAL_STORAGE_SYNC_EVENT,
                            { detail: { key, value: newValue } },
                        ),
                    );
                } catch (error) {
                    console.warn(
                        `Error setting localStorage key "${key}":`,
                        error,
                    );
                }
                return newValue;
            });
        },
        [key],
    );

    return [storedValue, setValue];
}
