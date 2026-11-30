import { act, renderHook, waitFor } from '@testing-library/react';
import type { TransferManager } from '@avalabs/fusion-sdk';

import { useSupportedChainsMap } from './useSupportedChainIds';

describe('useSupportedChainsMap', () => {
  it('refetches supported chains when the manager changes', async () => {
    const first = {
      getSupportedChains: jest
        .fn()
        .mockResolvedValue(new Map([['a', new Set()]])),
    } as unknown as TransferManager;
    const second = {
      getSupportedChains: jest.fn().mockResolvedValue(
        new Map([
          ['a', new Set()],
          ['b', new Set()],
        ]),
      ),
    } as unknown as TransferManager;

    const { result, rerender } = renderHook(
      ({ manager }) => useSupportedChainsMap(manager),
      { initialProps: { manager: first } },
    );
    await waitFor(() => expect(result.current.size).toBe(1));

    rerender({ manager: first });
    expect(first.getSupportedChains).toHaveBeenCalledTimes(1);

    rerender({ manager: second });

    await waitFor(() => expect(result.current.size).toBe(2));
    expect(second.getSupportedChains).toHaveBeenCalledTimes(1);
  });

  it('ignores a stale response that resolves after a newer one', async () => {
    const resolvers: ((value: Map<string, Set<string>>) => void)[] = [];
    const buildManager = () =>
      ({
        getSupportedChains: jest.fn(
          () =>
            new Promise<Map<string, Set<string>>>((resolve) => {
              resolvers.push(resolve);
            }),
        ),
      }) as unknown as TransferManager;

    const { result, rerender } = renderHook(
      ({ manager }) => useSupportedChainsMap(manager),
      { initialProps: { manager: buildManager() } },
    );
    rerender({ manager: buildManager() });
    expect(resolvers).toHaveLength(2);

    await act(async () => {
      resolvers[1]!(
        new Map([
          ['a', new Set<string>()],
          ['b', new Set<string>()],
        ]),
      );
    });
    await act(async () => {
      resolvers[0]!(new Map([['a', new Set<string>()]]));
    });

    expect(result.current.size).toBe(2);
  });
});
