import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, AlertCircle, Settings, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo } from 'firebase/auth';
import { auth, db, hasValidFirebaseConfig } from '../lib/firebase';

export default function Login() {
  const navigate = useNavigate();
  const { setRole, user, role, loading: authLoading } = useAuth();
  
  const [loginPhase, setLoginPhase] = useState<'idle' | 'authenticating' | 'loading_account' | 'done'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (user && !authLoading && loginPhase === 'done') {
      navigate('/role-selection', { replace: true });
      if (role === 'DRIVER') {
        navigate('/driver/dashboard');
      } else if (role === 'USER') {
        navigate('/user/dashboard');
      } else if (role === 'ADMIN') {
        navigate('/admin/dashboard');
      }
      setLoginPhase('idle');
    }
  }, [user, role, authLoading, loginPhase, navigate]);

  const handleGoogleSignIn = async () => {
    if (loginPhase !== 'idle') return;
    setErrorMsg('');
    setLoginPhase('authenticating');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      if (!auth) throw new Error("Authentication not initialized");
      
      // Phase 1: Wait for Google popup
      const result = await signInWithPopup(auth, provider);
      
      // Phase 2: Show loading account screen
      setLoginPhase('loading_account');
      
      const loggedInUser = result.user;
      
      let isNewUser = false;
      try {
        const additionalInfo = getAdditionalUserInfo(result);
        if (additionalInfo?.isNewUser) {
           isNewUser = true;
        }
      } catch (e) {
        // ignore
      }

      if (loggedInUser && db) {
        // Run Firestore sync in the background for instant navigation
        import('firebase/firestore').then(({ getDoc, setDoc, doc }) => {
          const userDocRef = doc(db, 'users', loggedInUser.uid);
          getDoc(userDocRef).then((userDocSplit) => {
            if (!userDocSplit.exists()) {
              setDoc(userDocRef, {
                name: loggedInUser.displayName || 'Anonymous',
                email: loggedInUser.email || '',
                photoURL: loggedInUser.photoURL || '',
                createdAt: new Date().toISOString(),
                isOnline: true,
              }, { merge: true }).catch(err => console.warn("Firestore sync error:", err));
            }
          }).catch(err => console.warn("Firestore sync error:", err));
        }).catch(err => console.warn("Firestore import error:", err));
      }
      
      // Add a small artificial delay for super smooth UX
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Trigger navigation
      setLoginPhase('done');

    } catch (err: any) {
      if (err.code === 'auth/unauthorized-domain' || err.code === 'auth/popup-blocked' || err?.message?.includes('offline') || err.code === 'auth/network-request-failed' || err.code === 'auth/popup-closed-by-user') {
        console.warn("Google Sign-In Warning:", err.message);
      } else {
        console.error("Google Sign-In Error:", err);
      }
      
      if (err.code === 'auth/unauthorized-domain') {
        setErrorMsg(`Please add "${window.location.hostname}" to Firebase Auth Authorized Domains in the Firebase Console (Authentication > Settings > Authorized domains).`);
      } else if (err.code === 'auth/popup-blocked') {
        setErrorMsg('Log in popup blocked by your browser. Please click the "Open" button at the top right of the preview to open the app in a new tab, or allow popups for this site.');
      } else if (err.code === 'auth/network-request-failed') {
        setErrorMsg('Network issue. Please try again.');
      } else if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google sign-in cancelled.');
      } else {
        setErrorMsg(err.message || 'Failed to sign in with Google.');
      }
      setLoginPhase('idle');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0a192f] px-6 py-6 relative overflow-y-auto overflow-x-hidden scroll-smooth" style={{ WebkitOverflowScrolling: 'touch' }}>
      {/* Decorative background circle */}
      <div className="absolute top-[-10%] right-[-20%] w-96 h-96 bg-yellow-400/10 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="flex-1 max-w-md w-full mx-auto relative z-10 flex flex-col justify-center shrink-0 min-h-min py-4">
        
        <div className="flex justify-center mb-6 relative shrink-0">
          <div className="absolute w-24 h-24 bg-yellow-400/20 rounded-full blur-xl pointer-events-none" />
          <div className="relative w-[88px] h-[88px] rounded-full bg-slate-800/40 backdrop-blur-md border border-slate-700/50 flex items-center justify-center shadow-[0_8px_32px_rgba(234,179,8,0.25)]">
            <Zap className="w-11 h-11 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]" />
          </div>
        </div>

        <div className="text-center mb-6 shrink-0">
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Welcome to <span className="text-yellow-400">GO FAST</span></h1>
          <p className="text-slate-400 font-medium">Sign in to start your journey</p>
        </div>

        <div className="w-full relative flex flex-col shrink-0">
          <AnimatePresence>
            {!hasValidFirebaseConfig && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-3xl bg-[#0a192f] border-2 border-yellow-400/50 flex flex-col gap-3 shadow-2xl"
            >
              <div className="flex items-center gap-3 text-yellow-400">
                <Settings className="w-6 h-6" />
                <h3 className="font-bold">Missing Firebase Config</h3>
              </div>
              <p className="text-sm text-slate-300">
                To enable authentication, you must configure your Firebase secrets.
              </p>
            </motion.div>
          )}

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 p-3 rounded-2xl bg-red-500/10 border border-red-500/50 flex items-center gap-3 text-red-500 text-sm"
            >
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="bg-slate-900 p-8 rounded-[40px] border border-slate-800 shadow-2xl flex flex-col items-center"
        >
          <div className="text-center mb-8">
            <h3 className="text-xl font-bold text-white mb-1">Sign In</h3>
            <p className="text-sm text-slate-400">Use your Google account to continue</p>
          </div>

          <button
            onClick={handleGoogleSignIn}
            disabled={loginPhase !== 'idle' || !hasValidFirebaseConfig}
            className="w-full bg-white hover:bg-slate-100 text-black font-bold text-lg py-4 px-6 rounded-2xl transition-all flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed shadow-lg min-h-[60px]"
          >
            {loginPhase === 'authenticating' ? (
              <div className="flex items-center gap-2 animate-pulse">
                <Loader2 className="animate-spin h-5 w-5 text-black" />
                <span>Please wait...</span>
              </div>
            ) : loginPhase === 'loading_account' || loginPhase === 'done' ? (
              <div className="flex items-center gap-2">
                <Loader2 className="animate-spin h-5 w-5 text-black" />
                <span>Loading your account...</span>
              </div>
            ) : (
              <>
                <svg className="w-6 h-6 mr-3" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Continue with Google
              </>
            )}
          </button>
        </motion.div>
        </div>
      </div>
      
      {/* Terms */}
      <div className="mt-auto shrink-0 pt-10 pb-2">
        <p className="text-center text-xs text-slate-400 px-4">
          By continuing, you agree to our Terms of Service & Privacy Policy.
        </p>
      </div>
    </div>
  );
}
