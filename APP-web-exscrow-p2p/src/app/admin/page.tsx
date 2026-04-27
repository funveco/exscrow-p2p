'use client';
import { useState, useEffect } from 'react';
import { useMetaMask } from '@/hooks/useMetaMask';

const TOKEN_INFO: Record<string, string> = {
  [process.env.NEXT_PUBLIC_TSDT_ADDRESS || '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707']: 'TSDT',
  [process.env.NEXT_PUBLIC_TEUR_ADDRESS || '0x0165878A594ca255338adfa4d48449f69242Eb8F']: 'TEUR',
  [process.env.NEXT_PUBLIC_FUSD_ADDRESS || '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853']: 'FUSD',
  [process.env.NEXT_PUBLIC_FEUR_ADDRESS || '0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6']: 'FEUR',
};

interface Request {
  id: string;
  requester: string;
  token: string;
  amount: string;
  status: string;
  createdAt: string;
  processedAt: string;
}

const ADMIN_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

export default function AdminPage() {
  const { account, isConnected, connect, isConnecting, error: metamaskError, isMetaMask } = useMetaMask();
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = isConnected && account?.toLowerCase() === ADMIN_ADDRESS.toLowerCase();

  const fetchRequests = async () => {
    try {
      const res = await fetch('/api/admin/requests');
      const data = await res.json();
      setRequests(data.requests || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchRequests();
    }
  }, [isAdmin]);

  const handleProcess = async (requestId: number, accepted: boolean) => {
    setProcessing(requestId);
    setError(null);
    try {
      const res = await fetch('/api/admin/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, accepted }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to process request');
      await fetchRequests();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setProcessing(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'text-green-400';
      case 'rejected': return 'text-red-400';
      default: return 'text-yellow-400';
    }
  };

  const getTokenSymbol = (address: string) => {
    return TOKEN_INFO[address] || address.slice(0, 8);
  };

  const formatAmount = (amt: string) => {
    // Show as human-readable (divide by 10^18)
    const num = parseFloat(amt) / 1e18;
    return num === 0 ? '0' : num.toLocaleString(undefined, { maximumFractionDigits: 0 });
  };

  if (!isMetaMask) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">MetaMask Required</h2>
          <p>Please install MetaMask browser extension to access this page.</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-3xl font-bold text-white mb-8">⚙️ Admin - Token Requests</h1>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
          <p className="text-gray-300 mb-4">Connect your MetaMask wallet to view and manage token requests.</p>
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

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-3xl font-bold text-white mb-8">⚙️ Admin - Token Requests</h1>
        <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-lg p-6">
          <h2 className="text-xl font-bold mb-4">Access Denied</h2>
          <p>Connected account: <span className="font-mono">{account}</span></p>
          <p className="mt-2">Admin address required: <span className="font-mono">{ADMIN_ADDRESS}</span></p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-white mb-8">⚙️ Admin - Token Requests</h1>
      
      {error && (
        <div className="mb-4 p-4 bg-red-900/50 border border-red-700 text-red-300 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-gray-400">Loading...</p>
      ) : requests.length === 0 ? (
        <p className="text-gray-400">No requests found</p>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="bg-gray-800 border border-gray-700 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-white font-bold">Request #{req.id}</p>
                  <p className="text-gray-400">Requester: <span className="text-gray-300 font-mono">{req.requester.slice(0, 10)}...</span></p>
                  <p className="text-gray-400">Token: <span className="text-gray-300">{getTokenSymbol(req.token)}</span></p>
                  <p className="text-gray-400">Amount: <span className="text-white font-bold">{formatAmount(req.amount)}</span></p>
                  <p className="text-gray-400">Status: <span className={getStatusColor(req.status)}>{req.status}</span></p>
                </div>
                {req.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleProcess(Number(req.id), true)}
                      disabled={processing === Number(req.id)}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                    >
                      {processing === Number(req.id) ? 'Processing...' : 'Accept'}
                    </button>
                    <button
                      onClick={() => handleProcess(Number(req.id), false)}
                      disabled={processing === Number(req.id)}
                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}