import { normalizeTokenAddress } from './normalizeTokenAddress';

describe('normalizeTokenAddress', () => {
  it('lowercases EVM addresses', () => {
    expect(
      normalizeTokenAddress(
        '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        'eip155:1',
      ),
    ).toBe('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48');
  });

  it('keeps the case of Solana addresses', () => {
    expect(
      normalizeTokenAddress(
        'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
      ),
    ).toBe('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  });

  it('keeps the case of Avalanche X/P asset IDs', () => {
    expect(
      normalizeTokenAddress(
        'FvwEAhmxKfeiG8SnEvq42hc6whRyY3EFYAvebMqDNDGCgxN5Z',
        'avax:imji8papUf2EhV3le337w1vgFauqkJg-',
      ),
    ).toBe('FvwEAhmxKfeiG8SnEvq42hc6whRyY3EFYAvebMqDNDGCgxN5Z');
  });
});
