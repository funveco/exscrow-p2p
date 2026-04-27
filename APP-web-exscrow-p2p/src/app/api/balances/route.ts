import { NextResponse } from 'next/server';
import { ethers } from 'ethers';

const ESCROW_ADDRESS = process.env.NEXT_PUBLIC_ESCROW_ADDRESS || '0x8A791620dd6260079BF849Dc5567aDC3F2FdC318';
const RPC_URL = process.env.NEXT_PUBLIC_ANVIL_RPC || 'http://127.0.0.1:8545';

const TOKENS: Record<string, string> = {
  TSDT: process.env.NEXT_PUBLIC_TSDT_ADDRESS || '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  TEUR: process.env.NEXT_PUBLIC_TEUR_ADDRESS || '0x0165878A594ca255338adfa4d48449f69242Eb8F',
  FUSD: process.env.NEXT_PUBLIC_FUSD_ADDRESS || '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  FEUR: process.env.NEXT_PUBLIC_FEUR_ADDRESS || '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
};

const ERC20_ABI = [
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)'
];

const provider = new ethers.JsonRpcProvider(RPC_URL);

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const address = url.searchParams.get('address');
    
    if (!address) {
      return NextResponse.json({ error: 'address required' }, { status: 400 });
    }

    const balances: Record<string, { balance: string; symbol: string; decimals: number }> = {};

    for (const [symbol, tokenAddr] of Object.entries(TOKENS)) {
      const token = new ethers.Contract(tokenAddr, ERC20_ABI, provider);
      try {
        const balance = await token.balanceOf(address);
        const decimals = await token.decimals();
        const tokenSymbol = await token.symbol();
        balances[symbol] = {
          balance: balance.toString(),
          symbol: tokenSymbol,
          decimals: Number(decimals),
        };
      } catch {
        balances[symbol] = {
          balance: '0',
          symbol: symbol,
          decimals: 18,
        };
      }
    }

    return NextResponse.json({ address, balances });
  } catch (err: any) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}