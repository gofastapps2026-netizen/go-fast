import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogOut, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

interface LogoutModalContextType {
  showLogoutModal: () => void;
}

const LogoutModalContext = createContext<LogoutModalContextType | undefined>(undefined);

export function LogoutModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const showLogoutModal = useCallback(() => setIsOpen(true), []);
  const hideLogoutModal = useCallback(() => {
    if (!isLoggingOut) {
      setIsOpen(false);
    }
  }, [isLoggingOut]);

  const handleLogoutConfirm = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      
      setIsOpen(false);
      
      setTimeout(() => {
        window.location.replace('/login');
      }, 50);
      
    } catch (error) {
      console.error('Logout failed', error);
      localStorage.clear();
      sessionStorage.clear();
      setIsOpen(false);
      window.location.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <LogoutModalContext.Provider value={{ showLogoutModal }}>
      {children}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#050b18]/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-[#0f1d35] border border-slate-700/50 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-red-500" />
              
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center">
                  <LogOut className="w-5 h-5 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-white tracking-wide">Are you sure you want to logout?</h2>
              </div>
              
              <p className="text-slate-400 mb-6 font-medium mt-3 leading-relaxed text-sm">
                You will need to login again to continue.
              </p>
              
              <div className="flex gap-3">
                <button
                  onClick={hideLogoutModal}
                  disabled={isLoggingOut}
                  className="flex-1 py-3 px-4 rounded-xl font-bold text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors shadow-sm disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogoutConfirm}
                  disabled={isLoggingOut}
                  className="flex-1 py-3 px-4 rounded-xl font-bold text-white bg-red-600 hover:bg-red-500 transition-colors shadow-[0_0_15px_rgba(220,38,38,0.4)] disabled:opacity-50 flex justify-center items-center gap-2"
                >
                  {isLoggingOut ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Logging out...
                    </>
                  ) : (
                    'Logout'
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </LogoutModalContext.Provider>
  );
}

export const useLogoutModal = () => {
  const context = useContext(LogoutModalContext);
  if (!context) throw new Error('useLogoutModal must be used within a LogoutModalProvider');
  return context;
};
