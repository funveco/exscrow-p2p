'use client';
import { useState, useEffect } from 'react';
import { ethers, BrowserProvider } from 'ethers';

const TOKENS = ['TSDT', 'TEUR'];
const TOKEN_ADDRESSES: Record<string,string> = {
  TSDT: typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_TSDT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3') : '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  TEUR: typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_TEUR_ADDRESS || '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512') : '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
};

const P2P_EXCHANGE_ADDRESS = typeof window !== 'undefined' ? (process.env.NEXT_PUBLIC_P2P_EXCHANGE_ADDRESS || '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0') : '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0';
const P2P_ABI = [
  'function createOperation(address tokenOffered, uint256 amountOffered, address tokenWanted, uint256 amountWanted) external returns (uint256)',
  'function fillOperation(uint256 operationId) external',
  'function cancelOperation(uint256 operationId) external',
];

const ERC20_ABI = [
  'function approve(address spender, uint256 amount) external returns (bool)',
  'function allowance(address owner, address spender) external view returns (uint256)',
];

interface Op {
  id: string;
  creator: string;
  tokenOffered: string;
  amountOffered: string;
  tokenWanted: string;
  amountWanted: string;
  isActive: boolean;
}

export default function ExchangePage() {
  const [acc, setAcc] = useState<string | null>(null);
  const [tab, setTab] = useState<'create' | 'browse' | 'mine'>('browse');
  const [ops, setOps] = useState<Op[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [tokenOffered, setTokenOffered] = useState('TSDT');
  const [amountOffered, setAmountOffered] = useState('');
  const [tokenWanted, setTokenWanted] = useState('TEUR');
  const [amountWanted, setAmountWanted] = useState('');

  useEffect(() => {
    const checkAccount = async () => {
      if (window.ethereum) {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        setAcc(accounts[0] || null);
      }
    };
    checkAccount();
    
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
        setAcc(accounts[0] || null);
      });
    }
  }, []);

  const loadOps = async () => {
    setLoading(true);
    try {
      // For "mine", filter by creator. For "browse", get all operations
      const url = tab === 'mine' && acc ? `/api/p2p?address=${acc}` : '/api/p2p';
      const res = await fetch(url);
      const data = await res.json();
      setOps(data.operations || []);
    } catch (e: any) {
      setError(e.message);
    }
    setLoading(false);
  };

  // Watch for account changes
  useEffect(() => {
    if (acc && (tab === 'browse' || tab === 'mine')) {
      loadOps();
    }
  }, [acc, tab]);

  const connect = async () => {
    if (!window.ethereum) return;
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    setAcc(accounts[0] || null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const userAddr = await signer.getAddress();
      const amountOfferedWei = (BigInt(amountOffered) * BigInt(10 ** 18)).toString();
      const amountWantedWei = (BigInt(amountWanted) * BigInt(10 ** 18)).toString();
      
      // First, check and set allowance
      const token = new ethers.Contract(TOKEN_ADDRESSES[tokenOffered], ERC20_ABI, signer);
      const currentAllowance = await token.allowance(userAddr, P2P_EXCHANGE_ADDRESS);
      
      if (BigInt(currentAllowance.toString()) < BigInt(amountOfferedWei)) {
        setSuccess('Approving tokens...');
        const approveTx = await token.approve(P2P_EXCHANGE_ADDRESS, ethers.MaxUint256);
        await approveTx.wait();
      }
      
      const p2p = new ethers.Contract(P2P_EXCHANGE_ADDRESS, P2P_ABI, signer);
      const tx = await p2p.createOperation(
        TOKEN_ADDRESSES[tokenOffered],
        amountOfferedWei,
        TOKEN_ADDRESSES[tokenWanted],
        amountWantedWei
      );
      setSuccess('Offer created! Tx: ' + tx.hash);
      setAmountOffered('');
      setAmountWanted('');
      setTab('mine');
      loadOps();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFill = async (op: Op) => {
    setError(null);
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const userAddr = await signer.getAddress();
      
      // Approve wanted token first
      const tokenWantedAddr = Object.entries(TOKEN_ADDRESSES).find(([k, v]) => 
        v.toLowerCase() === op.tokenWanted.toLowerCase()
      )?.[1] || op.tokenWanted;
      
      if (tokenWantedAddr) {
        const token = new ethers.Contract(tokenWantedAddr, ERC20_ABI, signer);
        const currentAllowance = await token.allowance(userAddr, P2P_EXCHANGE_ADDRESS);
        if (BigInt(currentAllowance.toString()) < BigInt(op.amountWanted)) {
          setSuccess('Approving tokens...');
          const approveTx = await token.approve(P2P_EXCHANGE_ADDRESS, ethers.MaxUint256);
          await approveTx.wait();
        }
      }
      
      const p2p = new ethers.Contract(P2P_EXCHANGE_ADDRESS, P2P_ABI, signer);
      const tx = await p2p.fillOperation(Number(op.id));
      await tx.wait();
      setSuccess('Offer accepted!');
      setTab('browse');
      loadOps();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id: number) => {
    setError(null);
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const p2p = new ethers.Contract(P2P_EXCHANGE_ADDRESS, P2P_ABI, signer);
      const tx = await p2p.cancelOperation(id);
      await tx.wait();
setSuccess('Offer cancelled!');
      loadOps();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const getSymbol = (addr: string) => addr?.slice(0, 6) || '???';
  const formatAmount = (amt: string) => (BigInt(amt || 0) / BigInt(1e18)).toString();

  if (!acc) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold text-white mb-8">Exchange</h1>
        <button onClick={connect} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg">
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-white mb-8">Exchange</h1>

      <div className="bg-gray-800 p-4 rounded-lg mb-6 text-gray-300 text-sm">
        <p><span className="text-white font-semibold">Create</span> - Crea una oferta de intercambio (ej. "ofrezco 100 TSDT por 100 TEUR")</p>
        <p><span className="text-white font-semibold">Browse</span> - Ve todas las ofertas activas de otros usuarios</p>
        <p><span className="text-white font-semibold">Mine</span> - Ve tus ofertas creadas</p>
      </div>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setTab('create')} className={`px-4 py-2 rounded-lg ${tab === 'create' ? 'bg-blue-600' : 'bg-gray-700'}`}>Create</button>
        <button onClick={() => setTab('browse')} className={`px-4 py-2 rounded-lg ${tab === 'browse' ? 'bg-blue-600' : 'bg-gray-700'}`}>Browse</button>
        <button onClick={() => setTab('mine')} className={`px-4 py-2 rounded-lg ${tab === 'mine' ? 'bg-blue-600' : 'bg-gray-700'}`}>Mine</button>
      </div>

      {error && <div className="mb-4 p-4 bg-red-900 text-red-300 rounded-lg">{error}</div>}
      {success && <div className="mb-4 p-4 bg-green-900 text-green-300 rounded-lg">{success}</div>}

      {tab === 'create' && (
        <form onSubmit={handleCreate} className="space-y-4 bg-gray-800 p-6 rounded-lg">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-300 mb-2">You Offer</label>
              <select value={tokenOffered} onChange={(e) => setTokenOffered(e.target.value)} className="w-full bg-gray-700 p-3 rounded-lg">
                {TOKENS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-gray-300 mb-2">Amount</label>
              <input type="number" value={amountOffered} onChange={(e) => setAmountOffered(e.target.value)} placeholder="Amount" className="w-full bg-gray-700 p-3 rounded-lg" />
            </div>
          </div>
          
          <div className="text-center text-gray-400">for</div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-300 mb-2">You Want</label>
              <select value={tokenWanted} onChange={(e) => setTokenWanted(e.target.value)} className="w-full bg-gray-700 p-3 rounded-lg">
                {TOKENS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-gray-300 mb-2">Amount Wanted</label>
              <input type="number" value={amountWanted} onChange={(e) => setAmountWanted(e.target.value)} placeholder="Amount" className="w-full bg-gray-700 p-3 rounded-lg" />
            </div>
          </div>
          
          <button type="submit" disabled={!amountOffered || !amountWanted} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg disabled:opacity-50">
            Create Offer
          </button>
        </form>
      )}

      {(tab === 'browse' || tab === 'mine') && (
        <div className="space-y-4">
          {loading ? <p className="text-gray-400">Loading...</p> : ops.length === 0 ? <p className="text-gray-400">No active offers</p> : ops.map(op => {
            const isCreator = op.creator.toLowerCase() === acc?.toLowerCase();
            const isFilled = op.filledBy && op.filledBy !== '0x0000000000000000000000000000000000000000';
            const showAccept = !isCreator && !isFilled;
            return (
              <div key={op.id} className="bg-gray-800 p-4 rounded-lg flex justify-between items-center">
                <div>
                  <p className="text-white font-bold">Offer #{op.id} {isFilled && <span className="text-red-400 text-sm">(Filled)</span>}</p>
                  <p className="text-gray-400">{getSymbol(op.tokenOffered)} {formatAmount(op.amountOffered)} ↔ {getSymbol(op.tokenWanted)} {formatAmount(op.amountWanted)}</p>
                  <p className="text-gray-500 text-sm">{op.creator.slice(0, 6)}...{op.creator.slice(-4)}</p>
                </div>
                {tab === 'mine' && isCreator && !isFilled ? (
                  <button onClick={() => handleCancel(Number(op.id))} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg">Cancel</button>
                ) : showAccept ? (
                  <button onClick={() => handleFill(op)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg">Accept</button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}