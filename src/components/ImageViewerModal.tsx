import React from 'react';
import { X, Camera, Upload, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ImageViewerModalProps {
  isOpen: boolean;
  imageUrl: string | null;
  title: string;
  onClose: () => void;
  onReplaceCamera?: () => void;
  onReplaceGallery?: () => void;
  onDelete?: () => void;
}

export default function ImageViewerModal({ isOpen, imageUrl, title, onClose, onReplaceCamera, onReplaceGallery, onDelete }: ImageViewerModalProps) {
  if (!isOpen || !imageUrl) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        exit={{ opacity: 0 }} 
        className="fixed inset-0 z-[110] bg-black/95 backdrop-blur-md flex flex-col"
      >
        <div className="flex items-center justify-between p-4 shrink-0 bg-gradient-to-b from-black/80 to-transparent">
          <h3 className="text-white font-bold tracking-wide">{title}</h3>
          <button onClick={onClose} className="p-2 bg-slate-800/80 rounded-full text-white hover:bg-slate-700 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex-1 min-h-0 flex items-center justify-center p-4">
          <motion.img 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            src={imageUrl} 
            alt={title} 
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" 
          />
        </div>

        <div className="p-6 shrink-0 bg-gradient-to-t from-black to-black/0 pb-safe">
          <div className="flex flex-col gap-3 max-w-sm mx-auto w-full">
            <button 
              onClick={onReplaceCamera}
              className="w-full py-3.5 bg-yellow-400 text-black font-bold uppercase tracking-wider rounded-xl hover:bg-yellow-500 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              <Camera className="w-5 h-5" />
              Retake Photo
            </button>
            <button 
              onClick={onReplaceGallery}
              className="w-full py-3.5 bg-slate-800 text-white font-bold uppercase tracking-wider rounded-xl hover:bg-slate-700 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg border border-slate-700"
            >
              <Upload className="w-5 h-5" />
              Upload from Gallery
            </button>
            {onDelete && (
              <button 
                onClick={onDelete}
                className="w-full py-3.5 bg-red-500/10 text-red-500 font-bold uppercase tracking-wider rounded-xl hover:bg-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg border border-red-500/20"
              >
                <Trash2 className="w-5 h-5" />
                Delete Photo
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
