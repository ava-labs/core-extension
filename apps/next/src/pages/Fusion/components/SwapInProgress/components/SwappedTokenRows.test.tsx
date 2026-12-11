import { render, screen } from '@testing-library/react';

import { SwappedTokenRows } from './SwappedTokenRows';

jest.mock('@/components/Card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('./Styled', () => ({ Divider: () => <hr /> }));
jest.mock('./TokemAmountInfoBox', () => ({
  TokemAmountInfoBox: ({ token }: { token: { symbol: string } }) => (
    <span>{token.symbol}</span>
  ),
}));
jest.mock('./TokemAmountInfoBox/components', () => ({
  TokenAmountInfoSkeleton: () => <span>loading</span>,
}));

const row = (type: 'paid' | 'received', symbol: string) =>
  ({
    type,
    tokenId: symbol,
    amount: 1n,
    token: { symbol, coreChainId: 1 },
  }) as never;

describe('SwappedTokenRows', () => {
  it('renders a skeleton for each pending row', () => {
    render(<SwappedTokenRows tokens={[]} pendingRows={['paid', 'received']} />);

    expect(
      screen.getByTestId('fusion-transfer-summary-skeleton-paid'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('fusion-transfer-summary-skeleton-received'),
    ).toBeTruthy();
  });

  it('keeps the source (paid) skeleton even when a fee paid row is resolved', () => {
    render(
      <SwappedTokenRows
        tokens={[row('paid', 'FEE')]}
        pendingRows={['paid', 'received']}
      />,
    );

    expect(screen.getByText('FEE')).toBeTruthy();
    expect(
      screen.getByTestId('fusion-transfer-summary-skeleton-paid'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('fusion-transfer-summary-skeleton-received'),
    ).toBeTruthy();
  });

  it('drops the skeleton for a resolved primary row', () => {
    render(
      <SwappedTokenRows
        tokens={[row('paid', 'AAA')]}
        pendingRows={['received']}
      />,
    );

    expect(screen.getByText('AAA')).toBeTruthy();
    expect(
      screen.queryByTestId('fusion-transfer-summary-skeleton-paid'),
    ).toBeNull();
    expect(
      screen.getByTestId('fusion-transfer-summary-skeleton-received'),
    ).toBeTruthy();
  });

  it('renders only the resolved rows when nothing is pending', () => {
    render(
      <SwappedTokenRows
        tokens={[row('paid', 'AAA'), row('received', 'BBB')]}
        pendingRows={[]}
      />,
    );

    expect(screen.getByText('AAA')).toBeTruthy();
    expect(screen.getByText('BBB')).toBeTruthy();
    expect(screen.queryByText('loading')).toBeNull();
  });
});
