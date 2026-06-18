import { useState, useEffect } from 'react';
import { LogOut, Users, Car, Map, IndianRupee, Activity, TrendingUp, ChevronLeft, CheckCircle2, ShieldAlert, Wallet, Bell, History, Search, Plus, Minus, Ban, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, doc, addDoc, serverTimestamp, getCountFromServer, getAggregateFromServer, sum, orderBy, getDoc, setDoc, onSnapshot, limit, startAfter } from 'firebase/firestore';
import { db } from '../lib/firebase';
import BackButton from '../components/BackButton';
import LogoutButton from '../components/LogoutButton';
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

export default function AdminDashboard() {
  const { user } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'drivers' | 'wallet' | 'rides' | 'commission' | 'notices'>('wallet');
  
  // Data States
  const [users, setUsers] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [rides, setRides] = useState<any[]>([]);
  const [walletRequests, setWalletRequests] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState({
    usersCount: 0,
    driversCount: 0,
    bikeDrivers: 0,
    totoDrivers: 0,
    acCarDrivers: 0,
    nonAcCarDrivers: 0,
    totalDriverWalletBalance: 0,
    todayWalletRecharge: 0,
    lifetimeWalletRecharge: 0,
    ridesCount: 0,
    totalCommission: 0
  });

  const [loading, setLoading] = useState(true);

  const [userLimit, setUserLimit] = useState(20);
  const [driverLimit, setDriverLimit] = useState(20);
  const [hasMoreUsers, setHasMoreUsers] = useState(true);
  const [hasMoreDrivers, setHasMoreDrivers] = useState(true);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [loadingMoreDrivers, setLoadingMoreDrivers] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
    let unsubscribeWallet: (() => void) | undefined;
    let unsubscribeTrans: (() => void) | undefined;
    let unsubscribeUsers: (() => void) | undefined;
    let unsubscribeDrivers: (() => void) | undefined;
    
    let unsubAggUsers: (() => void) | undefined;
    let unsubAggDrivers: (() => void) | undefined;
    let fallbackInterval: any;

    if (activeTab === 'overview' && db) {
       setLoading(true);
       unsubAggUsers = onSnapshot(query(collection(db, 'users'), limit(1)), () => fetchStats());
       unsubAggDrivers = onSnapshot(query(collection(db, 'drivers'), limit(1)), () => fetchStats());
       fallbackInterval = setInterval(fetchStats, 10000);
    }
    else if (activeTab === 'users' && db) {
      setLoading(true);
      unsubscribeUsers = onSnapshot(query(collection(db, 'users'), orderBy('__name__'), limit(userLimit)), (snap) => {
        const d = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setUsers(d);
        setHasMoreUsers(d.length === userLimit);
        setLoading(false);
        setLoadingMoreUsers(false);
      });
    }
    else if (activeTab === 'drivers' && db) {
      setLoading(true);
      unsubscribeDrivers = onSnapshot(query(collection(db, 'drivers'), orderBy('__name__'), limit(driverLimit)), (snap) => {
        const d = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setDrivers(d);
        setHasMoreDrivers(d.length === driverLimit);
        setLoading(false);
        setLoadingMoreDrivers(false);
      });
    }
    else if (activeTab === 'rides') fetchRides();
    else if (activeTab === 'wallet' && db) { 
      unsubscribeDrivers = onSnapshot(collection(db, 'drivers'), (snap) => {
        setDrivers(snap.docs.map(d => ({id: d.id, ...d.data()})));
      });
      
      unsubscribeWallet = onSnapshot(query(collection(db, 'wallet_recharge_requests'), orderBy('createdAt', 'desc')), (snap) => {
        setWalletRequests(snap.docs.map(d => ({id: d.id, ...d.data()})));
      });
      unsubscribeTrans = onSnapshot(query(collection(db, 'wallet_transactions'), orderBy('timestamp', 'desc')), (snap) => {
        setTransactions(snap.docs.map(d => ({id: d.id, ...d.data()})));
      });
    }

    return () => {
      if (unsubscribeWallet) unsubscribeWallet();
      if (unsubscribeTrans) unsubscribeTrans();
      if (unsubscribeUsers) unsubscribeUsers();
      if (unsubscribeDrivers) unsubscribeDrivers();
      if (unsubAggUsers) unsubAggUsers();
      if (unsubAggDrivers) unsubAggDrivers();
      if (fallbackInterval) clearInterval(fallbackInterval);
    };
  }, [activeTab, userLimit, driverLimit]);

  const fetchStats = async () => {
    if (!db) return;
    try {
      const usersCountSnap = await getCountFromServer(collection(db, 'users'));
      const driversCountSnap = await getCountFromServer(collection(db, 'drivers'));
      
      const bikeSnap = await getCountFromServer(query(collection(db, 'drivers'), where('vehicleType', '==', 'Bike')));
      const totoSnap = await getCountFromServer(query(collection(db, 'drivers'), where('vehicleType', '==', 'Toto')));
      const acSnap = await getCountFromServer(query(collection(db, 'drivers'), where('vehicleType', '==', 'Car AC')));
      
      // Keep counting logic unchanged while fetching, but we also include Mini Car to detect existing value differences
      const nonAcSnap1 = await getCountFromServer(query(collection(db, 'drivers'), where('vehicleType', '==', 'Car Non AC')));
      const nonAcSnap2 = await getCountFromServer(query(collection(db, 'drivers'), where('vehicleType', '==', 'Mini Car')));
      
      // Console logs to identify missing vehicleType values and Firestore collection path issues
      try {
         const sampleDrivers = await getDocs(query(collection(db, 'drivers'), limit(50)));
         const foundTypes = new Set();
         sampleDrivers.forEach(doc => {
            const vType = doc.data().vehicleType;
            if (vType) foundTypes.add(vType);
            else console.log(`Driver ${doc.id} is missing vehicleType`);
         });
         console.log(`Successfully checked drivers path. Detected vehicleType values in sample:`, Array.from(foundTypes));
      } catch (err) {
         console.error("Firestore collection path issue checking drivers:", err);
      }
      
      let totalDriverWalletBalance = 0;
      try {
         const walletAgg = await getAggregateFromServer(collection(db, 'drivers'), {
            totalWallet: sum('walletBalance')
         });
         totalDriverWalletBalance = walletAgg.data().totalWallet || 0;
      } catch (e) {
         const snap = await getDocs(collection(db, 'drivers'));
         snap.forEach(d => { totalDriverWalletBalance += (d.data().walletBalance || 0); });
      }
      
      let lifetimeWalletRecharge = 0;
      let todayWalletRecharge = 0;
      
      try {
         const lifetimeRechargeAgg = await getAggregateFromServer(query(collection(db, 'wallet_recharge_requests'), where('status', '==', 'approved')), {
            total: sum('amount')
         });
         lifetimeWalletRecharge = lifetimeRechargeAgg.data().total || 0;
      } catch (e) {
         const snap = await getDocs(query(collection(db, 'wallet_recharge_requests'), where('status', '==', 'approved')));
         snap.forEach(d => { lifetimeWalletRecharge += (d.data().amount || 0); });
      }
      
      try {
         const today = new Date();
         today.setHours(0,0,0,0);
         const todayRechargeAgg = await getAggregateFromServer(query(collection(db, 'wallet_recharge_requests'), where('status', '==', 'approved'), where('updatedAt', '>=', today)), {
            total: sum('amount')
         });
         todayWalletRecharge = todayRechargeAgg.data().total || 0;
      } catch (e) {
         const today = new Date();
         today.setHours(0,0,0,0);
         const snap = await getDocs(query(collection(db, 'wallet_recharge_requests'), where('status', '==', 'approved')));
         snap.forEach(d => {
            const data = d.data();
            if (data.updatedAt && data.updatedAt.toDate() >= today) {
               todayWalletRecharge += (data.amount || 0);
            }
         });
      }

      // Keep standard overrides but prevent crash on limit scale for rides
      let ridesCount = 0;
      let totalCommission = 0;
      try {
          const ridesAgg = await getAggregateFromServer(query(collection(db, 'rides'), where('status', '==', 'COMPLETED')), {
             totalComm: sum('commission')
          });
          totalCommission = ridesAgg.data().totalComm || 0;
          const ridesCountObj = await getCountFromServer(collection(db, 'rides'));
          ridesCount = ridesCountObj.data().count;
      } catch (e) {
         // skip if rides isn't properly scaled or indexed
      }

      setStats(prev => ({
        ...prev,
        usersCount: usersCountSnap.data().count,
        driversCount: driversCountSnap.data().count,
        bikeDrivers: bikeSnap.data().count,
        totoDrivers: totoSnap.data().count,
        acCarDrivers: acSnap.data().count,
        nonAcCarDrivers: nonAcSnap1.data().count + nonAcSnap2.data().count,
        totalDriverWalletBalance,
        todayWalletRecharge,
        lifetimeWalletRecharge,
        ridesCount,
        totalCommission
      }));
      setLoading(false);
    } catch (e) {
      console.error("fetchStats error", e);
      setLoading(false);
    }
  };

  const loadMoreUsers = () => {
     setLoadingMoreUsers(true);
     setUserLimit(prev => prev + 20);
  };

  const loadMoreDrivers = () => {
     setLoadingMoreDrivers(true);
     setDriverLimit(prev => prev + 20);
  };

  const fetchRides = async () => {
     if (!db) return;
     setLoading(true);
     try {
       const q = query(collection(db, 'rides'), orderBy('createdAt', 'desc'));
       const snap = await getDocs(q);
       setRides(snap.docs.map(d => ({id: d.id, ...d.data()})));
     } catch(e) {
       console.error(e);
     } finally {
       setLoading(false);
     }
  }

  const fetchWalletRequests = async () => {
     if (!db) return;
     try {
       const snap = await getDocs(query(collection(db, 'wallet_recharge_requests'), orderBy('createdAt', 'desc')));
       setWalletRequests(snap.docs.map(d => ({id: d.id, ...d.data()})));
     } catch(e) { console.error(e); }
  }

  const handleWalletRequest = async (requestId: string, driverId: string, amount: number, status: 'approved' | 'rejected') => {
     if (!db) return;
     try {
       await updateDoc(doc(db, 'wallet_recharge_requests', requestId), { 
         status,
         updatedAt: serverTimestamp()
       });
       if (status === 'approved') {
         // get current driver doc to add to existing balance
         // note: we can also create the driver_wallets subcollection or doc here as requested
         const driverRef = doc(db, 'drivers', driverId);
         const driverSnap = await getDoc(driverRef);
         if (driverSnap.exists()) {
            const currentBalance = driverSnap.data().walletBalance || 0;
            const newBalance = currentBalance + amount;
            await updateDoc(driverRef, { walletBalance: newBalance });
         } else {
            // maybe it was in users?
            const userRef = doc(db, 'users', driverId);
            const userSnap = await getDoc(userRef);
            if(userSnap.exists()) {
               const currentBalance = userSnap.data().walletBalance || 0;
               const newBalance = currentBalance + amount;
               await updateDoc(userRef, { walletBalance: newBalance });
            }
         }
         
         // Create or update in driver_wallets collection
         const walletRef = doc(db, 'driver_wallets', driverId);
         const walletSnap = await getDoc(walletRef);
         if (walletSnap.exists()) {
             await updateDoc(walletRef, { balance: walletSnap.data().balance + amount });
         } else {
             await setDoc(walletRef, { driverId, balance: amount });
         }
         
         // Create transaction record
         await addDoc(collection(db, 'wallet_transactions'), {
            userId: driverId,
            amount: amount,
            type: 'ADD',
            description: 'Wallet Recharge Approved',
            timestamp: serverTimestamp()
         });
       }
       fetchStats(); // Optionally refetch all to update stats
     } catch (e) {
       console.error("Error handling wallet request", e);
     }
  };

  const fetchTransactions = async () => {
     if (!db) return;
     try {
       const snap = await getDocs(query(collection(db, 'wallet_transactions'), orderBy('timestamp', 'desc')));
       setTransactions(snap.docs.map(d => ({id: d.id, ...d.data()})));
     } catch(e) { console.error(e); }
  }

  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean, userId: string, isBlocked: boolean, isDriver: boolean } | null>(null);

  const toggleUserStatus = async (userId: string, isBlocked: boolean, isDriver = false) => {
    // Open the custom confirmation modal
    setConfirmModal({ isOpen: true, userId, isBlocked, isDriver });
  };

  const executeToggleStatus = async (userId: string, isBlocked: boolean, isDriver: boolean, blockReason: string | null) => {
    console.log(`[ToggleStatus] Executing for userId=${userId}, isBlocked=${isBlocked}, isDriver=${isDriver}`);
    if (!db) {
      console.error("[ToggleStatus] DB not initialized");
      return;
    }
    try {
      const payload: any = { 
         isBlocked: !isBlocked,
         status: !isBlocked ? 'blocked' : 'active'
      };
      if (!isBlocked && blockReason) {
         payload.blockReason = blockReason;
      } else if (isBlocked) {
         payload.blockReason = null;
      }

      console.log(`[ToggleStatus] Updating 'users' collection with payload:`, payload);
      await updateDoc(doc(db, 'users', userId), payload);
      console.log(`[ToggleStatus] User doc updated successfully.`);
      
      try {
        console.log(`[ToggleStatus] Attempting to update 'drivers' collection...`);
        await updateDoc(doc(db, 'drivers', userId), payload);
        console.log(`[ToggleStatus] Driver doc updated successfully.`);
      } catch (e: any) {
        console.log(`[ToggleStatus] Could not update driver doc (might not exist):`, e.message);
      }
      
      const successMessage = !isBlocked ? "User Blocked Successfully" : "User Unblocked Successfully";
      setSuccessMsg(successMessage);
      setTimeout(() => setSuccessMsg(null), 3000);
      setConfirmModal(null); // close modal
    } catch (err: any) { 
      console.error("[ToggleStatus] Error updating document:", err.message);
      alert(`Error updating status: ${err.message}`);
    }
  };

  const updateDriverStatus = async (driverId: string, status: string) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, 'users', driverId), { approvalStatus: status });
      setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, approvalStatus: status } : d));
    } catch (err) {}
  };

  const renderTabs = () => {
    const tabs: any[] = [
      { id: 'wallet', label: 'Wallet' },
      { id: 'overview', label: 'Overview' },
      { id: 'users', label: 'Users' },
      { id: 'drivers', label: 'Drivers' },
      { id: 'rides', label: 'Rides' },
      { id: 'commission', label: 'Commission' },
    ];
    return (
      <div className="flex gap-2 p-1 bg-slate-900 border border-slate-800 rounded-xl mb-4 overflow-x-auto whitespace-nowrap hide-scrollbar">
         {tabs.map(t => (
           <button 
             key={t.id}
             onClick={() => setActiveTab(t.id)}
             className={`px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-all ${activeTab === t.id ? 'bg-slate-800 text-yellow-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
           >
             {t.label}
           </button>
         ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 bg-[#0a192f] text-white overflow-hidden">
      <div className="bg-gradient-to-b from-red-900/30 to-transparent shrink-0 border-b border-slate-800/80">
        <div className="pt-2 px-4 pb-1 relative">
          <div className="absolute top-2 left-3 z-50">
            <BackButton className="w-[36px] h-[36px] rounded-full bg-[#050b18]/80 flex items-center justify-center border border-white/20 hover:bg-slate-800 transition-colors" />
          </div>
          <div className="absolute top-2 right-3 z-50">
            <LogoutButton style={{ position: 'relative', top: 'auto', right: 'auto', zIndex: 'auto' }} />
          </div>

          <header className="flex flex-col items-center justify-center mb-3 mt-1">
            <div className="text-center">
              <h1 className="font-black text-xl tracking-tighter leading-none text-white drop-shadow-md flex items-center justify-center gap-1">
                <span className="text-yellow-400 text-lg">⚡</span> GO FAST
              </h1>
              <div className="text-[10px] text-red-400 uppercase tracking-widest font-black mt-1 bg-red-500/10 px-3 py-0.5 rounded-full border border-red-500/20 inline-block">ADMIN PORTAL</div>
            </div>
          </header>

          <div className="px-1 mt-1">
            {renderTabs()}
          </div>
          {successMsg && (
            <div className="mx-auto mt-2 max-w-sm px-4 py-2 bg-green-500/20 border border-green-500/50 text-green-400 font-bold text-xs text-center rounded-xl animate-fade-in uppercase tracking-wider">
              {successMsg}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 pt-4 pb-20">
         {loading ? (
             <div className="flex justify-center p-10"><Activity className="w-8 h-8 text-yellow-400 animate-pulse" /></div>
         ) : (
           <>
             {activeTab === 'overview' && (
               <div className="flex flex-col gap-6">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col items-start bg-gradient-to-br from-slate-900 to-blue-900/10">
                      <div className="p-2 rounded-lg bg-blue-400/10 mb-3"><Users className="w-5 h-5 text-blue-400" /></div>
                      <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">Total Users</p>
                      <p className="font-bold text-3xl text-white">{stats.usersCount}</p>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col items-start bg-gradient-to-br from-slate-900 to-yellow-900/10">
                      <div className="p-2 rounded-lg bg-yellow-400/10 mb-3"><Users className="w-5 h-5 text-yellow-400" /></div>
                      <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">Total Drivers</p>
                      <p className="font-bold text-3xl text-white">{stats.driversCount}</p>
                    </div>
                 </div>

                 {/* Vehicle Stats */}
                 <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                    <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-wider flex items-center gap-2"><Car className="w-4 h-4 text-emerald-400"/> Vehicle Statistics</h3>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                         <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Bike Drivers</p>
                         <p className="text-xl font-black text-white">{stats.bikeDrivers}</p>
                       </div>
                       <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                         <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Toto Drivers</p>
                         <p className="text-xl font-black text-white">{stats.totoDrivers}</p>
                       </div>
                       <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                         <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">AC Car Drivers</p>
                         <p className="text-xl font-black text-white">{stats.acCarDrivers}</p>
                       </div>
                       <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                         <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Mini Car Drivers</p>
                         <p className="text-xl font-black text-white">{stats.nonAcCarDrivers}</p>
                       </div>
                    </div>
                 </div>

                 {/* Financial Stats */}
                 <div className="grid grid-cols-1 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col items-start shadow-lg bg-gradient-to-br from-slate-900 to-emerald-900/10">
                      <div className="flex items-center gap-2 mb-3">
                         <div className="p-2 rounded-lg bg-emerald-400/10"><Wallet className="w-5 h-5 text-emerald-400" /></div>
                         <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Total Driver Balance</p>
                      </div>
                      <p className="font-black text-4xl text-white tracking-tight">₹{stats.totalDriverWalletBalance.toLocaleString()}</p>
                      <p className="text-[10px] text-slate-500 font-semibold mt-1">Real combined wallet balance</p>
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col items-start bg-gradient-to-br from-slate-900 to-indigo-900/10">
                      <div className="p-2 rounded-lg bg-indigo-400/10 mb-3"><Activity className="w-5 h-5 text-indigo-400" /></div>
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Today Recharge</p>
                      <p className="font-bold text-2xl text-white">₹{stats.todayWalletRecharge.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col items-start bg-gradient-to-br from-slate-900 to-purple-900/10">
                      <div className="p-2 rounded-lg bg-purple-400/10 mb-3"><History className="w-5 h-5 text-purple-400" /></div>
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Lifetime Recharge</p>
                      <p className="font-bold text-2xl text-white">₹{stats.lifetimeWalletRecharge.toLocaleString()}</p>
                    </div>
                 </div>
               </div>
             )}

             {activeTab === 'users' && (
               <div className="flex flex-col gap-4">
                 {users.map(u => (
                    <div key={u.id} className={`bg-slate-900 border ${u.isBlocked ? 'border-red-500/50' : 'border-slate-800'} rounded-3xl p-5 flex justify-between items-center shadow-lg relative overflow-hidden`}>
                       {u.isBlocked && <div className="absolute top-0 right-0 p-1 bg-red-500 rounded-bl-lg"><Ban className="w-4 h-4 text-white" /></div>}
                       <div>
                          <h3 className="text-lg font-bold text-white mb-1">
                             {u.fullName || 'User'} 
                             {u.isBlocked && <span className="ml-2 text-xs text-red-500 font-bold bg-red-500/10 px-2 py-0.5 rounded-full uppercase">Blocked</span>}
                          </h3>
                          <p className="text-slate-400 text-xs">{u.email}</p>
                          <p className="text-slate-400 text-xs">{u.mobileNumber}</p>
                       </div>
                       <button 
                         onClick={() => toggleUserStatus(u.id, u.isBlocked)}
                         className={`px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider ${u.isBlocked ? 'border-green-500/30 text-green-400 hover:bg-green-500/10' : 'border-red-500/30 text-red-400 hover:bg-red-500/10'}`}
                       >
                         {u.isBlocked ? 'Unblock' : 'Block'}
                       </button>
                    </div>
                 ))}
                 {users.length === 0 && !loading && <p className="text-slate-400 text-center py-10">No users found.</p>}
                 {hasMoreUsers && users.length > 0 && (
                    <button 
                       onClick={loadMoreUsers}
                       disabled={loadingMoreUsers}
                       className="mx-auto w-full max-w-xs mt-4 py-3 rounded-2xl bg-slate-800 text-yellow-400 font-bold uppercase text-xs tracking-wider border border-slate-700 hover:bg-slate-700 hover:text-white transition-all disabled:opacity-50"
                    >
                       {loadingMoreUsers ? 'Loading...' : 'Load More Users'}
                    </button>
                 )}
               </div>
             )}

             {activeTab === 'drivers' && (
               <div className="flex flex-col gap-4">
                 {drivers.map(driver => (
                    <div key={driver.id} className={`bg-slate-900 border ${driver.isBlocked ? 'border-red-500/50' : 'border-slate-800'} rounded-3xl p-5 shadow-lg relative overflow-hidden`}>
                       {driver.isBlocked && <div className="absolute top-0 right-0 p-1 bg-red-500 rounded-bl-lg"><Ban className="w-4 h-4 text-white" /></div>}
                       <div className="flex justify-between">
                         <div>
                            <h3 className="text-lg font-bold text-white mb-1">
                               {driver.fullName || 'Driver'}
                               {driver.isBlocked && <span className="ml-2 text-xs text-red-500 font-bold bg-red-500/10 px-2 py-0.5 rounded-full uppercase">Blocked</span>}
                            </h3>
                            <p className="text-slate-400 text-xs">{driver.email}</p>
                            <p className="text-slate-400 text-xs">{driver.mobileNumber}</p>
                            <div className="text-xs mt-2 border border-slate-800 p-2 rounded bg-slate-800/50 flex flex-col gap-1">
                               <span><strong className="text-slate-300">Vehicle Type:</strong> {driver.vehicleType === 'Car Non AC' ? 'Mini Car' : (driver.vehicleType || 'N/A')}</span>
                               <span><strong className="text-slate-300">Vehicle No:</strong> {driver.vehicleNumber || 'N/A'}</span>
                               <span><strong className="text-slate-300">Wallet Balance:</strong> ₹{(driver.walletBalance || 0).toLocaleString()}</span>
                            </div>
                         </div>
                         <div className="flex flex-col gap-2 items-end">
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${driver.approvalStatus === 'approved' ? 'bg-green-500/20 text-green-400' : 'bg-orange-500/20 text-orange-400'}`}>
                              {driver.approvalStatus || 'Pending'}
                            </span>
                            {driver.approvalStatus !== 'approved' && (
                              <button onClick={() => updateDriverStatus(driver.id, 'approved')} className="text-xs bg-green-500 text-black px-3 py-1 rounded font-bold">Approve</button>
                            )}
                            <button 
                              onClick={() => toggleUserStatus(driver.id, driver.isBlocked, true)}
                              className={`px-3 py-1 mt-2 rounded border text-[10px] font-bold uppercase tracking-wider ${driver.isBlocked ? 'border-green-500/30 text-green-400' : 'border-red-500/30 text-red-400'}`}
                            >
                              {driver.isBlocked ? 'Unblock' : 'Block'}
                            </button>
                         </div>
                       </div>
                    </div>
                 ))}
                 {drivers.length === 0 && !loading && <p className="text-slate-400 text-center py-10">No drivers found.</p>}
                 {hasMoreDrivers && drivers.length > 0 && (
                    <button 
                       onClick={loadMoreDrivers}
                       disabled={loadingMoreDrivers}
                       className="mx-auto w-full max-w-xs mt-4 py-3 rounded-2xl bg-slate-800 text-yellow-400 font-bold uppercase text-xs tracking-wider border border-slate-700 hover:bg-slate-700 hover:text-white transition-all disabled:opacity-50"
                    >
                       {loadingMoreDrivers ? 'Loading...' : 'Load More Drivers'}
                    </button>
                 )}
               </div>
             )}
             
             {activeTab === 'rides' && (
                <div className="flex flex-col gap-4">
                   <h2 className="font-bold text-lg mb-2">Ride History</h2>
                   <div className="flex flex-col gap-2 mb-2">
                       <input type="date" className="bg-[#0a192f] border border-slate-800 text-sm p-2 rounded text-slate-300 w-full" placeholder="Search by Date" />
                       <div className="flex gap-2">
                         <input type="text" className="bg-[#0a192f] border border-slate-800 text-sm p-2 rounded text-slate-300 w-1/2" placeholder="Search by User" />
                         <input type="text" className="bg-[#0a192f] border border-slate-800 text-sm p-2 rounded text-slate-300 w-1/2" placeholder="Search by Driver" />
                       </div>
                   </div>
                   {rides.map(r => (
                      <div key={r.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                         <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-mono text-yellow-400">{r.id}</span>
                            <span className="text-[10px] bg-slate-800 px-2 py-1 rounded text-slate-300">{r.status}</span>
                         </div>
                         <p className="text-xs text-slate-400 mb-1">From: <span className="text-white">{r.pickup}</span></p>
                         <p className="text-xs text-slate-400">To: <span className="text-white">{r.dropoff}</span></p>
                         <div className="mt-3 flex justify-between border-t border-slate-800 pt-3">
                           <span className="text-sm font-semibold text-white">Fare: ₹{r.fare || 0}</span>
                           <span className="text-sm font-semibold text-purple-400">Comm: ₹{r.commission || ((r.fare || 0) * 0.1).toFixed(2)}</span>
                         </div>
                      </div>
                   ))}
                   {rides.length === 0 && <p className="text-slate-400 text-center py-10">No rides history.</p>}
                </div>
             )}

             {activeTab === 'wallet' && (
               <div className="flex flex-col gap-6">
                  {/* Pending Requests Section */}
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg">
                    <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><Wallet className="w-5 h-5 text-emerald-400"/> Pending Requests</h2>
                    {walletRequests.filter(req => req.status === 'pending').length === 0 ? <p className="text-slate-400 text-sm">No pending requests.</p> : walletRequests.filter(req => req.status === 'pending').map(req => {
                      const driverData = drivers.find(d => d.id === req.driverId);
                      const mobile = req.driverMobile || driverData?.mobileNumber || '';
                      let vType = req.vehicleType || driverData?.vehicleType || '';
                      if (vType === 'Car Non AC') vType = 'Mini Car';
                      const vNum = req.vehicleNumber || driverData?.vehicleNumber || '';
                      const email = req.driverEmail || driverData?.email || '';
                      const dName = req.driverName || driverData?.fullName || 'Driver';

                      const formatRequestDate = (dateObj: any) => {
                        if (!dateObj || !dateObj.toDate) return '';
                        return dateObj.toDate().toLocaleString('en-IN', {
                          day: '2-digit', month: 'short', year: 'numeric',
                          hour: '2-digit', minute: '2-digit', hour12: true
                        });
                      };

                      const reqDate = formatRequestDate(req.createdAt);

                      return (
                        <div key={req.id} className="flex flex-col bg-[#0a192f] p-4 rounded-xl mb-4 border border-slate-800 shadow-md">
                           <div className="flex flex-col gap-1 w-full mb-3 text-sm">
                             <p className="text-lg font-bold text-emerald-400 mb-1">Amount: ₹{req.amount}</p>
                             {dName && <p className="text-white"><span className="text-slate-400 font-medium">Driver Name:</span> {dName}</p>}
                             {email && <p className="text-white"><span className="text-slate-400 font-medium">Email:</span> {email}</p>}
                             {mobile && <p className="text-white"><span className="text-slate-400 font-medium">Mobile:</span> {mobile}</p>}
                             {vType && <p className="text-white"><span className="text-slate-400 font-medium">Vehicle Type:</span> {vType}</p>}
                             {vNum && <p className="text-white"><span className="text-slate-400 font-medium">Vehicle Number:</span> {vNum}</p>}
                             {reqDate && <p className="text-white"><span className="text-slate-400 font-medium">Requested:</span> {reqDate}</p>}
                             <p className="text-yellow-400 font-bold mt-1 uppercase">Status: PENDING</p>
                           </div>
                           
                           {req.screenshotUrl && (
                              <div 
                                className="mb-4 rounded-lg overflow-hidden border border-slate-700 bg-slate-900 cursor-pointer hover:border-slate-500 transition-colors inline-block max-w-[160px]"
                                onClick={() => setPreviewImage(req.screenshotUrl)}
                              >
                                 <p className="text-[10px] text-slate-400 p-2 text-center bg-slate-800 font-bold uppercase pointer-events-none">Screenshot (Tap to zoom)</p>
                                 <img src={req.screenshotUrl} alt="Receipt" className="w-full h-32 object-cover pointer-events-none" />
                              </div>
                           )}

                           <div className="flex gap-3 mt-1">
                              <button onClick={() => handleWalletRequest(req.id, req.driverId, req.amount, 'approved')} className="flex-1 py-3 bg-green-500/20 hover:bg-green-500/30 text-green-400 text-sm rounded-lg font-bold uppercase transition-colors border border-green-500/30">Approve</button>
                              <button onClick={() => handleWalletRequest(req.id, req.driverId, req.amount, 'rejected')} className="flex-1 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 text-sm rounded-lg font-bold uppercase transition-colors border border-red-500/30">Reject</button>
                           </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Completed Requests Section */}
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg">
                    <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-blue-400"/> Completed Requests</h2>
                    {walletRequests.filter(req => req.status !== 'pending')
                      .sort((a, b) => {
                         if (a.status !== b.status) {
                            return a.status === 'approved' ? -1 : 1;
                         }
                         const dateA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
                         const dateB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
                         return dateB - dateA; // latest first
                      })
                      .map(req => {
                        const driverData = drivers.find(d => d.id === req.driverId);
                        const mobile = req.driverMobile || driverData?.mobileNumber || '';
                        let vType = req.vehicleType || driverData?.vehicleType || '';
                        if (vType === 'Car Non AC') vType = 'Mini Car';
                        const vNum = req.vehicleNumber || driverData?.vehicleNumber || '';
                        const email = req.driverEmail || driverData?.email || '';
                        const dName = req.driverName || driverData?.fullName || 'Driver';

                        const formatRequestDate = (dateObj: any) => {
                          if (!dateObj || !dateObj.toDate) return '';
                          return dateObj.toDate().toLocaleString('en-IN', {
                            day: '2-digit', month: 'short', year: 'numeric',
                            hour: '2-digit', minute: '2-digit', hour12: true
                          });
                        };

                        const reqDate = formatRequestDate(req.createdAt);
                        const resDate = formatRequestDate(req.updatedAt || req.createdAt);

                        return (
                          <div key={req.id} className="flex flex-col bg-[#0a192f] p-4 rounded-xl mb-4 border border-slate-800 opacity-80 hover:opacity-100 transition-opacity shadow-sm">
                             <div className="flex flex-col gap-1 w-full mb-3 text-sm">
                               <p className="text-lg font-bold text-white mb-1">Amount: ₹{req.amount}</p>
                               {dName && <p className="text-white"><span className="text-slate-400 font-medium">Driver Name:</span> {dName}</p>}
                               {email && <p className="text-white"><span className="text-slate-400 font-medium">Email:</span> {email}</p>}
                               {mobile && <p className="text-white"><span className="text-slate-400 font-medium">Mobile:</span> {mobile}</p>}
                               {vType && <p className="text-white"><span className="text-slate-400 font-medium">Vehicle Type:</span> {vType}</p>}
                               {vNum && <p className="text-white"><span className="text-slate-400 font-medium">Vehicle Number:</span> {vNum}</p>}
                               {reqDate && <p className="text-white"><span className="text-slate-400 font-medium">Requested:</span> {reqDate}</p>}
                               {resDate && <p className="text-white"><span className="text-slate-400 font-medium">Resolved:</span> {resDate}</p>}
                               <p className={`font-bold mt-1 uppercase ${req.status === 'approved' ? 'text-green-400' : 'text-red-400'}`}>Status: {req.status}</p>
                             </div>
                             
                             {req.screenshotUrl && (
                                <div 
                                  className="mt-2 rounded-lg overflow-hidden border border-slate-700 bg-slate-900 cursor-pointer max-w-[150px] hover:border-slate-500 transition-colors inline-block"
                                  onClick={() => setPreviewImage(req.screenshotUrl)}
                                >
                                   <p className="text-[10px] text-slate-400 p-1.5 text-center bg-slate-800 font-bold uppercase pointer-events-none">View Receipt</p>
                                </div>
                             )}
                          </div>
                        )
                      })}
                    {walletRequests.filter(req => req.status !== 'pending').length === 0 && <p className="text-slate-400 text-sm">No completed requests.</p>}
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg">
                    <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><History className="w-5 h-5 text-blue-400"/> Recent Transactions</h2>
                    {transactions.length === 0 ? <p className="text-slate-400 text-sm">No recent transactions.</p> : transactions.map(t => (
                        <div key={t.id} className="flex justify-between items-center bg-[#0a192f] p-3 rounded-xl mb-2 border border-slate-800">
                           <div>
                             <p className="text-sm font-bold text-white">{t.type === 'ADD' ? 'Credit' : 'Debit'} - ₹{t.amount}</p>
                             <p className="text-xs text-slate-400">User ID: {t.userId}</p>
                             {t.description && <p className="text-[10px] text-slate-500">{t.description}</p>}
                           </div>
                           <span className={t.type === 'ADD' ? 'text-green-400' : 'text-red-400'}><Plus className="w-4 h-4"/></span>
                        </div>
                    ))}
                  </div>
               </div>
             )}

             {activeTab === 'commission' && (
               <div className="flex flex-col gap-4">
                 <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg text-center">
                    <IndianRupee className="w-10 h-10 text-purple-400 mx-auto mb-2" />
                    <p className="text-slate-400 text-sm font-semibold uppercase tracking-wider mb-1">Total Commission Earned</p>
                    <p className="font-bold text-4xl text-white">₹{stats.totalCommission.toFixed(2)}</p>
                 </div>
                 <h2 className="font-bold text-lg mt-4 border-b border-slate-800 pb-2">Recent Commission Reports</h2>
                 {rides.slice(0,10).map(r => (
                    <div key={r.id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex justify-between items-center">
                       <div>
                          <p className="text-xs text-slate-400 break-all mb-1">Ride: {r.id}</p>
                          <p className="text-sm font-mono font-medium">Fare: ₹{r.fare || 0}</p>
                       </div>
                       <p className="text-lg font-bold text-purple-400">+₹{r.commission || ((r.fare || 0) * 0.1).toFixed(2)}</p>
                    </div>
                 ))}
               </div>
             )}

             {activeTab === 'notices' && (
               <div className="flex flex-col gap-4">
                 <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg">
                    <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><Bell className="w-5 h-5 text-yellow-400"/> Send Global Notice</h2>
                    <textarea 
                      className="w-full bg-[#0a192f] border border-slate-700 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-yellow-400 mb-4 h-32"
                      placeholder="Write your announcement here..."
                    ></textarea>
                    <div className="flex gap-4">
                       <button className="flex-1 bg-blue-500/20 text-blue-400 border border-blue-500/50 py-3 rounded-xl font-bold uppercase tracking-wider text-xs hover:bg-blue-500/30">
                         Send to Users
                       </button>
                       <button className="flex-1 bg-yellow-400/20 text-yellow-400 border border-yellow-400/50 py-3 rounded-xl font-bold uppercase tracking-wider text-xs hover:bg-yellow-400/30">
                         Send to Drivers
                       </button>
                    </div>
                 </div>
               </div>
             )}
           </>
         )}
      </div>
      {/* Preview Image Overlay */}
      {previewImage && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg min-h-[50vh] max-h-[90vh] bg-[#0a192f] rounded-2xl overflow-hidden border border-slate-700 shadow-2xl flex flex-col">
            {/* Close Button Inside Container */}
            <button 
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 z-[60] w-12 h-12 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center border border-white/20 hover:bg-black/70 transition-colors shadow-lg"
            >
              <X className="w-6 h-6 text-white" />
            </button>
            
            {/* Zoomable Image */}
            <div className="flex-1 overflow-hidden bg-black/40 relative flex items-center justify-center">
              <TransformWrapper
                initialScale={1}
                minScale={0.5}
                maxScale={5}
                centerOnInit={true}
              >
                <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-full !h-full flex items-center justify-center">
                  <img 
                    src={previewImage} 
                    alt="Screenshot Preview" 
                    className="max-w-full max-h-[85vh] object-contain select-none"
                    draggable={false}
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-slate-900 rounded-3xl border border-slate-700 shadow-2xl flex flex-col p-6">
            <h2 className="text-xl font-bold text-white mb-4 text-center">
              Are you sure you want to {!confirmModal.isBlocked ? 'block' : 'unblock'} this account?
            </h2>
            
            {!confirmModal.isBlocked && (
               <div className="mb-6">
                 <label className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-2 block">Reason (Optional)</label>
                 <input 
                   type="text" 
                   id="blockReasonInput"
                   className="w-full bg-[#0a192f] border border-slate-700 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-red-500"
                   placeholder="E.g., Fraudulent activity"
                 />
               </div>
            )}
            
            <div className="flex gap-4">
              <button 
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const input = document.getElementById('blockReasonInput') as HTMLInputElement;
                  const reason = input ? input.value : null;
                  executeToggleStatus(confirmModal.userId, confirmModal.isBlocked, confirmModal.isDriver, reason);
                }}
                className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors text-white ${!confirmModal.isBlocked ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
