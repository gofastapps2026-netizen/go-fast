import React from 'react';

export default function AdBanner() {
  return (
    <div className="fixed top-0 left-0 right-0 h-12 bg-[#050b18]/80 backdrop-blur-xl border-b border-white/5 z-50 flex items-center justify-center shadow-lg pointer-events-none">
      <div className="flex items-center gap-3 w-full max-w-sm px-4">
        <span className="text-[9px] font-extrabold text-slate-500 tracking-wider border border-slate-700/50 px-1.5 py-0.5 rounded-sm uppercase">AD</span>
        <div className="flex-1 bg-white/5 rounded flex items-center justify-center h-7 border border-white/10 border-dashed relative overflow-hidden">
           <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-[shimmer_2s_infinite]" />
           <span className="text-[11px] text-slate-400 font-medium tracking-wide">AdMob Placeholder</span>
        </div>
      </div>
    </div>
  );
}
