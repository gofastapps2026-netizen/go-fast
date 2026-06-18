import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, Navigation, Bike, CarFront, Car, Banknote, ShieldCheck, ChevronLeft, Search, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, doc, onSnapshot } from 'firebase/firestore';
import BackButton from '../components/BackButton';
import LogoutButton from '../components/LogoutButton';
import BlockedAccount from '../components/BlockedAccount';
import { useMapsLibrary } from '@vis.gl/react-google-maps';

const TotoIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 9h14v5H5z" />
    <path d="M6 9V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v4" />
    <circle cx="7" cy="18" r="2" />
    <circle cx="17" cy="18" r="2" />
    <path d="M3 15h18" />
    <path d="M12 9v6" />
    <path d="M10 4V2h4v2" />
  </svg>
);

const VEHICLES = [
  { id: 'bike', name: 'Bike', icon: Bike, rate: 10 },
  { id: 'toto', name: 'Toto', icon: TotoIcon, rate: 12 },
  { id: 'mini', name: 'Mini Car', icon: CarFront, rate: 15 },
  { id: 'sedan', name: 'Car AC', icon: Car, rate: 20 },
];

export default function UserDashboard() {
  const { setRole, user } = useAuth();
  const navigate = useNavigate();
  
  const [pickup, setPickup] = useState('Detecting location...');
  const [pickupCoords, setPickupCoords] = useState<[number, number] | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<[number, number] | null>(null);
  const [dropoff, setDropoff] = useState('');
  const [distance, setDistance] = useState<number>(0);
  
  const [selectedVehicle, setSelectedVehicle] = useState<string>('');
  const [bookingState, setBookingState] = useState<'IDLE' | 'SUMMARY' | 'SEARCHING' | 'CONFIRMED'>('IDLE');

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const routesLib = useMapsLibrary('routes');
  const geocodingLib = useMapsLibrary('geocoding');

  const fetchLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setPickup('Geolocation Not Supported');
      setPickupCoords(null);
      return;
    }
    
    setPickup('Detecting location...');
    
    let locationResolved = false;

    const requestLocation = (highAccuracy: boolean) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          locationResolved = true;
          const { latitude, longitude } = position.coords;
          setPickupCoords([latitude, longitude]);
          setPickup('Locating...');
          
          fetch(`/api/geocode?latlng=${latitude},${longitude}`)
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
                   setPickup(formatted);
                } else {
                   setPickup('Current Location');
                }
             }).catch(() => {
                setPickup('Current Location');
             });
        },
        (error) => {
          if (highAccuracy) {
            // Fallback to low accuracy
            requestLocation(false);
          } else {
            locationResolved = true;
            // Use fallback coordinates for AI Studio Preview
            const lat = 28.6139;
            const lon = 77.2090;
            setPickupCoords([lat, lon]);
            setPickup(`Fallback: New Delhi (Error: ${error.message})`);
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
        setPickupCoords([lat, lon]);
        setPickup('Fallback: New Delhi (GPS Timeout)');
      }
    }, 12000);
  }, []);

  useEffect(() => {
    fetchLocation();
  }, [fetchLocation]);

  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchTimeout, setSearchTimeout] = useState<any>(null);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    
    if (searchTimeout) clearTimeout(searchTimeout);
    
    if (query.length > 2) {
      setSearchTimeout(setTimeout(() => {
        fetch(`/api/geocode?address=${encodeURIComponent(query)}`)
          .then(res => res.json())
          .then((response) => {
             if (response.results) {
                setSearchResults(response.results.map((r: any) => ({
                   description: r.formatted_address,
                   location: r.geometry.location
                })));
             } else {
                setSearchResults([]);
             }
          }).catch(console.error);
      }, 800));
    } else {
      setSearchResults([]);
    }
  };

  const handleSelectDestination = (prediction: any) => {
     setDropoff(prediction.description);
     setShowSearch(false);
     
     if (prediction.location) {
        const dLat = prediction.location.lat;
        const dLon = prediction.location.lng;
        setDropoffCoords([dLat, dLon]);
        
        if (pickupCoords) {
             fetch('/api/routes', {
               method: 'POST',
               headers: {'Content-Type': 'application/json'},
               body: JSON.stringify({
                 origin: {lat: pickupCoords[0], lng: pickupCoords[1]},
                 destination: {lat: dLat, lng: dLon}
               })
             }).then(res => res.json())
             .then((result) => {
               const route = result.routes && result.routes[0];
               if (route && route.distanceMeters) {
                  setDistance(+(route.distanceMeters / 1000).toFixed(1));
               } else {
                  setDistance(5.0); // fallback
               }
            }).catch(() => setDistance(5.0)); // fallback
        }
     }
  };

  const handleConfirmBooking = () => {
    if (!pickup || !dropoff || !selectedVehicle) return;
    setBookingState('SUMMARY');
  };

  const [bookingDocId, setBookingDocId] = useState<string | null>(null);
  const [driverDetails, setDriverDetails] = useState<any>(null);

  useEffect(() => {
    if (!bookingDocId || bookingState !== 'SEARCHING') return;
    
    const unsubscribe = onSnapshot(doc(db, 'rides', bookingDocId), (docSnap) => {
       if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.status === 'ACCEPTED') {
             setDriverDetails({
                name: data.driverName,
                vehicle: data.driverVehicle,
                lat: data.driverLat,
                lng: data.driverLng
             });
             setBookingState('CONFIRMED');
          }
       }
    });

    return () => unsubscribe();
  }, [bookingDocId, bookingState]);

  const handleBookRide = async () => {
    setBookingState('SEARCHING');
    
    // Create actual booking record in background if db available
    if (db && user) {
      try {
        const vehicleInfo = VEHICLES.find(v => v.id === selectedVehicle);
        const docRef = await addDoc(collection(db, 'rides'), {
          userId: user.uid,
          pickup,
          dropoff,
          pickupCoords,
          dropoffCoords,
          vehicle: vehicleInfo?.name,
          fare: distance > 0 && vehicleInfo ? Math.ceil(distance * vehicleInfo.rate) : 0,
          distance,
          status: 'searching_driver',
          createdAt: serverTimestamp()
        });
        setBookingDocId(docRef.id);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const selectedVehicleData = VEHICLES.find(v => v.id === selectedVehicle);
  const estimatedFare = selectedVehicleData && distance > 0 ? Math.ceil(distance * selectedVehicleData.rate) : 0;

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

  return (
    <div className="flex flex-col h-full bg-[#0a192f] text-white overflow-y-auto w-full">
      <div className="w-full max-w-lg mx-auto flex flex-col p-4 sm:pt-6 pb-24 min-h-screen relative">

        {/* Header Block: Back Button, Logo, and Logout Button inline */}
        <div className="flex items-center justify-center mb-8 shrink-0">
          <div className="flex items-center gap-4 bg-slate-900/60 backdrop-blur-md p-2 pl-2 pr-2.5 rounded-full border border-slate-700/50 shadow-lg pointer-events-auto">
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

        {/* IDLE State */}
        {bookingState === 'IDLE' && (
           <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="flex flex-col">
              <h2 className="text-2xl font-bold text-white mb-6 tracking-tight">Where to?</h2>
              
              {/* Search Inputs */}
              <div className="relative flex flex-col gap-3 mb-6">
                <div className="absolute left-[26px] top-[40px] bottom-[40px] w-[2px] bg-slate-800 border-l-2 border-dashed border-slate-700 z-0" />
                
                {/* Current Location */}
                <div className="relative z-10 flex items-center bg-[#0d213f] border border-slate-700/50 rounded-xl p-3 shadow-sm">
                  <div className="relative flex shrink-0">
                    <MapPin className="w-5 h-5 text-yellow-400 mr-3 shrink-0" />
                  </div>
                  <input 
                    type="text" 
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    className="bg-transparent border-none w-full text-slate-200 focus:outline-none placeholder:text-slate-400/70 font-medium text-base truncate"
                  />
                  {pickup === 'Detecting location...' ? (
                    <div className="w-4 h-4 mr-1 shrink-0 animate-spin border-2 border-slate-400 border-t-yellow-400 rounded-full" />
                  ) : (
                    <button 
                      onClick={fetchLocation} 
                      title="Auto-updating"
                      className="p-1.5 -m-1.5 mr-0 shrink-0 text-slate-400 hover:text-yellow-400 transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                  {pickup !== 'Detecting location...' && pickup !== 'Location Access Denied' && pickup !== 'Geolocation Not Supported' && (
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)] animate-pulse shrink-0 ml-3" />
                  )}
                </div>
                
                {/* Destination Dropoff */}
                <div 
                  onClick={() => setShowSearch(true)}
                  className="relative z-10 cursor-pointer flex items-center bg-[#0d213f] border border-slate-700/50 rounded-xl p-3 shadow-sm hover:bg-[#112a4d] transition-colors"
                >
                  <Navigation className="w-5 h-5 text-red-500 mr-3 shrink-0" />
                  <div className={`flex-1 font-medium text-base truncate ${dropoff ? 'text-white' : 'text-slate-400'}`}>
                    {dropoff || 'Search Destination'}
                  </div>
                </div>
              </div>

              {/* Ride Selection (2-Column Grid) */}
              <div className="grid grid-cols-2 gap-4 sm:gap-5 mb-6">
                {VEHICLES.map(v => {
                  const isSelected = selectedVehicle === v.id;
                  const Icon = v.icon;
                  return (
                    <button 
                      key={v.id}
                      onClick={() => setSelectedVehicle(v.id)}
                      disabled={!dropoff}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 ${!dropoff ? 'opacity-50 cursor-not-allowed' : ''} ${
                        isSelected 
                          ? 'bg-yellow-400 border-yellow-400 shadow-[0_8px_20px_rgba(234,179,8,0.4)] scale-105 z-10' 
                          : 'bg-[#0d213f] border-slate-700/50 hover:bg-[#112a4d] active:scale-[0.98]'
                      }`}
                    >
                      <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 transition-all ${
                        isSelected ? 'bg-transparent text-black' : 'bg-slate-800 text-white'
                      }`}>
                        <Icon className="w-8 h-8" />
                      </div>
                      <span className={`font-bold text-lg ${isSelected ? 'text-black' : 'text-white'}`}>
                        {v.name}
                      </span>
                      <span className={`font-extrabold mt-1 text-base ${isSelected ? 'text-black' : 'text-slate-300'}`}>
                         ₹{v.rate}/km
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Fare Summary */}
              {dropoff && selectedVehicleData && distance > 0 && (
                 <div className="bg-[#0d213f] rounded-xl border border-slate-700/50 p-4 mb-6 shadow-sm">
                    <div className="flex justify-between items-center mb-2">
                       <span className="text-slate-400 text-sm">Distance</span>
                       <span className="text-white font-medium">{distance} km</span>
                    </div>
                    <div className="flex justify-between items-center mb-3">
                       <span className="text-slate-400 text-sm">Rate</span>
                       <span className="text-white font-medium">₹{selectedVehicleData.rate}/km</span>
                    </div>
                    <div className="w-full h-px bg-slate-800/80 mb-3" />
                    <div className="flex justify-between items-center">
                       <span className="text-slate-300 font-medium text-base">Estimated Fare</span>
                       <span className="text-green-400 font-bold text-xl">₹{estimatedFare}</span>
                    </div>
                 </div>
              )}

              {/* Footer Payment & Action */}
              <div className="flex flex-col gap-3 pt-4 border-t border-slate-800/80">
                <button 
                  onClick={handleConfirmBooking}
                  disabled={!pickup || !dropoff || !selectedVehicle || pickup === 'Detecting location...'}
                  className="w-full bg-yellow-400 hover:bg-[#d9ba20] text-black disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none font-bold py-3.5 rounded-xl transition-all active:scale-[0.98] text-base"
                >
                  Confirm Booking
                </button>
              </div>
           </motion.div>
        )}

        {/* SUMMARY State */}
        {bookingState === 'SUMMARY' && (
           <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col h-full">
              <div className="flex items-center mb-6">
                <button onClick={() => setBookingState('IDLE')} className="mr-3 p-2 -ml-2 rounded-full hover:bg-slate-800 transition-colors">
                   <ChevronLeft className="w-6 h-6 text-white"/>
                </button>
                <h2 className="text-2xl font-bold text-white tracking-tight">Booking Summary</h2>
              </div>

              <div className="bg-[#0d213f] rounded-2xl border border-slate-700/50 p-5 shadow-lg mb-6 flex flex-col gap-4">
                 
                 <div className="flex items-start gap-4">
                    <div className="mt-1"><MapPin className="text-yellow-400 w-6 h-6" /></div>
                    <div className="flex-1">
                       <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-1">Pickup Location</p>
                       <p className="text-white font-semibold text-base leading-snug">{pickup}</p>
                    </div>
                 </div>

                 <div className="w-full h-px bg-slate-800/80" />

                 <div className="flex items-start gap-4">
                    <div className="mt-1"><Navigation className="text-red-500 w-6 h-6" /></div>
                    <div className="flex-1">
                       <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-1">Destination</p>
                       <p className="text-white font-semibold text-base leading-snug">{dropoff}</p>
                    </div>
                 </div>

              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                 <div className="bg-[#0d213f] rounded-2xl border border-slate-700/50 p-4 flex flex-col items-center justify-center">
                    <p className="text-sm text-slate-400 font-medium mb-1">Distance</p>
                    <p className="text-2xl font-bold text-white">{distance} km</p>
                 </div>
                 <div className="bg-[#0d213f] rounded-2xl border border-slate-700/50 p-4 flex flex-col items-center justify-center">
                    <p className="text-sm text-slate-400 font-medium mb-1">Vehicle</p>
                    <div className="flex items-center gap-2">
                       {selectedVehicleData?.icon && <selectedVehicleData.icon className="w-5 h-5 text-yellow-400" />}
                       <p className="text-lg font-bold text-white">{selectedVehicleData?.name}</p>
                    </div>
                 </div>
              </div>

              <div className="bg-[#0d213f] rounded-2xl border border-slate-700/50 p-5 mb-8">
                 <div className="flex items-center justify-between mb-4">
                    <p className="text-slate-300 font-medium">Estimated Fare</p>
                    <p className="text-2xl font-black text-green-400">₹{estimatedFare}</p>
                 </div>
                 <div className="w-full h-px bg-slate-800/80 mb-4" />
                 <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <Banknote className="w-5 h-5 text-slate-400" />
                          <span className="text-slate-300 font-medium text-sm">Payment Method</span>
                       </div>
                       <span className="text-white font-bold bg-slate-800 px-3 py-1 rounded-lg text-sm">Flexible (Cash / Online)</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1">
                      Payment will be decided between passenger and driver. Passenger can pay by cash or online (UPI/PhonePe/Google Pay) directly to the driver.
                    </p>
                 </div>
              </div>

              <div className="mt-auto pt-4">
                 <button 
                   onClick={handleBookRide}
                   className="w-full bg-yellow-400 hover:bg-[#d9ba20] text-black font-bold py-4 rounded-xl transition-all shadow-lg shadow-yellow-400/20 active:scale-[0.98] text-lg uppercase tracking-wide flex justify-center items-center gap-2"
                 >
                   Book Ride
                 </button>
              </div>
           </motion.div>
        )}

        {/* Searching state */}
        {bookingState === 'SEARCHING' && (
           <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center justify-center flex-1 min-h-[50vh]">
              <div className="relative mb-10 mt-12">
                <motion.div
                  animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute inset-0 bg-yellow-400 rounded-full"
                />
                <div className="relative z-10 w-28 h-28 bg-yellow-400 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(234,179,8,0.4)]">
                  <Navigation className="w-12 h-12 text-black" />
                </div>
              </div>
              <h2 className="text-3xl font-bold text-white mb-4 text-center tracking-tight">Finding Captains...</h2>
              <p className="text-slate-400 text-lg text-center max-w-[280px] leading-relaxed">Contacting nearby drivers for your {selectedVehicleData?.name || 'ride'}</p>
              <button 
                onClick={() => setBookingState('IDLE')} 
                className="mt-12 text-red-400 font-semibold text-lg border-b border-red-400/30 pb-0.5 active:opacity-75 transition-opacity"
              >
                Cancel Request
              </button>
           </motion.div>
        )}

        {/* Confirmed State */}
        {bookingState === 'CONFIRMED' && (
           <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col flex-1 py-4 sm:py-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 pb-8 border-b border-slate-800 gap-6 shrink-0">
                 <div className="flex items-center gap-5">
                   <div className="w-20 h-20 rounded-full bg-slate-800 overflow-hidden border-2 border-yellow-400 shadow-lg shrink-0">
                      <img src="https://i.pravatar.cc/150?img=11" alt="Driver" className="w-full h-full object-cover" />
                   </div>
                   <div>
                     <h3 className="font-bold text-2xl mb-1">{driverDetails?.name || 'Assigned Driver'}</h3>
                     <div className="flex items-center text-base text-yellow-400 font-bold bg-yellow-400/10 px-2 py-0.5 rounded-md inline-flex">
                       <span className="mr-1">★ 4.8</span>
                       <span className="text-slate-400 ml-2 font-medium">• {selectedVehicleData?.name || 'Vehicle'}</span>
                     </div>
                   </div>
                 </div>
                 <div className="text-left sm:text-right shrink-0">
                   <div className="inline-block bg-yellow-400 text-black font-black px-4 py-2 rounded-xl text-xl tracking-wider shadow-sm">
                     {driverDetails?.vehicle || 'ON THE WAY'}
                   </div>
                   <p className="text-sm text-slate-400 mt-2 font-medium">Verified Driver</p>
                 </div>
              </div>
              
              <div className="flex flex-row items-center justify-between mb-8 bg-[#0d213f] p-5 rounded-2xl border border-slate-700/50 shrink-0 shadow-sm">
                 <div className="text-center flex-1">
                   <p className="text-sm text-slate-400 font-medium uppercase tracking-wider mb-1">Status</p>
                   <p className="font-bold text-yellow-400 text-lg">Arriving</p>
                 </div>
                 <div className="w-px h-12 bg-slate-700/50" />
                 <div className="text-center flex-1">
                   <p className="text-sm text-slate-400 font-medium uppercase tracking-wider mb-1">Time</p>
                   <p className="font-bold text-white text-lg">4 min</p>
                 </div>
              </div>

              <div className="bg-[#0d213f] p-5 rounded-2xl border border-slate-700/50 shrink-0 shadow-sm mb-8 flex flex-col gap-4">
                 <div className="flex justify-between items-center">
                    <div>
                       <p className="text-sm text-slate-400 font-medium uppercase tracking-wider mb-1">Total Fare</p>
                       <p className="text-slate-200 text-sm">Flexible (Cash / Online)</p>
                    </div>
                    <div className="text-2xl font-black text-green-400">₹{estimatedFare}</div>
                 </div>
                 <div className="h-px w-full bg-slate-800/80" />
                 <p className="text-xs text-slate-400 leading-relaxed">
                    Payment will be decided between passenger and driver. Passenger can pay by cash or online (UPI/PhonePe/Google Pay) directly to the driver.
                 </p>
              </div>

              <div className="flex gap-4 mt-auto pt-4 shrink-0">
                <button onClick={() => setBookingState('IDLE')} className="flex-1 bg-[#0d213f] hover:bg-[#112a4d] text-white font-bold py-5 rounded-2xl border border-slate-700 transition-colors text-lg tracking-wide shadow-md active:scale-[0.98]">
                  Call Driver
                </button>
                <button className="w-20 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 flex items-center justify-center rounded-2xl transition-colors shadow-md active:scale-[0.98]">
                  <ShieldCheck className="w-8 h-8" />
                </button>
              </div>
           </motion.div>
        )}
      </div>

      {/* Full-Screen Search Modal */}
      <AnimatePresence>
         {showSearch && (
            <motion.div 
              initial={{ opacity: 0, y: 50 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 50 }} 
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#0a192f] z-[100] flex flex-col pt-4 sm:pt-10 px-4 pb-4"
            >
               <div className="flex items-center mb-6 max-w-lg mx-auto w-full">
                  <button onClick={() => setShowSearch(false)} className="mr-3 p-2 -ml-2 rounded-full border border-transparent hover:bg-slate-800 transition-colors active:scale-95">
                     <ChevronLeft className="w-8 h-8 text-white"/>
                  </button>
                  <div className="flex-1 relative">
                     <div className="absolute left-4 top-1/2 -translate-y-1/2">
                        <Search className="w-5 h-5 text-slate-400" />
                     </div>
                     <input 
                        autoFocus
                        type="text" 
                        className="w-full bg-[#112a4d] text-white rounded-[20px] py-4 pl-12 pr-4 outline-none border border-slate-700/80 focus:border-yellow-400/50 shadow-lg font-medium text-lg placeholder:text-slate-500 transition-colors" 
                        placeholder="Search destination..." 
                        value={searchQuery}
                        onChange={handleSearch}
                     />
                  </div>
               </div>
               
               <div className="flex flex-col gap-2 overflow-y-auto max-w-lg mx-auto w-full px-1">
                      {searchResults.length > 0 ? (
                     searchResults.map((res, i) => (
                        <div 
                           key={i} 
                           onClick={() => handleSelectDestination(res)} 
                           className="p-4 border-b border-slate-800 flex flex-col gap-1 active:bg-[#112a4d] rounded-xl cursor-pointer hover:bg-slate-800/50 transition-colors"
                        >
                           <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
                                <MapPin className="text-yellow-400 w-5 h-5"/>
                              </div>
                              <span className="text-white text-base font-medium leading-tight">{res.description}</span>
                           </div>
                        </div>
                     ))
                  ) : (
                     <div className="text-center text-slate-500 mt-10">
                        {searchQuery.length > 2 ? `No locations found for "${searchQuery}"` : "Type at least 3 characters to search"}
                     </div>
                  )}
               </div>
            </motion.div>
         )}
      </AnimatePresence>
    </div>
  );
}

