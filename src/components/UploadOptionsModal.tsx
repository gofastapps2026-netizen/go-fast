import React from 'react';
import { Camera, Upload, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UploadOptionsModalProps {
  onSelectOption: (option: 'camera' | 'gallery') => void;
  onClose: () => void;
  isOpen: boolean;
}

export default function UploadOptionsModal({ onSelectOption, onClose, isOpen }: UploadOptionsModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <React.Fragment>
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            className="fixed inset-0 z-[90] bg-[#050b18]/80 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div 
            initial={{ opacity: 0, y: '100%' }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-[100] bg-slate-900 border-t border-slate-700 shadow-2xl rounded-t-3xl max-w-md mx-auto w-full pb-safe"
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold tracking-tight text-white">Upload Document</h3>
                <button onClick={onClose} className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-white transition-colors">
                   <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => onSelectOption('camera')}
                  className="flex items-center gap-4 p-4 bg-slate-800 hover:bg-slate-700 rounded-xl active:scale-95 transition-all text-white font-medium"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center">
                    <Camera className="w-6 h-6 text-yellow-400" />
                  </div>
                  <div className="flex flex-col items-start leading-tight">
                    <span className="text-base font-bold">Use Camera</span>
                    <span className="text-xs text-slate-400">Take a photo now</span>
                  </div>
                </button>

                <button 
                  onClick={() => onSelectOption('gallery')}
                  className="flex items-center gap-4 p-4 bg-slate-800 hover:bg-slate-700 rounded-xl active:scale-95 transition-all text-white font-medium"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-700 flex items-center justify-center">
                    <Upload className="w-6 h-6 text-yellow-400" />
                  </div>
                  <div className="flex flex-col items-start leading-tight">
                    <span className="text-base font-bold">Upload from Files</span>
                    <span className="text-xs text-slate-400">Choose from gallery</span>
                  </div>
                </button>
              </div>
            </div>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  );
}
