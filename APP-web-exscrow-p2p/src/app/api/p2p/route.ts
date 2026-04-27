import { NextResponse } from 'next/server';
import { ethers } from 'ethers';

const P2P_EXCHANGE_ADDRESS = process.env.NEXT_PUBLIC_P2P_EXCHANGE_ADDRESS || '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0';
const RPC_URL = process.env.NEXT_PUBLIC_ANVIL_RPC || 'http://127.0.0.1:8545';

const P2P_ABI = [
  'function createOperation(address tokenOffered, uint256 amountOffered, address tokenWanted, uint256 amountWanted) external returns (uint256)',
  'function fillOperation(uint256 operationId) external',
  'function cancelOperation(uint256 operationId) external',
  'function operationCount() external view returns (uint256)',
  'function getOperation(uint256) external view returns (uint256, address, address, uint256, address, uint256, bool, uint256, address)'
];

const TOKEN_ADDRESSES: Record<string, string> = {
  TSDT: process.env.NEXT_PUBLIC_TSDT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  TEUR: process.env.NEXT_PUBLIC_TEUR_ADDRESS || '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
  FUSD: process.env.NEXT_PUBLIC_FUSD_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  FEUR: process.env.NEXT_PUBLIC_FEUR_ADDRESS || '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
};

const provider = new ethers.JsonRpcProvider(RPC_URL);
const p2pInterface = new ethers.Interface(P2P_ABI);

async function getOperationCount(): Promise<bigint> {
  try {
    const data = p2pInterface.encodeFunctionData('operationCount');
    const result = await provider.call({ to: P2P_EXCHANGE_ADDRESS, data });
    if (!result || result === '0x') return 0n;
    return p2pInterface.decodeFunctionResult('operationCount', result)[0];
  } catch {
    return 0n;
  }
}

async function getOperation(id: number): Promise<any | null> {
  try {
    const data = p2pInterface.encodeFunctionData('getOperation', [id]);
    const result = await provider.call({ to: P2P_EXCHANGE_ADDRESS, data });
    if (!result || result === '0x') return null;
    return p2pInterface.decodeFunctionResult('getOperation', result);
  } catch {
    return null;
  }
}

function getP2PExchange(signer?: ethers.Signer) {
  return new ethers.Contract(P2P_EXCHANGE_ADDRESS, P2P_ABI, signer || provider);
}

function parseOperation(op: any) {
  return {
    id: op[0].toString(),
    creator: op[1],
    tokenOffered: op[2],
    amountOffered: op[3].toString(),
    tokenWanted: op[4],
    amountWanted: op[5].toString(),
    isActive: Boolean(op[6]),
    createdAt: op[7].toString(),
    filledBy: op[8] || '0x0000000000000000000000000000000000000000',
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const address = url.searchParams.get('address');
    console.log('[API] P2P address:', P2P_EXCHANGE_ADDRESS);
    console.log('[API] RPC URL:', RPC_URL);
    
    const count = await getOperationCount();
    console.log('[API] Operation count:', count.toString());
    const operations: any[] = [];
    
    for (let i = 1; i <= Number(count); i++) {
      const op = await getOperation(i);
      if (!op) continue;
      
      const parsed = parseOperation(op);
      
      if (parsed.isActive && (!address || parsed.creator.toLowerCase() === address.toLowerCase())) {
        operations.push(parsed);
      }
    }
    
    return NextResponse.json({ operations });
  } catch (err: any) {
    console.error('[API] Error:', err);
    return NextResponse.json({ operations: [], error: String(err) });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, operationId, tokenOffered, amountOffered, tokenWanted, amountWanted } = body;
    
    const signer = new ethers.Wallet(
      '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
      provider
    );
    
    const p2p = getP2PExchange(signer);
    
    if (action === 'create') {
      if (!tokenOffered || !amountOffered || !tokenWanted || !amountWanted) {
        return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
      }
      
      const amountOfferedWei = (BigInt(amountOffered) * BigInt(10 ** 18)).toString();
      const amountWantedWei = (BigInt(amountWanted) * BigInt(10 ** 18)).toString();
      
      const tx = await p2p.createOperation(
        TOKEN_ADDRESSES[tokenOffered] || tokenOffered,
        amountOfferedWei,
        TOKEN_ADDRESSES[tokenWanted] || tokenWanted,
        amountWantedWei
      );
      const receipt = await tx.wait();
      
      return NextResponse.json({ success: true, txHash: receipt.hash });
    }
    
    if (action === 'fill') {
      if (!operationId) {
        return NextResponse.json({ error: 'operationId required' }, { status: 400 });
      }
      
      const tx = await p2p.fillOperation(operationId);
      await tx.wait();
      
      return NextResponse.json({ success: true });
    }
    
    if (action === 'cancel') {
      if (!operationId) {
        return NextResponse.json({ error: 'operationId required' }, { status: 400 });
      }
      
      const tx = await p2p.cancelOperation(operationId);
      await tx.wait();
      
      return NextResponse.json({ success: true });
    }
    
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    console.error('[API] Error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}