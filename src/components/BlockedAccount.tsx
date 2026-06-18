import React from 'react';
import { ShieldAlert } from 'lucide-react';
import LogoutButton from './LogoutButton';

interface BlockedAccountProps {
  reason?: string;
}

export default function BlockedAccount({ reason }: BlockedAccountProps) {
  return (
    <div className="min-h-screen bg-[#050b18] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Background Glows */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-red-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-red-900/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-sm flex flex-col items-center text-center relative z-10 bg-slate-900/50 p-8 rounded-[2rem] border border-red-500/20 backdrop-blur-xl shadow-2xl shadow-red-900/20">
        <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mb-6 border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
          <ShieldAlert className="w-12 h-12 text-red-500" />
        </div>
        
        <h1 className="text-3xl font-black mb-3 text-red-500 uppercase tracking-widest">
          Account Blocked
        </h1>
        
        <div className="w-16 h-1 bg-red-500/50 rounded-full mb-6" />

        <p className="text-slate-300 font-medium tracking-wide mb-6">
          Your account has been blocked by GO FAST Admin.
        </p>

        {reason && (
          <div className="w-full bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-8">
            <p className="text-xs text-red-400 font-bold uppercase tracking-widest mb-1">Reason</p>
            <p className="text-sm text-red-300 font-medium">{reason}</p>
          </div>
        )}

        <p className="text-sm text-slate-400 font-medium tracking-wide mb-8">
          Please contact support for assistance.
        </p>

        <div className="w-full">
          <LogoutButton className="w-full justify-center bg-slate-800 hover:bg-slate-700 text-white font-bold py-3.5 rounded-xl uppercase tracking-widest text-[11px] transition-all duration-300 shadow-lg hover:shadow-xl" />
        </div>
      </div>
    </div>
  );
}
