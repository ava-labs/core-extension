import { CORE_API_KEYS_STORAGE_KEY, parseCoreApiKeys } from '@core/common';

export const seedDevCoreApiKeys = async (file: string): Promise<void> => {
  try {
    const response = await fetch(chrome.runtime.getURL(file));

    if (!response.ok) {
      return;
    }

    const fileKeys = parseCoreApiKeys(await response.json());

    if (Object.keys(fileKeys).length === 0) {
      return;
    }

    const stored = await chrome.storage.local.get(CORE_API_KEYS_STORAGE_KEY);

    await chrome.storage.local.set({
      [CORE_API_KEYS_STORAGE_KEY]: {
        ...parseCoreApiKeys(stored[CORE_API_KEYS_STORAGE_KEY]),
        ...fileKeys,
      },
    });

    console.log(
      `[dev] Seeded Core API keys: ${Object.keys(fileKeys).join(', ')}`,
    );
  } catch (err) {
    // A missing or stale seed file must never block service worker startup.
    console.warn('Failed to seed dev Core API keys', err);
  }
};
