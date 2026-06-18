/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LogoutModalProvider } from './context/LogoutModalContext';
import Splash from './pages/Splash';
import Login from './pages/Login';
import RoleSelection from './pages/RoleSelection';
import UserDashboard from './pages/UserDashboard';
import DriverDashboard from './pages/DriverDashboard';
import RechargeWallet from './pages/RechargeWallet';
import WalletHistory from './pages/WalletHistory';
import AdminDashboard from './pages/AdminDashboard';
import AdBanner from './components/AdBanner';
import { APIProvider } from '@vis.gl/react-google-maps';

import { Loader2 } from 'lucide-react';

import LogoutButton from './components/LogoutButton';

function ProtectedRoute({ children, requiredRole }: { children: React.ReactNode, requiredRole?: string }) {
  const { user, loading, role, setRole } = useAuth();
  
  if (loading) {
    return (
      <div className="flex h-[calc(100vh-3rem)] w-full items-center justify-center bg-[#050b18]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-yellow-400" />
          <p className="text-sm font-medium tracking-widest text-slate-400">LOADING...</p>
        </div>
      </div>
    );
  }
  
  if (!user) return <Navigate to="/login" replace />;
  
  if (requiredRole === 'ADMIN' && user.email !== 'gofastapps2026@gmail.com') {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && role !== requiredRole) {
     return <Navigate to="/role-selection" replace />;
  }

  return children;
}

function AppContent() {
  const { user } = useAuth();
  const location = useLocation();
  const showAdBanner = user && location.pathname !== '/' && location.pathname !== '/login' && !location.pathname.startsWith('/admin');
  
  return (
    <div className="h-[100dvh] min-h-[100dvh] bg-[#050b18] text-white font-sans selection:bg-yellow-400 selection:text-black flex flex-col overflow-hidden">
      {showAdBanner && <AdBanner />}
      <div className={`flex-1 flex flex-col w-full relative h-full min-h-0 overflow-hidden ${showAdBanner ? 'pt-12' : ''}`}>
        <Routes>
          <Route path="/" element={<Splash />} />
          <Route path="/login" element={<Login />} />
          <Route path="/role-selection" element={
            <ProtectedRoute>
              <RoleSelection />
            </ProtectedRoute>
          } />
          <Route path="/user/dashboard" element={
            <ProtectedRoute requiredRole="USER">
              <UserDashboard />
            </ProtectedRoute>
          } />
          <Route path="/driver/dashboard" element={
            <ProtectedRoute requiredRole="DRIVER">
              <DriverDashboard />
            </ProtectedRoute>
          } />
          <Route path="/driver/recharge" element={
            <ProtectedRoute requiredRole="DRIVER">
              <RechargeWallet />
            </ProtectedRoute>
          } />
          <Route path="/driver/wallet-history" element={
            <ProtectedRoute requiredRole="DRIVER">
              <WalletHistory />
            </ProtectedRoute>
          } />
          <Route path="/admin/dashboard" element={
            <ProtectedRoute requiredRole="ADMIN">
              <AdminDashboard />
            </ProtectedRoute>
          } />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  const apiKey = (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY || "PASTE_YOUR_GOOGLE_API_KEY_HERE";
  return (
    <APIProvider apiKey={apiKey} version="weekly">
      <AuthProvider>
        <Router>
          <LogoutModalProvider>
            <AppContent />
          </LogoutModalProvider>
        </Router>
      </AuthProvider>
    </APIProvider>
  );
}
