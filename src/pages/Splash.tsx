import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

export default function Splash() {
  const navigate = useNavigate();
  const { user, role, loading: authLoading } = useAuth();
  const [loadingText, setLoadingText] = useState('Loading...');

  useEffect(() => {
    // Artificial minimum delay for premium splash feel
    const minDelay = new Promise(resolve => setTimeout(resolve, 2000));

    Promise.all([minDelay]).then(() => {
      if (!authLoading) {
        if (user) {
          navigate('/role-selection', { replace: true });
          if (role === 'DRIVER') {
            navigate('/driver/dashboard');
          } else if (role === 'USER') {
            navigate('/user/dashboard');
          } else if (role === 'ADMIN') {
            navigate('/admin/dashboard');
          }
        } else {
          navigate('/login', { replace: true });
        }
      }
    });
  }, [authLoading, user, role, navigate]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setLoadingText((prev) => {
        if (prev === 'Loading...') return 'Checking connection...';
        if (prev === 'Checking connection...') return 'Preparing your ride...';
        return 'Almost ready...';
      });
    }, 800);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-start h-full min-h-screen bg-[#050b18] p-6 pt-32 text-center overflow-hidden">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="flex flex-col items-center relative z-10 w-full"
      >
        <div className="relative">
          <motion.div
            animate={{ 
              boxShadow: ['0px 0px 0px 0px rgba(234, 179, 8, 0.4)', '0px 0px 50px 15px rgba(234, 179, 8, 0.2)', '0px 0px 0px 0px rgba(234, 179, 8, 0.4)'] 
            }}
            transition={{ duration: 2, repeat: Infinity }}
            className="rounded-full bg-yellow-400/10 p-5 mb-4 backdrop-blur-md"
          >
            <Zap className="w-16 h-16 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_12px_rgba(234,179,8,0.6)]" />
          </motion.div>
        </div>
        
        <h1 className="text-4xl font-black tracking-tighter text-white mb-2 shadow-black/50 drop-shadow-lg">
          GO FAST
        </h1>
        <p className="text-yellow-400 font-semibold tracking-wide text-lg mb-16 drop-shadow-md">
          Welcome to GO FAST
        </p>

        <div className="flex flex-col items-center gap-3">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="w-6 h-6 border-2 border-yellow-500/30 border-t-yellow-400 rounded-full mb-2"
          />
          <p className="text-slate-400 text-xs font-medium tracking-widest animate-pulse max-w-[200px]">
            {loadingText}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
