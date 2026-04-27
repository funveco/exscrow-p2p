import { NextResponse } from 'next/server';
import { ethers } from 'ethers';

const ESCROW_ADDRESS = process.env.NEXT_PUBLIC_ESCROW_ADDRESS || '0x8A791620dd6260079BF849Dc5567aDC3F2FdC318';
const RPC_URL = process.env.NEXT_PUBLIC_ANVIL_RPC || 'http://127.0.0.1:8545';

const ESCROW_ABI = [
  'function requestToken(address token, uint256 amount) external returns (uint256)',
  'function requestCount() view returns (uint256)',
  'function tokenRequests(uint256) view returns (uint256 id, address requester, address token, uint256 amount, uint8 status, uint256 createdAt, uint256 processedAt)'
];

const provider = new ethers.JsonRpcProvider(RPC_URL);

function getEscrow() {
  return new ethers.Contract(ESCROW_ADDRESS, ESCROW_ABI, provider);
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const address = url.searchParams.get('address');
    const escrow = getEscrow();
    const requests: any[] = [];
    
    const count = await escrow.requestCount();
    for (let i = 1; i <= parseInt(count.toString()); i++) {
      const req = await escrow.tokenRequests(i);
      const statusList = ['pending', 'accepted', 'rejected'];
      const sIdx = Number(req[4]);
      const requester = req[1].toLowerCase();
      
      // Filter by address if provided, otherwise return all
      if (!address || requester === address.toLowerCase()) {
        requests.push({
          id: req[0].toString(),
          requester: req[1],
          token: req[2],
          amount: req[3].toString(),
          status: statusList[sIdx] || 'pending',
          createdAt: req[5].toString(),
          processedAt: req[6].toString(),
        });
      }
    }
    
    return NextResponse.json({ requests });
  } catch (err: any) {
    console.error('[API] Error:', err);
    return NextResponse.json({ requests: [], error: String(err) });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { requester, token, amount } = body;
    
    if (!requester || !token || !amount) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    
    const signer = new ethers.Wallet(
      '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
      provider
    );
    
    const escrow = new ethers.Contract(ESCROW_ADDRESS, ESCROW_ABI, signer);
    const tx = await escrow.requestToken(token, amount);
    const receipt = await tx.wait();
    
    return NextResponse.json({ success: true, txHash: receipt.hash });
  } catch (err: any) {
    console.error('[API] Error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}