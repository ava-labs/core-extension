import { seedDevCoreApiKeys } from './seedDevCoreApiKeys';

describe('runtime/seedDevCoreApiKeys', () => {
  const realStorage = chrome.storage;
  const realFetch = global.fetch;
  const FILE = 'sw/core-api-keys.dev.json';
  let get: jest.Mock;
  let set: jest.Mock;

  const mockFile = (body: unknown, ok = true) =>
    (global.fetch as jest.Mock).mockResolvedValue({
      ok,
      json: jest.fn().mockResolvedValue(body),
    });

  beforeEach(() => {
    get = jest.fn().mockResolvedValue({});
    set = jest.fn().mockResolvedValue(undefined);
    chrome.storage = {
      local: { get, set },
    } as unknown as typeof chrome.storage;
    global.fetch = jest.fn();
    jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    chrome.storage = realStorage;
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  it('merges file keys over the stored ones', async () => {
    get.mockResolvedValue({
      'core.api-keys': { proxy: 'old', markr: 'm' },
    });
    mockFile({ proxy: 'new', idService: 'id' });

    await seedDevCoreApiKeys(FILE);

    expect(global.fetch).toHaveBeenCalledWith(chrome.runtime.getURL(FILE));
    expect(set).toHaveBeenCalledWith({
      'core.api-keys': { proxy: 'new', markr: 'm', idService: 'id' },
    });
  });

  it('does not throw or write when fetch rejects', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('nope'));

    await expect(seedDevCoreApiKeys(FILE)).resolves.toBeUndefined();
    expect(set).not.toHaveBeenCalled();
  });

  it('does not write when the response is not ok', async () => {
    mockFile({ proxy: 'new' }, false);

    await seedDevCoreApiKeys(FILE);

    expect(set).not.toHaveBeenCalled();
  });

  it('does not write when the file has no usable keys', async () => {
    mockFile({ proxy: '  ', glacier: 1 });

    await seedDevCoreApiKeys(FILE);

    expect(set).not.toHaveBeenCalled();
  });
});
