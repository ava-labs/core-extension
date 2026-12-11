import { renderHook } from '@testing-library/react';

import { useSwappedTokens } from './useSwappedTokens';
import { useTransferTokensLookup } from '../../../hooks/useTransferTokensLookup';
import { lookupTokenByAssetInfo } from '../../../lib/lookupTokenByAssetInfo';

jest.mock('../../../hooks/useTransferTokensLookup');
jest.mock('../../../lib/lookupTokenByAssetInfo');
jest.mock('@core/types', () => ({
  ...jest.requireActual('@core/types'),
  getUniqueTokenId: (token: { symbol: string }) => token.symbol,
}));

const sourceAsset = { id: 'src' };
const targetAsset = { id: 'tgt' };
const feeAsset = { id: 'fee' };

const transfer = {
  sourceChain: { chainId: 'C1' },
  targetChain: { chainId: 'C2' },
  sourceAsset,
  targetAsset,
  amountIn: 100n,
  amountOut: 90n,
  fees: [{ chainId: 'C1', token: feeAsset, amount: 2n }],
} as unknown as Parameters<typeof useSwappedTokens>[0];

const token = (symbol: string, coreChainId: number) =>
  ({ symbol, coreChainId }) as never;

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(useTransferTokensLookup).mockReturnValue({
    tokensByChainId: {},
    isPending: true,
  } as never);
});

describe('useSwappedTokens', () => {
  it('keeps the source row pending when a fee resolves but the source asset does not', () => {
    jest.mocked(lookupTokenByAssetInfo).mockImplementation((_tokens, asset) => {
      const { id } = asset as unknown as { id: string };
      if (id === 'tgt') return token('DEST', 2);
      if (id === 'fee') return token('FEE', 1);
      return undefined;
    });

    const { result } = renderHook(() => useSwappedTokens(transfer));

    expect(result.current.pendingRows).toEqual(['paid']);
    expect(result.current.tokens.map((row) => row.token.symbol).sort()).toEqual(
      ['DEST', 'FEE'],
    );
  });

  it('reports no pending rows once source and destination resolve', () => {
    jest.mocked(lookupTokenByAssetInfo).mockImplementation((_tokens, asset) => {
      const { id } = asset as unknown as { id: string };
      if (id === 'src') return token('SRC', 1);
      if (id === 'tgt') return token('DEST', 2);
      if (id === 'fee') return token('FEE', 1);
      return undefined;
    });

    const { result } = renderHook(() => useSwappedTokens(transfer));

    expect(result.current.pendingRows).toEqual([]);
  });

  it('shows no placeholders once the lookup settles, even if an asset is unresolved', () => {
    jest.mocked(useTransferTokensLookup).mockReturnValue({
      tokensByChainId: {},
      isPending: false,
    } as never);
    jest.mocked(lookupTokenByAssetInfo).mockReturnValue(undefined as never);

    const { result } = renderHook(() => useSwappedTokens(transfer));

    expect(result.current.pendingRows).toEqual([]);
  });
});
