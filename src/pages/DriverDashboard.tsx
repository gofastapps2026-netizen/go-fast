import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LogOut, Navigation, Power, Check, X, Navigation as SelectIcon, Wallet, ChevronLeft, Upload, FileCheck, CheckCircle2, Loader2, User as UserIcon, Home, Clock, History, CircleDollarSign, Edit3, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMap, useMapsLibrary, Marker } from '@vis.gl/react-google-maps';
import { useNavigate } from 'react-router-dom';
import { MapProvider } from '../components/MapProvider';
import { getAuth } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import BackButton from '../components/BackButton';
import LogoutButton from '../components/LogoutButton';
import BlockedAccount from '../components/BlockedAccount';
import CameraCaptureModal from '../components/CameraCaptureModal';
import UploadOptionsModal from '../components/UploadOptionsModal';

import ImageViewerModal from '../components/ImageViewerModal';

function RouteDisplay({ currentRide, driverPos }: { currentRide: any, driverPos: [number, number] | null }) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const [directionsRenderer, setDirectionsRenderer] = useState<google.maps.DirectionsRenderer | null>(null);

  useEffect(() => {
    if (!routesLib || !map) return;
    setDirectionsRenderer(new routesLib.DirectionsRenderer({ map }));
  }, [routesLib, map]);

  useEffect(() => {
    if (!directionsRenderer || !routesLib || !map) return;

    if (!currentRide && driverPos) {
       map.panTo({lat: driverPos[0], lng: driverPos[1]});
       map.setZoom(19);
       directionsRenderer.setMap(null);
       return;
    }
    
    if (currentRide && currentRide.pickup && currentRide.dropoff) {
       let origin: any = currentRide.pickup;
       let destination: any = currentRide.dropoff;
       
       if (typeof origin === 'string' && origin.includes(',')) {
         const parts = origin.split(',');
         origin = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
       } else if (currentRide.pickupCoords) {
           origin = { lat: currentRide.pickupCoords[0], lng: currentRide.pickupCoords[1] };
       }

       if (typeof destination === 'string' && destination.includes(',')) {
         const parts = destination.split(',');
         destination = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
       } else if (currentRide.dropoffCoords) {
           destination = { lat: currentRide.dropoffCoords[0], lng: currentRide.dropoffCoords[1] };
       }

       const directionsService = new routesLib.DirectionsService();
       directionsService.route({
           origin,
           destination,
           travelMode: google.maps.TravelMode.DRIVING 
       }).then(res => {
           directionsRenderer.setMap(map);
           directionsRenderer.setDirections(res);
       }).catch(e => console.error(e));
    }

    return () => {
       directionsRenderer.setMap(null);
    }
  }, [currentRide, driverPos, directionsRenderer, routesLib, map]);

  if (!driverPos && !currentRide) return null;
  
  return (
    <>
      {driverPos && !currentRide && (
         <Marker position={{lat: driverPos[0], lng: driverPos[1]}} />
      )}
    </>
  );
}

