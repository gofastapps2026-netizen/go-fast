import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import BackButton from '../components/BackButton';
import { Wallet, History, ArrowDownToLine, Clock, CheckCircle2, XCircle, Search, Filter, Image as ImageIcon } from 'lucide-react';
import { format } from 'date-fns';

type RequestStatus = 'pending' | 'approved' | 'rejected';

interface WalletRequest {
  id: string;
  amount: number;
  status: RequestStatus;
  createdAt: any;
  updatedAt: any;
  transactionId?: string;
  screenshotUrl?: string;
}

export default function WalletHistory() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [requests, setRequests] = useState<WalletRequest[]>([]);
  const [filter, setFilter] = useState<'all' | RequestStatus>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'wallet_recharge_requests'),
      where('driverId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let historyData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as WalletRequest[];
      
      // Sort locally to avoid needing a composite index in Firestore
      historyData.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
      });

      setRequests(historyData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching wallet history:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredRequests = requests.filter(req => filter === 'all' || req.status === filter);
  
  // Calculate total lifetime recharged (only approved)
  const totalRecharged = requests
    .filter(req => req.status === 'approved')
    .reduce((sum, req) => sum + (Number(req.amount) || 0), 0);

  return (
    <div className="min-h-screen bg-[#050b18] text-white flex flex-col font-sans relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute top-0 inset-x-0 h-64 bg-slate-900/50 rounded-b-[3rem] border-b border-slate-800/80 pointer-events-none" />
      <div className="absolute top-0 right-0 w-64 h-64 bg-yellow-400/5 rounded-full blur-3xl -mt-20 -mr-20 pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 p-5 flex items-center justify-between pb-6">
        <BackButton />
        <div className="flex-1 right-3 relative">
           <h1 className="text-xl font-black text-center tracking-widest uppercase">Wallet History</h1>
        </div>
      </header>

      {/* Dashboard Stats */}
      <div className="px-5 relative z-10 mb-6">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 border-2 border-slate-700/80 rounded-3xl p-6 shadow-2xl relative overflow-hidden text-center">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-yellow-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="inline-flex items-center justify-center w-12 h-12 bg-slate-800 rounded-full mb-3 shadow-[0_0_15px_rgba(234,179,8,0.15)] border border-slate-700 relative z-10">
            <Wallet className="w-6 h-6 text-yellow-400" />
          </div>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-1 relative z-10">Total Recharge</p>
          <p className="text-4xl font-black text-white relative z-10">
            ₹{totalRecharged.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="px-5 mb-4 relative z-10">
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setFilter('all')}
            className={`shrink-0 px-5 py-2 rounded-full font-bold text-xs uppercase tracking-wider transition-all duration-300 ${
              filter === 'all' 
                ? 'bg-yellow-400 text-black shadow-[0_4px_14px_0_rgba(234,179,8,0.39)]' 
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`shrink-0 px-5 py-2 rounded-full font-bold text-xs uppercase tracking-wider transition-all duration-300 flex items-center gap-1.5 ${
              filter === 'pending'
                ? 'bg-yellow-400 text-black shadow-[0_4px_14px_0_rgba(234,179,8,0.39)]'
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Pending
          </button>
          <button
            onClick={() => setFilter('approved')}
            className={`shrink-0 px-5 py-2 rounded-full font-bold text-xs uppercase tracking-wider transition-all duration-300 flex items-center gap-1.5 ${
              filter === 'approved'
                ? 'bg-yellow-400 text-black shadow-[0_4px_14px_0_rgba(234,179,8,0.39)]'
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Approved
          </button>
          <button
            onClick={() => setFilter('rejected')}
            className={`shrink-0 px-5 py-2 rounded-full font-bold text-xs uppercase tracking-wider transition-all duration-300 flex items-center gap-1.5 ${
              filter === 'rejected'
                ? 'bg-yellow-400 text-black shadow-[0_4px_14px_0_rgba(234,179,8,0.39)]'
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 px-5 pb-10 overflow-y-auto relative z-10 scrollbar-none">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-slate-800 border-t-yellow-400 rounded-full animate-spin mb-4" />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-sm">Loading History...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 bg-slate-900/40 rounded-3xl border border-slate-800/50 backdrop-blur-sm mt-4">
            <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mb-4">
              <History className="w-8 h-8 text-slate-500" />
            </div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-sm text-center">No Records Found</p>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {filteredRequests.map((req) => (
                <motion.div
                  key={req.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-2xl font-black text-white tracking-tight">₹{req.amount}</span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        {req.createdAt?.toDate ? format(req.createdAt.toDate(), 'dd MMM yyyy, hh:mm a') : 'Pending Time...'}
                      </span>
                    </div>

                    <div className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5
                      ${req.status === 'approved' ? 'bg-[#4ade80]/10 text-[#4ade80] border border-[#4ade80]/20' : 
                        req.status === 'rejected' ? 'bg-red-500/10 text-red-500 border border-red-500/20' : 
                        'bg-yellow-400/10 text-yellow-400 border border-yellow-400/20'}
                    `}>
                      {req.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                      {req.status === 'rejected' && <XCircle className="w-3 h-3" />}
                      {req.status === 'pending' && <Clock className="w-3 h-3" />}
                      {req.status}
                    </div>
                  </div>

                  {req.status !== 'pending' && req.updatedAt && (
                    <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                        {req.status === 'approved' ? 'Approved On' : 'Rejected On'}
                      </span>
                      <span className="text-xs text-slate-300 font-medium tracking-wide">
                        {req.updatedAt?.toDate ? format(req.updatedAt.toDate(), 'dd MMM yyyy, hh:mm a') : 'Unknown'}
                      </span>
                    </div>
                  )}

                  {req.transactionId && (
                    <div className="mt-2 text-[10px] text-slate-500 font-medium bg-slate-800/50 py-1.5 px-3 rounded-lg flex items-center justify-between">
                      <span className="tracking-widest uppercase">TXN ID</span>
                      <span className="font-mono text-slate-400">{req.transactionId}</span>
                    </div>
                  )}

                  {req.screenshotUrl && (
                    <div className="mt-3 overflow-hidden rounded-xl border border-slate-800/80">
                      <img src={req.screenshotUrl} alt="Recharge screenshot" className="w-full h-32 object-cover opacity-80" />
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
