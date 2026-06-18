import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function BackButton({ onClick, className }: { onClick?: () => void, className?: string }) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }
    
    // Normal browser navigation
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <button
      onClick={handleBack}
      className={className || "absolute top-4 left-4 z-[90] min-w-[48px] min-h-[48px] w-12 h-12 pointer-events-auto rounded-full bg-slate-900/60 backdrop-blur-md flex items-center justify-center hover:bg-slate-800/80 transition-all border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.15)] group cursor-pointer"}
    >
      <ChevronLeft className="w-6 h-6 text-white group-hover:-translate-x-0.5 transition-transform drop-shadow-md pr-0.5" />
    </button>
  );
}