export default function DriverDashboard() {
  const { setRole, user } = useAuth();
  const navigate = useNavigate();
  
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);
  const [isProfileComplete, setIsProfileComplete] = useState(false);
  
  const [isOnline, setIsOnline] = useState(false);
  const [hasRequest, setHasRequest] = useState(false);
  const [inRide, setInRide] = useState(false);

  // Registration Form State
  const [formData, setFormData] = useState({
    fullName: '',
    mobileNumber: '',
    vehicleType: '',
    vehicleNumber: '',
    profilePhoto: '',
    vehiclePhoto: '',
    licensePhoto: '',
    idProofPhoto: '',
    driverId: '',
    approvalStatus: '',
    walletBalance: 0,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const [driverPos, setDriverPos] = useState<[number, number] | null>(null);
  const [currentAddress, setCurrentAddress] = useState("Locating...");
  const geocodingLib = useMapsLibrary('geocoding');

  const fetchDriverLocation = useCallback(() => {
    if (!navigator.geolocation) {
       setCurrentAddress("Geolocation not supported");
       return;
    }

    setCurrentAddress("Locating...");
    
    let locationResolved = false;

    const requestLocation = (highAccuracy: boolean) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          locationResolved = true;
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          setDriverPos([lat, lon]);
          setCurrentAddress('Locating...');

          fetch(`/api/geocode?latlng=${lat},${lon}`)
             .then(res => res.json())
             .then(response => {
                if (response.results && response.results.length > 0) {
                   let village = '';
                   let area = '';
                   let district = '';

                   response.results[0].address_components.forEach((comp: any) => {
                      const types = comp.types;
                      if (types.includes('neighborhood') || types.includes('sublocality_level_2') || types.includes('administrative_area_level_3') || types.includes('sublocality_level_3')) {
                        village = village || comp.long_name;
                      }
                      if (types.includes('sublocality_level_1') || types.includes('locality')) {
                        area = area || comp.long_name;
                      }
                      if (types.includes('administrative_area_level_2')) {
                        district = district || comp.long_name;
                      }
                   });

                   const parts = [village, area, district].filter(Boolean);
                   const uniqueParts = Array.from(new Set(parts));
                   const formatted = uniqueParts.length > 0 ? uniqueParts.join(", ") : response.results[0].formatted_address;
                   setCurrentAddress(formatted);
                } else {
                   setCurrentAddress('Current Location');
                }
             }).catch(() => setCurrentAddress('Current Location'));
        },
        (error) => {
          if (highAccuracy) {
             requestLocation(false);
          } else {
             locationResolved = true;
             console.error("Location error", error);
             // Use fallback coordinates for AI Studio Preview
             const lat = 28.6139;
             const lon = 77.2090;
             setDriverPos([lat, lon]);
             setCurrentAddress(`Fallback: New Delhi (Error: ${error.message})`);
          }
        },
        { enableHighAccuracy: highAccuracy, timeout: highAccuracy ? 5000 : 10000, maximumAge: 0 }
      );
    };
    
    requestLocation(true);

    // Timeout fallback for iframes that block geolocation silently
    setTimeout(() => {
      if (!locationResolved) {
        locationResolved = true;
        const lat = 28.6139;
        const lon = 77.2090;
        setDriverPos([lat, lon]);
        setCurrentAddress('Fallback: New Delhi (GPS Timeout)');
      }
    }, 12000);
  }, []);

  useEffect(() => {
    fetchDriverLocation();
  }, [fetchDriverLocation]);

  const [rideStats, setRideStats] = useState({
    todayEarnings: 0,
    todayTrips: 0,
    yesterdayEarnings: 0,
    last7DaysEarnings: 0,
    thisMonthEarnings: 0,
    lifetimeEarnings: 0,
    totalTrips: 0
  });
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [currentRide, setCurrentRide] = useState<any>(null);

  useEffect(() => {
    if (!user || !db) return;
    let isMounted = true;

    const docRef = doc(db, 'drivers', user.uid);
    const unsubscribeProfile = onSnapshot(docRef, (docSnap) => {
      if (isMounted && docSnap.exists() && docSnap.data().driverProfileCompleted) {
        const data = docSnap.data();
        setFormData({
          fullName: data.fullName || '',
          mobileNumber: data.mobileNumber || '',
          vehicleType: (data.vehicleType === 'Car Non AC' ? 'Mini Car' : data.vehicleType) || '',
          vehicleNumber: data.vehicleNumber || '',
          profilePhoto: data.profilePhoto || '',
          vehiclePhoto: data.vehiclePhoto || '',
          licensePhoto: data.licensePhoto || '',
          idProofPhoto: data.idProofPhoto || '',
          driverId: data.driverId || '',
          approvalStatus: data.approvalStatus || '',
          walletBalance: data.walletBalance || 0,
        });
        setIsOnline(data.isOnline || false);
        setIsProfileComplete(true);
      }
      if (isMounted) setIsCheckingProfile(false);
    }, (err) => {
      console.error("Failed to check profile", err);
      if (isMounted) setIsCheckingProfile(false);
    });

    // Firebase listener for driver rides history
    const qRides = query(
      collection(db, 'rides'),
      where('driverId', '==', user.uid)
    );
    const unsubscribeRides = onSnapshot(qRides, (snapshot) => {
      if (!isMounted) return;
      const history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      const completedRides = history.filter((r: any) => r.status === 'COMPLETED');
      
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startOfYesterday = startOfToday - 86400000;
      const startOf7DaysAgo = startOfToday - 6 * 86400000;
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

      let todayEarnings = 0;
      let todayTrips = 0;
      let yesterdayEarnings = 0;
      let last7DaysEarnings = 0;
      let thisMonthEarnings = 0;
      let lifetimeEarnings = 0;

      completedRides.forEach((r: any) => {
        const fare = r.fare || 0;
        lifetimeEarnings += fare;
        
        let rideTime = 0;
        if (r.createdAt && typeof r.createdAt.toMillis === 'function') {
           rideTime = r.createdAt.toMillis();
        } else if (typeof r.createdAt === 'number') {
           rideTime = r.createdAt;
        }

        if (rideTime >= startOfToday) {
           todayEarnings += fare;
           todayTrips++;
        } else if (rideTime >= startOfYesterday && rideTime < startOfToday) {
           yesterdayEarnings += fare;
        }

        if (rideTime >= startOf7DaysAgo) {
           last7DaysEarnings += fare;
        }

        if (rideTime >= startOfMonth) {
           thisMonthEarnings += fare;
        }
      });

      setRideHistory(completedRides.sort((a: any, b: any) => {
        const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
        const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
        return bTime - aTime;
      }));
      
      setRideStats({
        todayEarnings,
        todayTrips,
        yesterdayEarnings,
        last7DaysEarnings,
        thisMonthEarnings,
        lifetimeEarnings,
        totalTrips: completedRides.length
      });
      
      // Also sync currentRide if it changed externally (e.g. cancelled)
      const ongoing = history.find(r => r.status === 'ACCEPTED' || r.status === 'ARRIVED' || r.status === 'IN_TRANSIT');
      if (ongoing && !inRide) {
        setCurrentRide(ongoing);
        setInRide(true);
        setHasRequest(false);
      } else if (!ongoing && inRide) {
        setInRide(false);
        setCurrentRide(null);
      }
    });

    // Listen to wallet history
    const qWallet = query(
      collection(db, 'wallet_recharge_requests'),
      where('driverId', '==', user.uid)
    );
    const unsubscribeWallet = onSnapshot(qWallet, (snapshot) => {
      if (!isMounted) return;
      const historyData = snapshot.docs.map(doc => doc.data());
      const approvedBalance = historyData
         .filter(req => req.status === 'approved')
         .reduce((sum, req) => sum + (Number(req.amount) || 0), 0);
      
      setFormData(prev => ({
        ...prev,
        walletBalance: approvedBalance
      }));
    });

    // Max 1.5s waiting time
    const timeout = setTimeout(() => {
      if (isMounted) setIsCheckingProfile(false);
    }, 1500);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      unsubscribeRides();
      unsubscribeProfile();
      unsubscribeWallet();
    };
  }, [user]);

  useEffect(() => {
    if (!isOnline || inRide || !db) {
      if (!inRide) setHasRequest(false);
      return;
    }
    
    // Listen for ONE pending ride
    const qPending = query(
      collection(db, 'rides'),
      where('status', '==', 'SEARCHING'),
      limit(1)
    );

    const unsubscribe = onSnapshot(qPending, (snapshot) => {
      if (!snapshot.empty) {
        // Find if any available request
        const doc = snapshot.docs[0];
        const rideData = { id: doc.id, ...doc.data() };
        setCurrentRide(rideData);
        setHasRequest(true);
      } else {
        setHasRequest(false);
        if (!inRide) setCurrentRide(null);
      }
    });

    return () => unsubscribe();
  }, [isOnline, inRide, db]);

  const [activeTab, setActiveTab] = useState<'home' | 'profile' | 'earnings' | 'history'>('home');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileUpdateSuccess, setProfileUpdateSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [uploadingFields, setUploadingFields] = useState<Record<string, any>>({});

  const [cameraState, setCameraState] = useState<{ isOpen: boolean; fieldId: string; facingMode: 'user' | 'environment' } | null>(null);
  const [uploadOptionsState, setUploadOptionsState] = useState<{ isOpen: boolean; fieldId: string } | null>(null);
  const [viewerState, setViewerState] = useState<{ isOpen: boolean; fieldId: string; imageUrl: string; label: string; capturePref?: 'user'|'environment'; allowOptions?: boolean } | null>(null);

  const triggerUploadFlow = (docId: string, capturePref?: 'user' | 'environment', allowOptions?: boolean) => {
    if (allowOptions) {
       setUploadOptionsState({ isOpen: true, fieldId: docId });
    } else {
       if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
         setCameraState({ isOpen: true, fieldId: docId, facingMode: capturePref || 'environment' });
       } else {
         document.getElementById(`file-input-${docId}`)?.click();
       }
    }
  };

  const handleDocClick = (docId: string, capturePref?: 'user' | 'environment', allowOptions?: boolean, label?: string) => {
    if (uploadingFields[docId]?.uploading) return;
    
    const existingUrl = formData[docId as keyof typeof formData];
    if (existingUrl) {
       setViewerState({ 
         isOpen: true, 
         fieldId: docId, 
         imageUrl: existingUrl, 
         label: label || 'Document', 
         capturePref, 
         allowOptions 
       });
       return;
    }

    triggerUploadFlow(docId, capturePref, allowOptions);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let { name, value } = e.target;
    if (name === 'vehicleNumber') {
      value = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 13);
    }
    if (name === 'mobileNumber') {
      value = value.replace(/[^0-9]/g, '').slice(0, 10);
    }
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const compressImage = async (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 800;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(new File([blob], file.name, { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          }, 'image/jpeg', 0.6);
        };
      };
    });
  };

  const handleFileUpload = async (field: string, file: File) => {
    if (!user) {
        console.error("Missing user");
        setUploadError("Missing user info.");
        return;
    }

    setUploadError(null);
    console.log(`[Upload] Started for field: ${field}, file: ${file.name} (${file.size} bytes)`);
    setUploadingFields(prev => ({ ...prev, [field]: { uploading: true, progress: 10 } }));
    
    try {
      console.log(`[Upload] Compressing image...`);
      const compressedFile = await compressImage(file);
      console.log(`[Upload] Compressed image: ${compressedFile.size} bytes`);
      
      const fileToDataUrl = (f: File): Promise<string> => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(f);
      });
      
      console.log(`[Upload] Converting to base64...`);
      const base64String = await fileToDataUrl(compressedFile);
      
      setFormData(prev => ({ ...prev, [field]: base64String }));
      console.log(`[Upload] Form data updated with base64 string.`);
      
      setUploadingFields(prev => ({ ...prev, [field]: { uploading: false, progress: 100 } }));
    } catch (error: any) {
       console.log(`[Upload] Exception caught:`, error.message);
       setUploadError(error.message || "Failed to process image.");
       setUploadingFields(prev => ({ ...prev, [field]: { uploading: false, progress: 0 } }));
    }
  };

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !db) return;
    setUploadError(null);

    if (formData.vehicleType !== 'Toto') {
      const vNum = formData.vehicleNumber;
      if (vNum.length < 8 || vNum.length > 13) {
        alert("Vehicle number must be between 8 and 13 characters.");
        return;
      }
      
      const vNumRegex = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/;
      if (!vNumRegex.test(vNum)) {
         alert("Invalid vehicle number format.");
         return;
      }

      setIsSubmitting(true);
      try {
        const driversRef = collection(db, 'drivers');
        const q = query(driversRef, where('vehicleNumber', '==', vNum));
        
        const querySnapshot = await getDocs(q);
        
        let isDuplicate = false;
        querySnapshot.forEach((docSnapshot) => {
          if (docSnapshot.id !== user.uid) {
            isDuplicate = true;
          }
        });

        if (isDuplicate) {
          alert("Vehicle number already registered.");
          setIsSubmitting(false);
          return;
        }
      } catch (err: any) {
        console.error("Error checking vehicle number:", err);
        setUploadError(err.message || "Failed to check vehicle uniqueness.");
        setIsSubmitting(false);
        return;
      }
    } else {
      setIsSubmitting(true);
    }

    try {
      const driverId = `GF-DRV-${Math.floor(100000 + Math.random() * 900000)}`;
      
      const docRef = doc(db, 'drivers', user.uid);
      const dataToSave = {
        ...formData,
        driverId,
        driverProfileCompleted: true,
        registrationDate: new Date().toISOString(),
        approvalStatus: 'approved',
        isApproved: true,
        isOnline: true,
      };

      await setDoc(docRef, dataToSave, { merge: true });

      setFormData(prev => ({ ...prev, driverId, approvalStatus: 'approved' }));
      setIsOnline(true);
      setShowSuccess(true);
      setTimeout(() => {
        setIsProfileComplete(true);
        setShowSuccess(false);
      }, 2000);
    } catch (err: any) {
      console.error("Registration failed:", err);
      setUploadError(err.message || "Failed to register profile. Check database connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveProfileUpdates = async () => {
    if (!user || !db) return;
    setIsSubmitting(true);
    setUploadError(null);
    try {
      await updateDoc(doc(db, 'drivers', user.uid), {
        ...formData,
      });
      setProfileUpdateSuccess(true);
      setTimeout(() => {
        setProfileUpdateSuccess(false);
        setIsEditingProfile(false);
      }, 2000);
    } catch (err: any) {
      console.error("Update failed:", err);
      setUploadError(err.message || "Failed to update profile. Check database connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleOnline = async () => {
    if (!user || !db) return;
    const newOnlineStatus = !isOnline;
    setIsOnline(newOnlineStatus);
    
    try {
      await updateDoc(doc(db, 'drivers', user.uid), {
        isOnline: newOnlineStatus
      });
    } catch (e) {
      console.error("Failed to toggle online status", e);
    }
  };

  const acceptRequest = async () => {
    if (!currentRide || !user || !db) return;
    try {
      await updateDoc(doc(db, 'rides', currentRide.id), {
        status: 'ACCEPTED',
        driverId: user.uid,
        driverName: formData.fullName,
        driverVehicle: formData.vehicleNumber || formData.vehicleType,
      });
      setHasRequest(false);
      setInRide(true);
    } catch (e) {
      console.error("Failed to accept ride", e);
    }
  };

  const declineRequest = () => {
    // For now simplistic decline: just clear current ride locally,
    // Note: in a real app, we would add the driver to a 'declinedBy' array so they don't see it again.
    setHasRequest(false);
    setCurrentRide(null);
  };

  const endRide = async () => {
    if (!currentRide || !user || !db) return;
    try {
      await updateDoc(doc(db, 'rides', currentRide.id), {
        status: 'COMPLETED'
      });
      setInRide(false);
      setCurrentRide(null);
    } catch (e) {
      console.error("Failed to end ride", e);
    }
  };

  const isToto = formData.vehicleType === 'Toto';
  const isValidVehicleNumber = isToto ? true : (
    formData.vehicleNumber.length >= 8 && 
    formData.vehicleNumber.length <= 13 &&
    /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/.test(formData.vehicleNumber)
  );
  const isValidMobile = formData.mobileNumber.length === 10 && /^[0-9]{10}$/.test(formData.mobileNumber);
  
  const isFormValid = Boolean(
    formData.fullName.trim() &&
    isValidMobile &&
    formData.vehicleType &&
    isValidVehicleNumber &&
    formData.profilePhoto &&
    formData.vehiclePhoto &&
    (isToto || formData.licensePhoto)
  );

  const isUploadingAny = Object.values(uploadingFields).some((field: any) => field?.uploading);

  // Check if blocked
  const [isBlocked, setIsBlocked] = useState<{ status: boolean; reason?: string }>({ status: false });
  
  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
      if (docSnap.exists() && docSnap.data().isBlocked) {
        setIsBlocked({ status: true, reason: docSnap.data().blockReason });
      } else {
        setIsBlocked({ status: false });
      }
    });
    return () => unsubscribe();
  }, [user]);

  if (isBlocked.status) {
    return <BlockedAccount reason={isBlocked.reason} />;
  }

  if (isCheckingProfile) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#050b18]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-yellow-400" />
          <p className="text-sm font-medium tracking-widest text-slate-400">LOADING PROFILE...</p>
        </div>
      </div>
    );
  }

  if (!isProfileComplete) {
    return (
      <div className="h-full w-full bg-[#050b18] text-white flex flex-col p-4 sm:p-6 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        {/* Universal Header */}
        <div className="flex justify-center mb-6 shrink-0">
          <div className="flex items-center gap-4 bg-[#0a192f] p-2 pl-2 pr-2.5 rounded-full border border-slate-700/50 shadow-lg pointer-events-auto">
             <BackButton 
                className="relative z-[90] w-10 h-10 min-w-0 min-h-0 !static pointer-events-auto rounded-full bg-slate-800 flex items-center justify-center hover:bg-slate-700 transition-all border border-white/10 group cursor-pointer"
             />
             
             <div className="flex items-center gap-2 px-1">
               <div className="w-8 h-8 rounded-full bg-yellow-400 flex items-center justify-center shadow-md">
                  <span className="text-black font-black text-lg pb-[2px]">⚡</span>
               </div>
               <span className="font-bold text-lg sm:text-xl tracking-tighter text-white drop-shadow-md">GO FAST</span>
             </div>

             <LogoutButton style={{ display: 'flex', alignItems: 'center', pointerEvents: 'auto', position: 'relative', top: 'auto', right: 'auto' }} className="!static !h-10 !border-white/10 !bg-slate-800 hover:!bg-slate-700" />
          </div>
        </div>

        <div className="max-w-md w-full mx-auto relative shrink-0">
          <div className="flex items-center gap-3 mb-5">
             <div className="p-2.5 bg-yellow-400 rounded-xl">
               <UserIcon className="w-5 h-5 text-black" />
             </div>
             <div>
                <h1 className="text-xl font-black tracking-tight">Driver Registration</h1>
                <p className="text-slate-400 text-xs">Complete your profile to start earning.</p>
             </div>
          </div>

          {uploadError && (
             <div className="mb-4 p-4 bg-red-500/20 border border-red-500 text-red-100 rounded-xl">
                <span className="font-bold flex items-center gap-2">⚠️ Error</span> 
                <p className="mt-2 text-sm">{uploadError}</p>
             </div>
          )}

          <form onSubmit={submitRegistration} className="flex flex-col gap-3 pb-8">
             <div className="bg-[#0a192f] border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
                
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold tracking-wide text-slate-400">Full Name</label>
                   <input required name="fullName" value={formData.fullName} onChange={handleInputChange} type="text" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 placeholder-slate-600 text-sm text-white focus:border-yellow-400 focus:outline-none transition-colors" placeholder="Enter Full Name" />
                </div>

                <div className="flex flex-col md:flex-row gap-3">
                   <div className="flex flex-col gap-1 flex-1">
                      <label className="text-xs font-semibold tracking-wide text-slate-400">Mobile Number</label>
                      <input required name="mobileNumber" value={formData.mobileNumber} onChange={handleInputChange} type="tel" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 placeholder-slate-600 text-sm text-white focus:border-yellow-400 focus:outline-none transition-colors" placeholder="e.g. 9876543210" />
                      {formData.mobileNumber.length > 0 && formData.mobileNumber.length < 10 && (
                        <span className="text-xs text-red-500 font-medium">Must be exactly 10 digits</span>
                      )}
                   </div>
                   <div className="flex flex-col gap-1 flex-1">
                      <label className="text-xs font-semibold tracking-wide text-slate-400">Vehicle Type</label>
                      <select required name="vehicleType" value={formData.vehicleType} onChange={handleInputChange} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:border-yellow-400 focus:outline-none transition-colors appearance-none">
                         <option value="" disabled>Select Vehicle Type</option>
                         <option value="Bike">Bike</option>
                         <option value="Toto">Toto</option>
                         <option value="Mini Car">Mini Car</option>
                         <option value="Car AC">Car AC</option>
                      </select>
                   </div>
                </div>

                {!isToto && (
                   <div className="flex flex-col gap-1">
                      <label className="text-xs font-semibold tracking-wide text-slate-400">Vehicle Number</label>
                      <input required name="vehicleNumber" value={formData.vehicleNumber} autoComplete="off" onChange={handleInputChange} type="text" className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 placeholder-slate-600 text-sm text-white focus:border-yellow-400 focus:outline-none transition-colors uppercase" placeholder="e.g. WB24AB1234" />
                      {formData.vehicleNumber.length > 0 && !isValidVehicleNumber && (
                        <span className="text-xs text-red-500 font-medium">Enter a valid registration number (e.g. WB24AB1234)</span>
                      )}
                   </div>
                )}
                
                <div className="h-px bg-slate-800 my-1" />

                <div className="flex flex-col gap-2">
                   <label className="text-xs font-semibold tracking-wide text-slate-400">Document Uploads</label>
                   
                   {[
                      { id: 'profilePhoto', label: 'Selfie / Profile Photo', capture: 'user', allowOptions: false },
                      { id: 'vehiclePhoto', label: 'Vehicle Photo With Driver', capture: 'environment', allowOptions: false },
                      !isToto ? { id: 'licensePhoto', label: 'Driving License', allowOptions: true } : null,
                      { id: 'idProofPhoto', label: 'ID Proof (Optional)', allowOptions: true, optional: true }
                   ].filter(Boolean).map(doc => doc && (
                      <div key={doc.id} className="relative">
                        <input
                           id={`file-input-${doc.id}`}
                           type="file"
                           accept="image/*"
                           className="hidden"
                           onChange={(e) => {
                             if (e.target.files?.[0]) handleFileUpload(doc.id, e.target.files[0]);
                           }}
                           disabled={uploadingFields[doc.id]?.uploading}
                        />
                        <div 
                           onClick={() => handleDocClick(doc.id, doc.capture as any, doc.allowOptions, doc.label)}
                           className={`border border-dashed ${formData[doc.id as keyof typeof formData] ? 'border-green-500 bg-green-500/5' : 'border-slate-700 bg-slate-800/20 hover:border-yellow-400/50 hover:bg-slate-800/50'} rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors`}
                        >
                           <div className="flex items-center gap-3">
                              {uploadingFields[doc.id]?.uploading ? (
                                <div className="flex items-center gap-2">
                                   <Loader2 className="w-5 h-5 text-yellow-400 animate-spin shrink-0" />
                                   <span className="text-yellow-400 text-sm font-medium">Uploading... {Math.max(1, uploadingFields[doc.id].progress || 1)}%</span>
                                </div>
                              ) : formData[doc.id as keyof typeof formData] ? (
                                <div className="flex items-center gap-3">
                                   <span className="text-sm text-green-500 font-medium">{doc.label}</span>
                                </div>
                              ) : (
                                <>
                                  <Upload className="w-5 h-5 text-slate-500 shrink-0" />
                                  <span className="text-sm text-slate-300">{doc.label}</span>
                                </>
                              )}
                           </div>
                           {formData[doc.id as keyof typeof formData] && !uploadingFields[doc.id]?.uploading && (
                           <div className="flex items-center gap-3 self-end sm:self-auto">
                             <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-2">
                               <span className="text-[10px] sm:text-xs text-green-500 uppercase font-bold tracking-wider">Uploaded Successfully</span>
                               <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 shrink-0 hidden sm:block" />
                             </div>
                             <div className="w-10 h-10 rounded bg-slate-800 shrink-0 overflow-hidden border border-green-500/30">
                                <img src={formData[doc.id as keyof typeof formData]} alt="preview" className="w-full h-full object-cover" />
                             </div>
                           </div>
                           )}
                        </div>
                      </div>
                   ))}
                </div>
             </div>

             <button type="submit" disabled={isSubmitting || !isFormValid || isUploadingAny} className="mt-2 w-full bg-yellow-400 text-black font-bold text-base uppercase tracking-widest py-3.5 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-yellow-500 transition-colors shadow-lg active:scale-95 flex justify-center items-center gap-2">
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Submit Registration'}
             </button>
          </form>

          {cameraState && (
            <CameraCaptureModal
              facingMode={cameraState.facingMode}
              captureType={cameraState.fieldId === 'vehiclePhoto' ? 'vehicle' : cameraState.fieldId === 'profilePhoto' ? 'selfie' : 'document'}
              onCapture={(file) => {
                setCameraState(null);
                handleFileUpload(cameraState.fieldId, file);
              }}
              onFallback={() => {
                const docId = cameraState.fieldId;
                setCameraState(null);
                setTimeout(() => document.getElementById(`file-input-${docId}`)?.click(), 300);
              }}
              onClose={() => setCameraState(null)}
            />
          )}

          <UploadOptionsModal
            isOpen={!!uploadOptionsState}
            onClose={() => setUploadOptionsState(null)}
            onSelectOption={(option) => {
               if (!uploadOptionsState) return;
               const docId = uploadOptionsState.fieldId;
               setUploadOptionsState(null);
               if (option === 'camera') {
                 setTimeout(() => {
                   if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                      setCameraState({ isOpen: true, fieldId: docId, facingMode: 'environment' });
                   } else {
                      document.getElementById(`file-input-${docId}`)?.click();
                   }
                 }, 300);
               } else {
                 setTimeout(() => document.getElementById(`file-input-${docId}`)?.click(), 300);
               }
            }}
          />

          <AnimatePresence>
             {showSuccess && (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center justify-center bg-[#050b18]/90 backdrop-blur-sm rounded-3xl">
                   <div className="bg-slate-900 border border-slate-700 p-8 rounded-3xl flex flex-col items-center justify-center shadow-2xl">
                      <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mb-4">
                         <CheckCircle2 className="w-10 h-10 text-green-500" />
                      </div>
                      <h2 className="text-2xl font-black text-white mb-2 tracking-tight">Registration Successful!</h2>
                      <p className="text-slate-400 text-center text-sm mb-6">Your driver profile is ready.</p>
                      <Loader2 className="w-6 h-6 animate-spin text-yellow-400" />
                   </div>
                </motion.div>
             )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-[#0a192f] relative">
      
      <div className="flex-1 relative w-full flex flex-col">
        
        {/* HOME TAB (Scrollable Content) */}
        <div className={`absolute inset-0 flex flex-col overflow-y-auto overflow-x-hidden ${activeTab === 'home' ? 'z-10' : 'z-0 opacity-0 pointer-events-none'}`} style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
          
          {/* Top Section */}
          <div className="flex flex-col z-20 p-4 sm:p-5 pb-6 gap-4 bg-gradient-to-b from-[#0a192f] via-[#0a192f]/90 to-[#0a192f]/20 shrink-0 pointer-events-auto bg-[#0a192f]">
             {/* Universal Header */}
             <div className="flex justify-center mb-2 shrink-0 max-w-2xl mx-auto w-full">
               <div className="flex items-center gap-4 bg-slate-900 border border-slate-700/50 p-2 pl-2 pr-2.5 rounded-full shadow-lg w-full max-w-sm justify-between">
                  <BackButton 
                     className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center hover:bg-slate-700 transition-all border border-white/10 group cursor-pointer"
                  />
                  
                  <div className="flex items-center gap-2 px-1">
                    <div className="w-8 h-8 rounded-full bg-yellow-400 flex items-center justify-center shadow-md">
                       <span className="text-black font-black text-lg pb-[2px]">⚡</span>
                    </div>
                    <span className="font-bold text-lg sm:text-xl tracking-tighter text-white drop-shadow-md">GO FAST</span>
                  </div>

                  <LogoutButton style={{ display: 'flex', alignItems: 'center' }} className="!static !h-10 !border-white/10 !bg-slate-800 hover:!bg-slate-700" />
               </div>
             </div>

             {/* Driver Profile Card */}
             <div className="flex flex-col items-center gap-4 w-full">
               {!inRide && (
                 <div className="bg-slate-900 border border-slate-700 shadow-xl rounded-3xl p-5 flex items-center gap-5 w-full max-w-sm">
                   <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full overflow-hidden bg-slate-800 border-2 border-slate-600 shrink-0 flex items-center justify-center shadow-lg relative">
                     {formData.profilePhoto ? (
                      <img src={formData.profilePhoto} alt="Driver" className="w-full h-full object-cover" />
                     ) : (
                      <UserIcon className="w-8 h-8 text-slate-400" />
                     )}
                   </div>
                   <div className="flex flex-col flex-1 min-w-0">
                     <h3 className="text-white font-black text-2xl truncate tracking-tight">{formData.fullName || "Driver"}</h3>
                     <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                       <span className={`w-3 h-3 rounded-full shadow-md shrink-0 ${isOnline ? 'bg-green-500 shadow-green-500/50' : 'bg-slate-500'}`} />
                       <span className="text-slate-300 text-[13px] font-bold uppercase tracking-widest leading-none">{formData.vehicleType || "Vehicle"}</span>
                       {formData.vehicleNumber && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-slate-600 block shrink-0" />
                            <span className="text-yellow-400 text-[13px] font-bold uppercase tracking-wider truncate leading-none">{formData.vehicleNumber}</span>
                          </>
                       )}
                     </div>
                   </div>
                 </div>
               )}

               {/* Wallet Card */}
               {!inRide && (
                 <div className="bg-gradient-to-r from-slate-900 to-slate-800 border-2 border-slate-700/80 shadow-xl rounded-2xl p-5 flex items-center justify-between w-full max-w-sm relative overflow-hidden">
                   <div className="absolute right-0 top-0 w-32 h-32 bg-yellow-400/5 rounded-full blur-2xl -mt-10 -mr-10 pointer-events-none" />
                   
                   <div className="flex flex-col relative z-10">
                     <div className="flex items-center gap-1.5 mb-1.5 shadow-sm">
                       <Wallet className="w-4 h-4 text-slate-400" />
                       <span className="text-[11px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-0.5">Wallet Balance</span>
                     </div>
                     <span className="text-3xl font-black text-white tracking-tighter leading-none mt-0.5">
                       ₹{formData.walletBalance || 0}
                     </span>
                   </div>

                   <div className="flex flex-col gap-2 shrink-0 relative z-10 w-[140px]">
                     <button onClick={() => navigate('/driver/recharge')} className="w-full bg-yellow-400 text-black px-4 py-2 text-center rounded-full font-bold text-[11px] tracking-wide shadow-[0_4px_14px_0_rgba(234,179,8,0.39)] hover:shadow-[0_6px_20px_rgba(234,179,8,0.23)] hover:bg-yellow-300 transition-all duration-200 uppercase whitespace-nowrap overflow-hidden text-ellipsis">
                       Recharge Wallet
                     </button>
                     <button onClick={() => navigate('/driver/wallet-history')} className="w-full bg-slate-800 text-slate-300 border border-slate-700 px-4 py-2 text-center rounded-full font-bold text-[11px] tracking-wide hover:bg-slate-700 hover:text-white transition-all duration-200 uppercase flex items-center justify-center gap-1.5 whitespace-nowrap overflow-hidden text-ellipsis">
                       <History className="w-3.5 h-3.5 flex-shrink-0" /> History
                     </button>
                   </div>
                 </div>
               )}

               {/* Quick Stats Overlay (Top) */}
               {isOnline && !inRide && (
                 <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-4 px-6 sm:px-8 flex w-full max-w-sm justify-between shadow-xl">
                   <div className="text-center flex-1">
                     <p className="text-xs text-slate-300 font-bold uppercase tracking-widest mb-1">Today's Earnings</p>
                     <p className="text-3xl sm:text-4xl font-black text-[#4ade80] leading-none mt-1.5">₹{rideStats.todayEarnings}</p>
                   </div>
                   <div className="w-px bg-slate-600 shrink-0 mx-2" />
                   <div className="text-center flex-1">
                     <p className="text-xs text-slate-300 font-bold uppercase tracking-widest mb-1">Today's Trips</p>
                     <p className="text-3xl sm:text-4xl font-black text-white leading-none mt-1.5">{rideStats.todayTrips}</p>
                   </div>
                 </div>
               )}
             </div>
          </div>

          {/* Map Area */}
          <div className="w-full h-[45vh] shrink-0 relative z-0 pointer-events-auto border-y border-slate-700 bg-[#0d2240]">
             {driverPos ? (
               <MapProvider center={driverPos}>
                  <RouteDisplay currentRide={currentRide} driverPos={driverPos} />
               </MapProvider>
             ) : (
               <div className="flex items-center justify-center h-full w-full opacity-50">
                  <Navigation className="w-8 h-8 animate-pulse text-[#4285F4]" />
               </div>
             )}
             <div className="absolute inset-x-0 bottom-6 z-20 pointer-events-none px-4 flex justify-center flex-col items-center gap-1">
                <div className="bg-[#0a192f]/80 backdrop-blur-md border border-slate-700/50 rounded-xl py-2 px-4 shadow-lg text-xs font-medium text-slate-300 text-center max-w-sm flex items-center justify-center gap-2 pointer-events-auto">
                   <span>{currentAddress}</span>
                   <button 
                     onClick={fetchDriverLocation} 
                     title="Refresh Location"
                     className="p-1 -m-1 text-slate-400 hover:text-yellow-400 transition-colors bg-slate-800/50 rounded-full"
                   >
                     <Navigation className="w-3.5 h-3.5" />
                   </button>
                </div>
                {driverPos && (
                  <div style={{display:'none'}} />
                )}
             </div>
             {/* Map overlay darkening when offline */}
             {!isOnline && (
                <div className="absolute inset-0 bg-[#0a192f]/80 backdrop-blur-sm z-10 transition-all flex items-center justify-center pointer-events-none">
                   <div className="select-none text-center transform -translate-y-12">
                       <Power className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                       <h2 className="text-slate-400 font-bold text-xl tracking-widest uppercase">Offline</h2>
                   </div>
                </div>
             )}
          </div>

      {/* Control Panel (Bottom) */}
      <div className="relative z-20 w-full sm:w-[500px] sm:mx-auto flex flex-col pointer-events-none sm:mb-6 shrink-0 pb-10 flex-1">
        


        <div className="w-full h-full bg-[#0d213f] rounded-t-[32px] sm:rounded-3xl border-t sm:border border-slate-700 shadow-[0_-10px_50px_rgba(0,0,0,0.5)] flex flex-col pointer-events-auto shrink-0">
          <div className="p-5 sm:p-7 flex flex-col shrink-0">
            <div className="w-14 h-1.5 bg-slate-700/50 rounded-full mx-auto mb-6 sm:hidden shrink-0" />

          {!hasRequest && !inRide && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-4 sm:py-6 pb-2 flex-1">
              <button 
                onClick={toggleOnline}
                className={`w-20 h-20 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 active:scale-90 cursor-pointer relative overflow-hidden ${
                  isOnline 
                  ? 'bg-green-500 text-white shadow-[0_0_30px_rgba(34,197,94,0.4)]' 
                  : 'bg-slate-800 border-2 border-red-500 text-red-500 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                }`}
              >
                <motion.div
                  initial={false}
                  animate={{ scale: isOnline ? 1.1 : 1 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                >
                  <Power className="w-8 h-8" strokeWidth={2.5} />
                </motion.div>
              </button>
              
              <div className="mt-6 flex flex-col items-center gap-1.5">
                <span className={`text-xl font-black tracking-widest uppercase transition-colors duration-300 ${isOnline ? 'text-green-500' : 'text-red-500'}`}>
                  {isOnline ? 'Online' : 'Offline'}
                </span>
                <p className="text-slate-400 text-sm font-medium text-center">
                  {isOnline ? 'Searching for trips near you...' : 'You are currently offline'}
                </p>
              </div>
            </motion.div>
          )}

          {hasRequest && !inRide && currentRide && (
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col">
               <h2 className="text-center font-black text-2xl text-yellow-400 animate-pulse shrink-0 mb-6 drop-shadow-md">New Ride Request!</h2>
               
               <div className="w-full pr-1">
                 <div className="bg-[#0a192f] border border-slate-700 rounded-3xl p-6 relative overflow-hidden shadow-inner">
                    <div className="absolute top-0 right-0 py-4 px-6 bg-green-500/10 text-green-400 font-black text-2xl rounded-bl-3xl border-b border-l border-green-500/20">
                      ₹ {currentRide.fare || 0}
                    </div>
                    <div className="flex flex-col gap-8 relative z-10 w-3/4">
                      <div className="flex items-start gap-5">
                        <div className="w-4 h-4 rounded-full bg-white mt-1.5 shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                        <div>
                          <p className="text-sm text-slate-400 uppercase tracking-widest font-bold mb-1">Pickup</p>
                          <p className="font-bold text-white text-xl line-clamp-2">{currentRide.pickupAddress || "Select Pickup Location"}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-5">
                        <div className="w-4 h-4 rounded-none bg-yellow-400 mt-1.5 shadow-[0_0_10px_rgba(234,179,8,0.5)]" />
                        <div>
                          <p className="text-sm text-slate-400 uppercase tracking-widest font-bold mb-1">Drop ({(currentRide.distance || 0).toFixed(1)}km)</p>
                          <p className="font-bold text-white text-xl line-clamp-2">{currentRide.dropoffAddress || "Select Dropoff Location"}</p>
                        </div>
                      </div>
                    </div>
                 </div>
               </div>

               <div className="flex gap-4 mt-6 shrink-0 pt-4 border-t border-slate-800">
                 <button onClick={declineRequest} className="px-6 py-5 rounded-2xl bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 transition-colors active:scale-95 shadow-md flex flex-col items-center justify-center gap-1 cursor-pointer">
                   <X className="w-8 h-8 text-red-400" />
                   <span className="text-sm font-bold uppercase tracking-wider text-slate-300">Decline</span>
                 </button>
                 <button onClick={acceptRequest} className="flex-1 flex items-center justify-center gap-4 py-5 rounded-2xl bg-yellow-400 hover:bg-[#d9ba20] text-black transition-colors shadow-[0_5px_20px_rgba(234,179,8,0.3)] active:scale-[0.98] cursor-pointer">
                   <Check className="w-8 h-8 font-bold" />
                   <span className="text-xl font-black uppercase tracking-widest">Accept</span>
                 </button>
               </div>
            </motion.div>
          )}

          {inRide && currentRide && (
             <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col">
                <div className="flex items-center justify-between mb-8 pb-6 border-b border-slate-800 shrink-0">
                   <div>
                     <h2 className="text-yellow-400 font-black text-2xl mb-1 flex items-center gap-2">
                       <Navigation className="w-6 h-6 fill-yellow-400" /> Ride In Progress
                     </h2>
                     <p className="text-slate-400 text-base font-medium">Head to {currentRide.status === 'ACCEPTED' ? 'Pickup' : 'Dropoff'} ({currentRide.distance?.toFixed(1)}km)</p>
                   </div>
                   <div className="w-14 h-14 bg-[#0a192f] border border-slate-700 shadow-md rounded-full flex items-center justify-center shrink-0">
                      <SelectIcon className="w-8 h-8 text-white" />
                   </div>
                </div>

                <div className="w-full pr-1 shrink-0">
                  <div className="bg-green-500/10 border border-green-500/30 rounded-3xl p-6 flex items-center justify-between mb-6 shadow-inner">
                     <div className="flex items-center gap-4">
                       <div className="p-3 bg-green-500/20 rounded-xl">
                          <Wallet className="w-8 h-8 text-green-400" />
                       </div>
                       <span className="font-bold text-white text-lg">Collect Fare</span>
                     </div>
                     <span className="text-3xl font-black text-green-400">₹ {currentRide.fare || 0}</span>
                  </div>
                </div>

                <div className="mt-auto shrink-0 pt-4 border-t border-slate-800">
                  <button 
                    onClick={endRide}
                    className="w-full py-5 bg-red-500 hover:bg-red-600 text-white font-black text-xl tracking-widest uppercase rounded-2xl transition-all shadow-[0_5px_20px_rgba(239,68,68,0.3)] active:scale-[0.98] cursor-pointer"
                  >
                    End Trip
                  </button>
                </div>
             </motion.div>
          )}
        </div>
      </div>
      </div>
     </div>

     {/* Profile Tab */}
     {activeTab === 'profile' && (
      <div className="absolute inset-0 z-20 pointer-events-auto bg-[#0a192f] text-white flex flex-col p-4 sm:p-6 overflow-y-auto w-full pb-24" style={{ WebkitOverflowScrolling: 'touch' }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <UserIcon className="w-7 h-7 text-yellow-400" /> My Profile
          </h2>
          {!isEditingProfile && (
             <button onClick={() => setIsEditingProfile(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors border border-slate-700">
                <Edit3 className="w-4 h-4" /> <span className="text-xs font-bold uppercase tracking-wider">Edit</span>
             </button>
          )}
        </div>

        {profileUpdateSuccess && (
          <div className="mb-4 bg-green-500/20 border border-green-500/50 text-green-400 px-4 py-3 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="text-sm font-bold">Profile Updated Successfully</span>
          </div>
        )}

        {isEditingProfile ? (
           <div className="flex flex-col gap-4">
             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold tracking-wide text-slate-400">Full Name</label>
                   <input required name="fullName" value={formData.fullName} onChange={handleInputChange} type="text" className="bg-[#0a192f] border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:border-yellow-400 focus:outline-none" />
                </div>
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold tracking-wide text-slate-400">Mobile Number</label>
                   <input required name="mobileNumber" value={formData.mobileNumber} onChange={handleInputChange} type="tel" className="bg-[#0a192f] border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:border-yellow-400 focus:outline-none" />
                   {formData.mobileNumber.length > 0 && formData.mobileNumber.length < 10 && (
                      <span className="text-xs text-red-500 font-medium">Must be exactly 10 digits</span>
                   )}
                </div>
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold tracking-wide text-slate-400">Vehicle Type</label>
                   <select required name="vehicleType" value={formData.vehicleType} onChange={handleInputChange} className="bg-[#0a192f] border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:border-yellow-400 focus:outline-none appearance-none">
                     <option value="Bike">Bike</option>
                     <option value="Toto">Toto</option>
                     <option value="Mini Car">Mini Car</option>
                     <option value="Car AC">Car AC</option>
                   </select>
                </div>
                {!isToto && (
                  <div className="flex flex-col gap-1">
                     <label className="text-xs font-semibold tracking-wide text-slate-400">Vehicle Number</label>
                     <input required name="vehicleNumber" value={formData.vehicleNumber} autoComplete="off" onChange={handleInputChange} type="text" className="bg-[#0a192f] border border-slate-800 rounded-lg px-3 py-2.5 text-sm uppercase text-white focus:border-yellow-400 focus:outline-none" />
                     {formData.vehicleNumber.length > 0 && !isValidVehicleNumber && (
                        <span className="text-xs text-red-500 font-medium">Enter a valid registration number</span>
                     )}
                  </div>
                )}
             </div>

             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
               <label className="text-xs font-semibold tracking-wide text-slate-400 mb-2">Update Documents</label>
               {[
                  { id: 'profilePhoto', label: 'Selfie / Profile Photo', capture: 'user', allowOptions: false },
                  { id: 'vehiclePhoto', label: 'Vehicle Photo With Driver', capture: 'environment', allowOptions: false },
                  formData.vehicleType !== 'Toto' ? { id: 'licensePhoto', label: 'Driving License', allowOptions: true } : null,
                  { id: 'idProofPhoto', label: 'ID Proof (Optional)', allowOptions: true }
               ].filter(Boolean).map(doc => doc && (
                  <div key={doc.id} className="relative">
                    <input
                       id={`file-input-${doc.id}`}
                       type="file"
                       accept="image/*"
                       className="hidden"
                       onChange={(e) => {
                         if (e.target.files?.[0]) handleFileUpload(doc.id, e.target.files[0]);
                       }}
                       disabled={uploadingFields[doc.id]?.uploading}
                    />
                    <div 
                       onClick={() => handleDocClick(doc.id, doc.capture as any, doc.allowOptions, doc.label)}
                       className="border border-dashed border-slate-700 bg-[#0a192f] rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors hover:border-yellow-400"
                    >
                       <div className="flex items-center gap-3">
                          {uploadingFields[doc.id]?.uploading ? (
                            <div className="flex items-center gap-2">
                               <Loader2 className="w-5 h-5 text-yellow-400 animate-spin shrink-0" />
                               <span className="text-yellow-400 text-sm font-medium">Uploading... {Math.max(1, uploadingFields[doc.id].progress || 1)}%</span>
                            </div>
                          ) : formData[doc.id as keyof typeof formData] ? (
                            <div className="flex items-center gap-2">
                               <span className="text-sm text-green-500 font-medium truncate">{doc.label}</span>
                            </div>
                          ) : (
                            <>
                              <ImageIcon className="w-5 h-5 text-slate-500 shrink-0" />
                              <span className="text-sm text-slate-300 truncate">{doc.label}</span>
                            </>
                          )}
                       </div>
                       {formData[doc.id as keyof typeof formData] && !uploadingFields[doc.id]?.uploading && (
                           <div className="flex items-center gap-3 self-end sm:self-auto">
                             <div className="flex flex-col items-end sm:flex-row sm:items-center sm:gap-2">
                               <span className="text-[10px] sm:text-xs text-green-500 uppercase font-bold tracking-wider">Uploaded Successfully</span>
                               <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 shrink-0 hidden sm:block" />
                             </div>
                             <div className="w-10 h-10 rounded bg-slate-800 shrink-0 overflow-hidden border border-green-500/30">
                                <img src={formData[doc.id as keyof typeof formData]} alt="preview" className="w-full h-full object-cover" />
                             </div>
                           </div>
                       )}
                    </div>
                  </div>
               ))}
             </div>
             
             <div className="flex gap-3 mt-4">
                <button onClick={() => setIsEditingProfile(false)} disabled={isSubmitting} className="flex-1 py-4 text-slate-300 font-bold uppercase tracking-wider rounded-xl hover:bg-slate-800 transition-colors">Cancel</button>
                <button onClick={saveProfileUpdates} disabled={isSubmitting || isUploadingAny || !isFormValid} className="flex-[2] py-4 bg-yellow-400 text-black font-black uppercase tracking-widest rounded-xl disabled:opacity-50 hover:bg-[#d9ba20] transition-colors flex items-center justify-center gap-2">
                   {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Check className="w-5 h-5" /> Save Changes</>}
                </button>
             </div>
           </div>
        ) : (
           <div className="flex flex-col gap-6">
             <div className="flex items-center gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
               <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-800 shrink-0 border-2 border-slate-700">
                  {formData.profilePhoto ? (
                    <img src={formData.profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-8 h-8 text-slate-500 m-auto mt-4" />
                  )}
               </div>
               <div>
                  <h3 className="text-xl font-bold text-white">{formData.fullName || "Driver Name"}</h3>
                  <p className="text-sm text-yellow-400 font-medium tracking-wide">ID: {formData.driverId || "GF-DRV-PENDING"}</p>
               </div>
             </div>
             
             <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-800/50">
                <div className="p-4 flex flex-col gap-1">
                   <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Mobile Number</span>
                   <span className="text-white text-base">{formData.mobileNumber || "Not Set"}</span>
                </div>
                <div className="p-4 flex flex-col gap-1">
                   <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Vehicle</span>
                   <span className="text-white text-base">{formData.vehicleType || "Not Set"} {formData.vehicleNumber ? `- ${formData.vehicleNumber}` : ''}</span>
                </div>
                <div className="p-4 flex flex-col gap-1">
                   <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Status</span>
                    <span className={`${formData.approvalStatus === 'approved' ? 'text-green-400' : 'text-orange-400'} font-bold uppercase tracking-wide text-sm flex items-center gap-1.5`}>
                       {formData.approvalStatus === 'approved' ? <><CheckCircle2 className="w-4 h-4"/> APPROVED</> : <><Clock className="w-4 h-4"/> PENDING</>}
                    </span>
                </div>
             </div>

             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-4 block">Uploaded Documents</span>
                <div className="grid grid-cols-2 gap-3">
                   {[
                      { id: 'profilePhoto', label: 'Selfie' },
                      { id: 'vehiclePhoto', label: 'Vehicle' },
                      formData.vehicleType !== 'Toto' ? { id: 'licensePhoto', label: 'License' } : null,
                      { id: 'idProofPhoto', label: 'ID Proof' }
                   ].filter(Boolean).map(doc => doc && (
                      <div key={doc.id} className="relative rounded-xl overflow-hidden bg-slate-800 border border-slate-700 aspect-square group">
                        {formData[doc.id as keyof typeof formData] ? (
                          <img src={formData[doc.id as keyof typeof formData]} alt={doc.label} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                        ) : (
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
                             <Upload className="w-6 h-6 mb-2 opacity-50" />
                             <span className="text-[10px] uppercase tracking-wider font-bold">Pending</span>
                          </div>
                        )}
                        <div className="absolute bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-sm p-1.5 text-center border-t border-slate-700">
                           <span className="text-[10px] text-white font-semibold">{doc.label}</span>
                        </div>
                      </div>
                   ))}
                </div>
             </div>
           </div>
        )}
      </div>
     )}

     {/* Earnings Tab */}
     {activeTab === 'earnings' && (
       <div className="absolute inset-0 z-20 bg-[#0a192f] p-5 pt-10 overflow-y-auto pointer-events-auto flex flex-col pb-24">
         <h2 className="text-2xl font-black text-white uppercase tracking-widest mb-8 text-center mt-6">My Earnings</h2>
         <div className="bg-slate-900 border-2 border-slate-700 rounded-3xl p-8 flex flex-col items-center justify-center mb-6">
            <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mb-4">
              <CircleDollarSign className="w-10 h-10 text-[#4ade80]" />
            </div>
            <p className="text-slate-300 text-sm font-bold uppercase tracking-widest mb-3">Today Earnings</p>
            <h1 className="text-7xl font-black text-[#4ade80] leading-none">₹{rideStats.todayEarnings}</h1>
         </div>
         <div className="flex flex-col gap-4">
           <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
             <p className="text-sm text-slate-300 font-bold uppercase tracking-widest mb-2 mt-1">Yesterday Earnings</p>
             <p className="text-[40px] leading-tight font-black text-white">₹{rideStats.yesterdayEarnings}</p>
           </div>
           <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
             <p className="text-sm text-slate-300 font-bold uppercase tracking-widest mb-2 mt-1">Last 7 Days Earnings</p>
             <p className="text-[40px] leading-tight font-black text-white">₹{rideStats.last7DaysEarnings}</p>
           </div>
           <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
             <p className="text-sm text-slate-300 font-bold uppercase tracking-widest mb-2 mt-1">This Month Earnings</p>
             <p className="text-[40px] leading-tight font-black text-white">₹{rideStats.thisMonthEarnings}</p>
           </div>
         </div>
         {rideStats.lifetimeEarnings === 0 && (
           <p className="text-slate-300 text-lg text-center font-bold mt-10">No earnings yet</p>
         )}
       </div>
     )}

     {/* History Tab */}
     {activeTab === 'history' && (
       <div className="absolute inset-0 z-20 bg-[#0a192f] p-5 pt-10 overflow-y-auto pointer-events-auto pb-24">
         <h2 className="text-2xl font-black text-white uppercase tracking-widest mb-6 text-center mt-6">Ride History</h2>
         <div className="flex flex-col gap-4 mb-8">
           <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-6 text-center shadow-lg">
             <p className="text-sm text-slate-300 font-bold uppercase tracking-widest mb-2 mt-1">Lifetime Earnings</p>
             <p className="text-5xl font-black text-[#4ade80]">₹{rideStats.lifetimeEarnings}</p>
           </div>
           <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl p-6 text-center shadow-lg">
             <p className="text-sm text-slate-300 font-bold uppercase tracking-widest mb-2 mt-1">Total Trips</p>
             <p className="text-5xl font-black text-white">{rideStats.totalTrips}</p>
           </div>
         </div>
         <div className="flex flex-col gap-4">
           {rideHistory.length === 0 ? (
             <div className="flex flex-col items-center justify-center py-10 opacity-50">
               <History className="w-12 h-12 text-slate-500 mb-4" />
               <p className="text-slate-400 text-lg font-medium">No rides yet</p>
             </div>
           ) : (
             rideHistory.map((ride) => (
               <div key={ride.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
                 <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
                   <span className={`text-[10px] uppercase font-bold tracking-widest px-2 py-1 rounded-md ${
                     ride.status === 'COMPLETED' ? 'bg-green-500/10 text-green-400' :
                     ride.status === 'CANCELLED' ? 'bg-red-500/10 text-red-400' :
                     'bg-yellow-400/10 text-yellow-500'
                   }`}>
                     {ride.status}
                   </span>
                   <span className="text-lg font-black text-white">₹{ride.fare || 0}</span>
                 </div>
                 <div className="flex flex-col gap-3">
                   <div className="flex items-start gap-4">
                     <div className="w-2.5 h-2.5 rounded-full bg-white mt-1.5 shadow-[0_0_8px_rgba(255,255,255,0.4)] shrink-0" />
                     <div className="flex-1 min-w-0">
                       <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">Pickup</p>
                       <p className="text-sm text-slate-300 font-medium truncate">{ride.pickup}</p>
                     </div>
                   </div>
                   <div className="flex items-start gap-4">
                     <div className="w-2.5 h-2.5 bg-yellow-400 mt-1.5 shadow-[0_0_8px_rgba(234,179,8,0.4)] shrink-0" />
                     <div className="flex-1 min-w-0">
                       <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">Dropoff</p>
                       <p className="text-sm text-slate-300 font-medium truncate">{ride.dropoff}</p>
                     </div>
                   </div>
                 </div>
               </div>
             ))
           )}
         </div>
       </div>
     )}

    </div>

    {/* Bottom Nav */}
    <div className="bg-slate-900 border-t border-slate-800 p-2 pb-safe flex justify-around shadow-[0_-10px_30px_rgba(0,0,0,0.5)] z-[100] relative pointer-events-auto">
       <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 p-2 flex-1 rounded-xl transition-colors ${activeTab === 'home' ? 'text-yellow-400' : 'text-slate-500 hover:text-slate-300'}`}>
         <Home className="w-6 h-6" />
         <span className="text-[10px] uppercase tracking-widest font-bold">Home</span>
       </button>
       <button onClick={() => setActiveTab('earnings')} className={`flex flex-col items-center gap-1 p-2 flex-1 rounded-xl transition-colors ${activeTab === 'earnings' ? 'text-yellow-400' : 'text-slate-500 hover:text-slate-300'}`}>
         <CircleDollarSign className="w-6 h-6" />
         <span className="text-[10px] uppercase tracking-widest font-bold">Earnings</span>
       </button>
       <button onClick={() => setActiveTab('history')} className={`flex flex-col items-center gap-1 p-2 flex-1 rounded-xl transition-colors ${activeTab === 'history' ? 'text-yellow-400' : 'text-slate-500 hover:text-slate-300'}`}>
         <History className="w-6 h-6" />
         <span className="text-[10px] uppercase tracking-widest font-bold">History</span>
       </button>
       <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 p-2 flex-1 rounded-xl transition-colors ${activeTab === 'profile' ? 'text-yellow-400' : 'text-slate-500 hover:text-slate-300'}`}>
         <UserIcon className="w-6 h-6" />
         <span className="text-[10px] uppercase tracking-widest font-bold">Profile</span>
       </button>
    </div>

    {/* Global Modals overlaying both map and tabs */}
    {cameraState && (
      <CameraCaptureModal
        facingMode={cameraState.facingMode}
        captureType={cameraState.fieldId === 'vehiclePhoto' ? 'vehicle' : cameraState.fieldId === 'profilePhoto' ? 'selfie' : 'document'}
        onCapture={(file) => {
          setCameraState(null);
          handleFileUpload(cameraState.fieldId, file);
        }}
        onFallback={() => {
          const docId = cameraState.fieldId;
          setCameraState(null);
          setTimeout(() => document.getElementById(`file-input-${docId}`)?.click(), 300);
        }}
        onClose={() => setCameraState(null)}
      />
    )}

    <UploadOptionsModal
      isOpen={!!uploadOptionsState}
      onClose={() => setUploadOptionsState(null)}
      onSelectOption={(option) => {
         if (!uploadOptionsState) return;
         const docId = uploadOptionsState.fieldId;
         setUploadOptionsState(null);
         if (option === 'camera') {
           setTimeout(() => {
             if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                setCameraState({ isOpen: true, fieldId: docId, facingMode: 'environment' });
             } else {
                document.getElementById(`file-input-${docId}`)?.click();
             }
           }, 300);
         } else {
           setTimeout(() => document.getElementById(`file-input-${docId}`)?.click(), 300);
         }
      }}
    />

    <ImageViewerModal
      isOpen={!!viewerState}
      imageUrl={viewerState?.imageUrl || null}
      title={viewerState?.label || ''}
      onClose={() => setViewerState(null)}
      onReplaceCamera={() => {
        if (!viewerState) return;
        const config = { ...viewerState };
        setViewerState(null);
        setTimeout(() => triggerUploadFlow(config.fieldId, config.capturePref, config.allowOptions), 300);
      }}
      onReplaceGallery={() => {
        if (!viewerState) return;
        const docId = viewerState.fieldId;
        setViewerState(null);
        setTimeout(() => document.getElementById(`file-input-${docId}`)?.click(), 300);
      }}
      onDelete={() => {
        if (!viewerState) return;
        const docId = viewerState.fieldId;
        setFormData(prev => ({ ...prev, [docId]: '' }));
        setViewerState(null);
      }}
    />

  </div>
  );
}

