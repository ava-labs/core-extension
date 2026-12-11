// Token addresses are case-insensitive only on EVM (eip155) chains, where they
// are hex. Every other VM (Solana base58 mints, Avalanche X/P asset IDs,
// Bitcoin) is case-sensitive and must be preserved as-is.
export const normalizeTokenAddress = (
  address: string,
  caip2Id: string,
): string => (caip2Id.startsWith('eip155:') ? address.toLowerCase() : address);
