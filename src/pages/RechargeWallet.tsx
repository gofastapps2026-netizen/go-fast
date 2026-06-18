import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { collection, addDoc, query, where, getDocs, orderBy, serverTimestamp, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle2, Clock, XCircle, QrCode, AlertCircle, Loader2, History, Download } from 'lucide-react';
import BackButton from '../components/BackButton';

export default function RechargeWallet() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const downloadQR = async () => {
    try {
      const qrImgElement = document.getElementById('admin-qr-img') as HTMLImageElement;
      const url = qrImgElement ? qrImgElement.src : "/admin-qr.png";

      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const fallbackDownload = () => {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = "admin_qr_code.png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        alert("QR Code Downloaded Successfully");
      };

      const file = new File([blob], "admin_qr_code.png", { type: blob.type });
      
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Admin QR',
            text: 'Admin Recharge QR Code'
          });
        } catch (err) {
          console.warn("Share failed or canceled, falling back to download:", err);
          fallbackDownload();
        }
      } else {
        fallbackDownload();
      }

      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (e) {
      console.error(e);
      alert("Failed to download QR code. Please long-press the image to save.");
    }
  };

  useEffect(() => {
    if (!user) return;
    
    let isMounted = true;
    const q = query(
      collection(db, 'wallet_recharge_requests'), 
      where('driverId', '==', user.uid)
    );
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a: any, b: any) => {
        const timeA = a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || 0;
        return timeB - timeA; // latest first
      });
      if (isMounted) {
        setHistory(docs);
        setLoadingHistory(false);
      }
    }, (error) => {
      console.error("Error fetching recharge history", error);
      if (isMounted) setLoadingHistory(false);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [user]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshotUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const hasPendingRequest = history.some(req => req.status === 'pending');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !amount || !screenshotUrl || isSubmitting || hasPendingRequest) return;

    setIsSubmitting(true);
    try {
      let dName = user.email || 'Driver';
      let dEmail = user.email || '';
      let dMobile = '';
      let vType = '';
      let vNumber = '';

      if (db) {
        const dSnap = await getDoc(doc(db, 'drivers', user.uid));
        if (dSnap.exists()) {
          const dData = dSnap.data();
          dName = dData.fullName || dName;
          dMobile = dData.mobileNumber || '';
          vType = (dData.vehicleType === 'Car Non AC' ? 'Mini Car' : dData.vehicleType) || '';
          vNumber = dData.vehicleNumber || '';
        }
      }

      await addDoc(collection(db, 'wallet_recharge_requests'), {
        driverId: user.uid,
        driverName: dName,
        driverEmail: dEmail,
        driverMobile: dMobile,
        vehicleType: vType,
        vehicleNumber: vNumber,
        amount: Number(amount),
        screenshotUrl,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setAmount('');
      setScreenshotUrl('');
      // UI will automatically update via onSnapshot
    } catch (error) {
      console.error("Error submitting recharge request", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusIcon = (status: string) => {
    if (status === 'approved') return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
    if (status === 'rejected') return <XCircle className="w-4 h-4 text-red-500" />;
    return <Clock className="w-4 h-4 text-yellow-500" />;
  };

  const getStatusColor = (status: string) => {
    if (status === 'approved') return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    if (status === 'rejected') return 'text-red-500 bg-red-500/10 border-red-500/20';
    return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-[#050b18] w-full max-w-md mx-auto relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-row items-center p-4 pt-6 pb-4 relative z-20 bg-[#050b18] shrink-0 border-b border-slate-900 shadow-sm w-full">
        <div className="relative shrink-0 flex items-center justify-center mr-5 ml-1">
          <BackButton className="relative z-50 min-w-[48px] min-h-[48px] w-12 h-12 pointer-events-auto rounded-full bg-slate-900/80 backdrop-blur-md flex items-center justify-center hover:bg-slate-800 transition-all border border-white/20 shadow-md group cursor-pointer" />
        </div>
        <div className="flex-1 min-w-0 pr-4">
           <h1 className="text-2xl font-black tracking-tight text-white truncate drop-shadow-sm">Recharge Wallet</h1>
           <p className="text-[11px] font-medium text-slate-400 tracking-wide uppercase mt-1 truncate">Add funds to accept rides</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-10 hide-scrollbar z-10 relative">
        <div className="flex flex-col gap-6 pt-4">
          
          {/* Payment Details Card */}
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-5 relative overflow-hidden text-center shadow-lg">
             <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-400/5 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />
             <div className="w-12 h-12 bg-yellow-400/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <QrCode className="w-6 h-6 text-yellow-400" />
             </div>
             <p className="text-slate-300 text-sm mb-4 border-b border-slate-800 pb-4">Scan the QR code to pay the Admin directly. Then submit your payment receipt below.</p>
             
             <div className="bg-white p-2 rounded-2xl inline-block mx-auto mb-4 border-4 border-yellow-400">
               {/* Admin QR Code from User Upload */}
               <img 
                 id="admin-qr-img"
                 src="/admin-qr.png" 
                 alt="Admin QR Code" 
                 className="w-[180px] h-[180px] object-cover rounded-xl"
                 onError={(e) => {
                   // Fallback visual if they haven't uploaded yet
                   (e.target as HTMLImageElement).src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent('upi://pay?pa=7864977764@kotakbank&pn=MANAS%20KUMAR%20MONDAL')}`;
                 }}
               />
             </div>
             
             <div className="bg-[#050b18] py-3 px-4 rounded-xl border border-slate-700 mx-auto max-w-xs shadow-inner flex flex-col items-center justify-center mb-4">
               <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">Admin Banking Name</p>
               <p className="text-white text-base font-black tracking-wide uppercase mb-1">MANAS KUMAR MONDAL</p>
               <p className="font-mono text-slate-400 text-xs font-medium tracking-tight">××××977764@kotakbank</p>
             </div>

             <button 
               onClick={downloadQR}
               className="w-full max-w-xs mx-auto bg-slate-800 text-yellow-400 border border-yellow-400/30 font-bold uppercase tracking-wider py-3 rounded-xl hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
             >
               <Download className="w-5 h-5" />
               Download QR
             </button>
          </div>

          {/* Recharge Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative">
            {hasPendingRequest && (
              <div className="flex flex-col gap-3 mb-2">
                <div className="bg-green-500/20 border border-green-500/50 p-4 rounded-xl text-center shadow-lg">
                  <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-2" />
                  <h3 className="text-white font-bold text-lg mb-1">Recharge Request Submitted Successfully</h3>
                  <p className="text-yellow-400 font-black uppercase tracking-wider text-sm mb-1">Status: PENDING</p>
                  <p className="text-emerald-400 text-sm font-medium">Waiting for Admin Approval</p>
                </div>
                <div className="bg-yellow-500/10 border border-yellow-500/30 p-3 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                  <p className="text-yellow-500 text-sm font-medium leading-snug">
                    <span className="block font-bold mb-0.5">⚠ Recharge request already pending.</span>
                    Please wait for Admin approval or rejection before creating a new one.
                  </p>
                </div>
              </div>
            )}

            <div>
               <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Recharge Amount (₹)</label>
               <div className="relative">
                 <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">₹</span>
                 <input 
                   type="number" 
                   inputMode="numeric"
                   required
                   min="1"
                   value={amount}
                   onChange={e => setAmount(e.target.value)}
                   disabled={hasPendingRequest}
                   className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-8 pr-4 text-white font-bold placeholder-slate-600 focus:outline-none focus:border-yellow-400/50 focus:ring-1 focus:ring-yellow-400/50 transition-all text-lg disabled:opacity-50 disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                   placeholder="Enter amount"
                 />
               </div>
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Payment Screenshot</label>
               {screenshotUrl ? (
                 <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-yellow-400/50 bg-slate-900 group">
                    <img src={screenshotUrl} alt="Screenshot" className="w-full max-h-48 object-cover opacity-80" />
                    {!hasPendingRequest && (
                      <button type="button" onClick={() => setScreenshotUrl('')} className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                         <XCircle className="w-8 h-8 text-white mb-2" />
                         <span className="text-white text-xs font-bold uppercase tracking-wider">Remove</span>
                      </button>
                    )}
                 </div>
               ) : (
                 <label className={`flex flex-col items-center justify-center w-full h-32 bg-slate-900 border-2 border-dashed border-slate-700 rounded-xl transition-all group ${hasPendingRequest ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-yellow-400/30 hover:bg-slate-800'}`}>
                    <div className={`w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center mb-2 transition-colors ${!hasPendingRequest && 'group-hover:bg-yellow-400/10 group-hover:text-yellow-400'}`}>
                      <Upload className={`w-5 h-5 text-slate-500 ${!hasPendingRequest && 'group-hover:text-yellow-400'}`} />
                    </div>
                    <span className={`text-sm font-medium text-slate-400 transition-colors ${!hasPendingRequest && 'group-hover:text-yellow-400'}`}>Tap to upload receipt</span>
                    <input type="file" required accept="image/*" className="hidden" disabled={hasPendingRequest} onChange={handleImageUpload} />
                 </label>
               )}
            </div>

            {!hasPendingRequest && (
              <button
                 type="submit"
                 disabled={!amount || !screenshotUrl || isSubmitting}
                 className="w-full mt-2 bg-yellow-400 text-black font-black uppercase tracking-wider py-4 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(234,179,8,0.3)] hover:shadow-[0_0_25px_rgba(234,179,8,0.4)] transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Submit Request'}
              </button>
            )}
            
            <div className="flex items-start gap-2 mt-1">
               <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
               <p className="text-[10px] text-slate-500 leading-tight">Your wallet will be credited once the admin verifies the payment screenshot. This may take up to 2 hours.</p>
            </div>
          </form>

          {/* History */}
          <div className="mt-4">
             <h2 className="text-sm font-bold text-white mb-4 uppercase tracking-wider flex items-center gap-2">
               <History className="w-4 h-4 text-yellow-400" /> Recent Requests
             </h2>
             
             <div className="flex flex-col gap-3">
               {loadingHistory ? (
                  <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-500" /></div>
               ) : history.length === 0 ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center text-sm text-slate-500">No recharge requests found.</div>
               ) : (
                 history.slice(0, 10).map((req) => (
                   <div key={req.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                         <div className="flex items-center gap-2">
                           <span className="text-xl font-bold text-white">₹{req.amount}</span>
                         </div>
                         <div className={`px-2 py-0.5 rounded uppercase tracking-wider text-[10px] font-bold border flex items-center gap-1 ${getStatusColor(req.status)}`}>
                           {getStatusIcon(req.status)}
                           {req.status}
                         </div>
                      </div>
                      <div className="flex justify-between items-end border-t border-slate-800 pt-2 mt-1">
                         <span className="text-[10px] text-slate-500">{req.createdAt?.toDate().toLocaleDateString()} {req.createdAt?.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                   </div>
                 ))
               )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Ensure lucide icon 'History' is also imported. wait, I forgot 'History' in imports.
