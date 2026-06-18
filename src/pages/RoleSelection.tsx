import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { Zap, User, Car, Loader2, ShieldAlert } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import LogoutButton from '../components/LogoutButton';

export default function RoleSelection() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, setRole, updateUserRole, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const blockBackRef = useRef(true);

  useEffect(() => {
    // Initial push state to let PopState occur
    window.history.pushState(null, '', window.location.href);

    const handlePopState = (e: PopStateEvent) => {
      if (blockBackRef.current) {
        // Prevent going back
        window.history.pushState(null, '', window.location.href);
        setShowExitDialog(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleConfirmExit = () => {
    blockBackRef.current = false;
    window.close();
    // Fallback if window.close is blocked by browser (common on mobile)
    window.history.go(-2);
  };

  const handleCancelExit = () => {
    setShowExitDialog(false);
  };

  const handleSelectRole = async (selectedRole: 'USER' | 'DRIVER' | 'ADMIN') => {
    setLoading(true);
    try {
      await Promise.race([
        updateUserRole(selectedRole),
        new Promise(resolve => setTimeout(resolve, 1000))
      ]);
    } catch (e) {
      console.error("Error setting role:", e);
    } finally {
      setLoading(false);
      if (selectedRole === 'USER') {
        navigate('/user/dashboard');
      } else if (selectedRole === 'DRIVER') {
        navigate('/driver/dashboard');
      } else if (selectedRole === 'ADMIN') {
        navigate('/admin/dashboard');
      }
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 bg-[#050b18] relative overflow-y-auto overflow-x-hidden scroll-smooth" style={{ WebkitOverflowScrolling: 'touch' }}>
      <div className="flex flex-col flex-1 px-4 pt-0 pb-6">
      {/* Background ambient glow */}
      <div className="fixed top-[-10%] left-[-10%] w-96 h-96 bg-yellow-400/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[10%] right-[-10%] w-96 h-96 bg-yellow-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* 2. Top Action Bar */}
      <div className="w-full flex justify-between items-center relative z-50 mb-1 px-1 mt-1">
         <div className="flex items-center min-w-[100px]">
           {user?.email === 'gofastapps2026@gmail.com' && (
             <button
               onClick={() => handleSelectRole('ADMIN')}
               className="flex items-center h-[32px] px-3 rounded-full bg-[#050b18]/80 backdrop-blur-md justify-center gap-1.5 hover:bg-[#0f1d35] transition-all duration-300 border border-yellow-500/30 shadow-lg hover:shadow-[0_0_12px_rgba(234,179,8,0.3)] hover:border-yellow-500/60 group shrink-0"
             >
               <ShieldAlert className="w-[14px] h-[14px] text-yellow-500/90" />
               <span className="text-xs font-medium text-yellow-500/90 tracking-wide pr-0.5 group-hover:text-yellow-400 transition-colors">ADMIN</span>
             </button>
           )}
         </div>
         <div className="flex items-center min-w-[100px] justify-end">
           <LogoutButton className="shrink-0" style={{ position: 'relative', top: 'auto', right: 'auto', zIndex: 'auto' }} />
         </div>
      </div>

      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#050b18]/80 backdrop-blur-sm z-[60] flex items-center justify-center flex-col gap-4"
          >
            <Loader2 className="w-12 h-12 text-yellow-400 animate-spin" />
            <p className="font-bold tracking-widest text-yellow-400">CONFIGURING...</p>
          </motion.div>
        )}

        {showExitDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f172a] border border-slate-700/50 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl"
            >
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-yellow-400/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-yellow-400/20">
                  <Zap className="w-8 h-8 text-yellow-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2 tracking-tight">Exit GO FAST</h3>
                <p className="text-slate-400 font-medium tracking-wide">
                  Are you sure you want to exit the app?
                </p>
              </div>
              <div className="flex border-t border-slate-800">
                <button
                  onClick={handleCancelExit}
                  className="flex-1 py-4 text-slate-300 font-bold tracking-wide hover:bg-slate-800/50 transition-colors"
                >
                  NO
                </button>
                <div className="w-px bg-slate-800" />
                <button
                  onClick={handleConfirmExit}
                  className="flex-1 py-4 text-yellow-400 font-bold tracking-wide hover:bg-slate-800/50 transition-colors"
                >
                  YES
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* 3. GO FAST Logo */}
      <div className="flex flex-col items-center justify-center mb-2 relative z-10 shrink-0">
        <div className="w-12 h-12 rounded-full bg-yellow-400 flex items-center justify-center shadow-lg mb-1">
          <span className="text-black font-black text-2xl pb-[2px] leading-none">⚡</span>
        </div>
        <span className="font-bold text-2xl tracking-tighter text-white drop-shadow-md">GO FAST</span>
      </div>

      {/* 4. Choose Your Role */}
      <div className="text-center mb-3 relative z-10 shrink-0">
        <h1 className="text-xl font-bold text-white mb-1 tracking-tight">Choose Your Role</h1>
        <p className="text-slate-400 font-medium tracking-wide text-xs px-4">How would you like to use GO FAST today?</p>
      </div>

      <div className="flex-1 max-w-md w-full mx-auto flex flex-col gap-4 justify-start pb-6 px-2 relative z-10 shrink-0">
        
        <motion.button
          disabled={loading}
          whileHover={{ scale: loading ? 1 : 1.02, y: loading ? 0 : -2 }}
          whileTap={{ scale: loading ? 1 : 0.98, y: loading ? 0 : 1 }}
          onClick={() => handleSelectRole('USER')}
          className="group relative w-full rounded-[24px] bg-slate-800/40 backdrop-blur-md border border-slate-700/50 shadow-lg p-5 sm:p-6 flex items-center gap-5 transition-all outline-none text-left hover:border-yellow-400/50 hover:bg-slate-800/80 hover:shadow-[0_8px_30px_rgba(234,179,8,0.15)] overflow-hidden cursor-pointer"
        >
          {/* Subtle background glow */}
          <div className="absolute -inset-2 bg-gradient-to-r from-yellow-400/0 via-yellow-400/5 to-transparent opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />
          
          {/* 3D Icon Container */}
          <div className="relative flex-shrink-0 w-[68px] h-[68px] rounded-[20px] bg-gradient-to-b from-slate-700/50 to-slate-800/80 p-[1px] shadow-inner group-hover:from-yellow-400/50 group-hover:to-yellow-600/50 transition-colors duration-300">
            <div className="w-full h-full bg-slate-900 rounded-[19px] flex items-center justify-center relative overflow-hidden shadow-inner">
               <div className="absolute top-0 left-0 right-0 h-1/2 bg-white/5 pointer-events-none" />
               <User className="w-8 h-8 text-slate-300 group-hover:text-yellow-400 transition-colors drop-shadow-md" />
            </div>
          </div>
          
          <div className="flex-1 relative z-10">
            <h2 className="text-2xl font-bold text-white tracking-wide mb-1 transition-colors group-hover:text-yellow-400">
              RIDER
            </h2>
            <p className="text-slate-400 text-sm font-medium transition-colors group-hover:text-slate-300">
              Request a comfortable ride
            </p>
          </div>
        </motion.button>

        <motion.button
          disabled={loading}
          whileHover={{ scale: loading ? 1 : 1.02, y: loading ? 0 : -2 }}
          whileTap={{ scale: loading ? 1 : 0.98, y: loading ? 0 : 1 }}
          onClick={() => handleSelectRole('DRIVER')}
          className="group relative w-full rounded-[24px] bg-slate-800/40 backdrop-blur-md border border-slate-700/50 shadow-lg p-5 sm:p-6 flex items-center gap-5 transition-all outline-none text-left hover:border-yellow-400/50 hover:bg-slate-800/80 hover:shadow-[0_8px_30px_rgba(234,179,8,0.15)] overflow-hidden cursor-pointer"
        >
          {/* Subtle background glow */}
          <div className="absolute -inset-2 bg-gradient-to-r from-yellow-400/0 via-yellow-400/5 to-transparent opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />
          
          {/* 3D Icon Container */}
          <div className="relative flex-shrink-0 w-[68px] h-[68px] rounded-[20px] bg-gradient-to-b from-slate-700/50 to-slate-800/80 p-[1px] shadow-inner group-hover:from-yellow-400/50 group-hover:to-yellow-600/50 transition-colors duration-300">
            <div className="w-full h-full bg-slate-900 rounded-[19px] flex items-center justify-center relative overflow-hidden shadow-inner">
               <div className="absolute top-0 left-0 right-0 h-1/2 bg-white/5 pointer-events-none" />
               <Car className="w-8 h-8 text-slate-300 group-hover:text-yellow-400 transition-colors drop-shadow-md" />
            </div>
          </div>
          
          <div className="flex-1 relative z-10">
            <h2 className="text-2xl font-bold text-white tracking-wide mb-1 transition-colors group-hover:text-yellow-400">
              DRIVER
            </h2>
            <p className="text-slate-400 text-sm font-medium transition-colors group-hover:text-slate-300">
              Drive and earn money
            </p>
          </div>
        </motion.button>

      </div>
      </div>
    </div>
  );
}
