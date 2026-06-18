import React, { useRef, useState, useEffect } from 'react';
import { Camera, X, Upload } from 'lucide-react';

interface CameraCaptureModalProps {
  onCapture: (file: File) => void;
  onFallback: () => void;
  onClose: () => void;
  facingMode?: 'user' | 'environment';
  captureType?: 'selfie' | 'vehicle' | 'document';
}

export default function CameraCaptureModal({ onCapture, onFallback, onClose, facingMode = 'user', captureType = 'selfie' }: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activeStream: MediaStream | null = null;
    async function startCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode }
        });
        activeStream = mediaStream;
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Camera error:", err);
        setError('Camera access denied or not available.');
      }
    }
    
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      startCamera();
    } else {
      setError('Camera API is not supported in this browser.');
    }

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [facingMode]);

  const capturePhoto = () => {
    if (!videoRef.current || !stream) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
      }
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black bg-opacity-95 flex flex-col items-center justify-center">
      <button onClick={onClose} className="absolute top-6 right-6 p-3 bg-slate-800 rounded-full text-white shadow-lg hover:bg-slate-700 active:scale-95 transition-all z-10">
        <X className="w-6 h-6" />
      </button>
      {error ? (
         <div className="text-white p-6 text-center max-w-sm bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl relative z-20 mx-4">
           <p className="mb-6 text-slate-300">{error}</p>
           <button onClick={onFallback} className="w-full flex items-center justify-center gap-2 py-4 bg-yellow-400 text-black font-bold uppercase tracking-wide rounded-xl mb-3 shadow-lg active:scale-95 transition-all">
             <Upload className="w-5 h-5" />
             Upload from Gallery/Files
           </button>
           <button onClick={onClose} className="w-full py-4 text-slate-400 font-bold uppercase tracking-wide rounded-xl hover:bg-slate-800 active:scale-95 transition-all">Cancel</button>
         </div>
      ) : (
         <div className="flex flex-col items-center justify-center w-full h-full pb-8 pt-12 gap-6">
           {captureType === 'vehicle' && (
             <p className="text-center px-8 text-sm text-yellow-400 font-medium drop-shadow-md">
               Stand beside your vehicle and ensure the vehicle number plate is clearly visible.
             </p>
           )}
           <div className="w-[85%] max-w-[400px] h-[320px] relative rounded-[2rem] overflow-hidden bg-slate-900 border-[4px] border-slate-800 flex items-center justify-center shadow-2xl filter drop-shadow-xl shrink-0 transition-all duration-300">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="absolute min-w-[100%] min-h-[100%] object-cover" 
                style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }} 
              />
              {/* Optional verification frame guide overlay */}
              <div className="absolute inset-0 pointer-events-none border-[2px] border-yellow-400/20 rounded-[1.6rem] m-2 shadow-[inset_0_0_15px_rgba(0,0,0,0.5)]" />
           </div>
           <div className="shrink-0 flex flex-col items-center gap-3 relative z-20">
              <button 
                type="button"
                onClick={capturePhoto} 
                className="w-[84px] h-[84px] bg-yellow-400 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(234,179,8,0.3)] border-[6px] border-yellow-200 hover:scale-105 active:scale-95 transition-all"
              >
                <Camera className="w-8 h-8 text-black" />
              </button>
              <span className="text-xs font-bold tracking-widest text-slate-400 uppercase drop-shadow-md">Capture</span>
           </div>
         </div>
      )}
    </div>
  );
}
