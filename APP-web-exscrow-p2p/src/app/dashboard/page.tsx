'use client';
import { useState, useEffect } from 'react';
import { useMetaMask } from '@/hooks/useMetaMask';

const TOKEN_INFO: Record<string, { name: string; symbol: string }> = {
  '0x5FbDB2315678afecb367f032d93F642f64180aa3': { name: 'Test USD Token', symbol: 'TSDT' },
  '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512': { name: 'Test Euro Token', symbol: 'TEUR' },
  '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0': { name: 'Faucet USD', symbol: 'FUSD' },
  '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9': { name: 'Faucet Euro', symbol: 'FEUR' },
};

const ESCROW_ADDRESS = '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9';

interface Request {
  id: string;
  requester: string;
  token: string;
  amount: string;
  status: string;
  createdAt: string;
  processedAt: string;
}

interface Balance {
  balance: string;
  symbol: string;
  decimals: number;
}

export default function DashboardPage() {
  const { account, isConnected, connect, isConnecting, error: metamaskError, isMetaMask } = useMetaMask();
  const [requests, setRequests] = useState<Request[]>([]);
  const [balances, setBalances] = useState<Record<string, Balance>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now());

  const fetchData = async (address: string) => {
    try {
      const [reqRes, balRes] = await Promise.all([
        fetch('/api/requests?address=' + address),
        fetch('/api/balances?address=' + address)
      ]);
      const reqData = await reqRes.json();
      const balData = await balRes.json();
      setRequests(reqData.requests || []);
      setBalances(balData.balances || {});
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (account) {
      fetchData(account);
    }
  }, [account]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    if (!account) return;
    const interval = setInterval(() => {
      fetchData(account);
    }, 10000);
    return () => clearInterval(interval);
  }, [account]);

  const handleRefresh = () => {
    setLoading(true);
    if (account) fetchData(account);
  };

  const getTokenSymbol = (address: string) => {
    return TOKEN_INFO[address]?.symbol || address.slice(0, 8);
  };

  const formatAmount = (amt: string) => {
    // Show as human-readable (divide by 10^18)
    const num = parseFloat(amt) / 1e18;
    return num === 0 ? '0' : num.toLocaleString(undefined, { maximumFractionDigits: 0 });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'text-green-400';
      case 'rejected': return 'text-red-400';
      default: return 'text-yellow-400';
    }
  };

  const totalAccepted = requests
    .filter((r) => r.status === 'accepted')
    .reduce((sum, r) => sum + BigInt(r.amount), 0n);

  if (!isMetaMask) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">MetaMask Required</h2>
          <p>Please install MetaMask browser extension to view your dashboard.</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-3xl font-bold text-white mb-8">📊 Dashboard</h1>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
          <p className="text-gray-300 mb-4">Connect your MetaMask wallet to view your dashboard.</p>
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
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-white mb-8">
        📊 Dashboard
        <button onClick={handleRefresh} className="ml-4 text-sm bg-gray-600 px-3 py-1 rounded">
          Refresh
        </button>
      </h1>
      
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 mb-6">
        <h2 className="text-xl font-bold text-white mb-4">Account Summary</h2>
        <p className="text-gray-400">Address: <span className="text-gray-300 font-mono text-sm">{account}</span></p>
        <p className="text-gray-400">Escrow: <span className="text-gray-300 font-mono text-sm">{ESCROW_ADDRESS}</span></p>
        <p className="text-gray-400 mt-2">
          Total Received: <span className="text-green-400 font-bold">{totalAccepted.toString()}</span> tokens
        </p>
        
        <h3 className="text-lg font-bold text-white mt-4 mb-2">Token Balances</h3>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(balances).map(([symbol, data]) => {
            const bal = BigInt(data.balance);
            const decimals = BigInt(data.decimals) || BigInt(18);
            const display = bal / (BigInt(10) ** decimals);
            return (
              <div key={symbol} className="bg-gray-700 rounded p-2">
                <p className="text-gray-300 text-sm">{data.symbol}</p>
                <p className="text-white font-bold">{display.toString()}</p>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg">
          {error}
        </div>
      )}

      <h2 className="text-xl font-bold text-white mb-4">My Requests</h2>
      
      {loading ? (
        <p className="text-gray-400">Loading...</p>
      ) : requests.length === 0 ? (
        <p className="text-gray-400">No requests found</p>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="bg-gray-800 border border-gray-700 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-white font-bold">Request #{req.id}</p>
                  <p className="text-gray-400">Token: <span className="text-gray-300">{getTokenSymbol(req.token)}</span></p>
                  <p className="text-gray-400">Amount: <span className="text-white font-bold">{formatAmount(req.amount)}</span></p>
                </div>
                <span className={getStatusColor(req.status)}>{req.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}