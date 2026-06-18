import React from 'react';
import { LogOut } from 'lucide-react';
import { useLogoutModal } from '../context/LogoutModalContext';

export default function LogoutButton({ className, style }: { className?: string, style?: React.CSSProperties }) {
  const { showLogoutModal } = useLogoutModal();

  return (
    <button
      onClick={showLogoutModal}
      style={style ? { ...style } : { position: 'absolute', top: '16px', right: '48px', zIndex: 50 }}
      className={`flex items-center h-[36px] px-3.5 rounded-full bg-[#050b18]/80 backdrop-blur-md justify-center gap-1.5 hover:bg-[#0f1d35] transition-all duration-300 border border-yellow-500/30 shadow-lg hover:shadow-[0_0_12px_rgba(234,179,8,0.3)] hover:border-yellow-500/60 group ${className || ''}`}
    >
      <LogOut className="w-[14px] h-[14px] text-yellow-500/90 group-hover:-translate-x-0.5 transition-transform" />
      <span className="text-xs font-medium text-yellow-500/90 tracking-wide pr-0.5 group-hover:text-yellow-400 transition-colors">Logout</span>
    </button>
  );
}
