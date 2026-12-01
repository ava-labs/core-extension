import { renderHook } from '@testing-library/react';
import type { TransferManager } from '@avalabs/fusion-sdk';

import { useQuoter } from './useQuoter';

jest.mock('../../lib/formatAvalancheCctQuoteAddress', () => ({
  formatAvalancheCctQuoteAddress: (address: string) => address,
}));

describe('useQuoter', () => {
  const buildProps = () => {
    const getQuoter = jest.fn((_props: unknown) => ({}));

    return {
      getQuoter,
      props: {
        manager: { getQuoter } as unknown as TransferManager,
        fromAddress: '0x1',
        toAddress: '0x2',
        sourceAsset: {} as never,
        sourceChain: {} as never,
        targetAsset: {} as never,
        targetChain: {} as never,
        amount: 1n,
      },
    };
  };

  it('reuses the quoter while the props are unchanged', () => {
    const { getQuoter, props } = buildProps();
    const { result, rerender } = renderHook((p) => useQuoter(p), {
      initialProps: props,
    });
    const first = result.current;

    rerender({ ...props });

    expect(getQuoter).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(first);
  });

  it('creates a new quoter when the amount changes', () => {
    const { getQuoter, props } = buildProps();
    const { result, rerender } = renderHook((p) => useQuoter(p), {
      initialProps: props,
    });
    const first = result.current;

    rerender({ ...props, amount: 2n });

    expect(getQuoter).toHaveBeenCalledTimes(2);
    expect(result.current).not.toBe(first);
  });
});
