'use client';
import { useState } from 'react';
import { useMetaMask } from '@/hooks/useMetaMask';
import { ethers } from 'ethers';

const ESCROW_ADDRESS = process.env.NEXT_PUBLIC_ESCROW_ADDRESS || '0x8A791620dd6260079BF849Dc5567aDC3F2FdC318';
const ESCROW_ABI = [
  'function requestToken(address token, uint256 amount) external returns (uint256)'
];

const TOKEN_ADDRESSES: Record<string, string> = {
  TSDT: process.env.NEXT_PUBLIC_TSDT_ADDRESS || '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  TEUR: process.env.NEXT_PUBLIC_TEUR_ADDRESS || '0x0165878A594ca255338adfa4d48449f69242Eb8F',
  FUSD: process.env.NEXT_PUBLIC_FUSD_ADDRESS || '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  FEUR: process.env.NEXT_PUBLIC_FEUR_ADDRESS || '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6',
};

export default function RequestPage() {
  const { account, isConnected, connect, isConnecting, error: metamaskError, isMetaMask } = useMetaMask();
  const [token, setToken] = useState('TSDT');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Get provider from MetaMask
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      
      // Convert human-readable amount to wei (multiply by 10^18)
      const amountWei = (BigInt(amount) * BigInt(10 ** 18)).toString();
      
      // Create contract and call requestToken
      const escrow = new ethers.Contract(ESCROW_ADDRESS, ESCROW_ABI, signer);
      const tx = await escrow.requestToken(TOKEN_ADDRESSES[token], amountWei);
      
      setResult({ txHash: tx.hash });
    } catch (err: any) {
      setError(err.message || 'Transaction failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isMetaMask) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">MetaMask Required</h2>
          <p>Please install MetaMask browser extension to request tokens.</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-3xl font-bold text-white mb-8">📤 Request Tokens</h1>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
          <p className="text-gray-300 mb-4">Connect your MetaMask wallet to request tokens.</p>
          <button
            onClick={connect}
            disabled={isConnecting}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg disabled:opacity-50"
          >
            {isConnecting ? 'Connecting...' : 'Connect MetaMask'}
          </button>
          {metamaskError && (
            <p className="text-red-400 mt-4">{metamaskError}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-white mb-8">📤 Request Tokens</h1>
      
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 mb-6">
        <p className="text-gray-400">Connected: <span className="text-green-400 font-mono">{account?.slice(0, 6)}...{account?.slice(-4)}</span></p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-gray-300 mb-2">Token</label>
          <select
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-3"
          >
            {Object.keys(TOKEN_ADDRESSES).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        
        <div>
          <label className="block text-gray-300 mb-2">Amount</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Enter amount"
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-3"
          />
        </div>
        
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg disabled:opacity-50"
        >
          {loading ? 'Confirm in MetaMask...' : 'Submit Request'}
        </button>
      </form>

      {error && (
        <div className="mt-4 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-4 p-4 bg-green-900/50 border border-green-700 text-green-300 rounded-lg">
          Request submitted! Tx: {result.txHash}
        </div>
      )}
    </div>
  );
}