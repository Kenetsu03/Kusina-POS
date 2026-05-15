import { useState, useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ScannerProps {
  onScan: (qrId: string) => void;
  onClose: () => void;
}

export default function QRScanner({ onScan, onClose }: ScannerProps) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      /* verbose= */ false
    );

    const onScanSuccess = (decodedText: string) => {
      scanner.clear().then(() => {
        onScan(decodedText);
      }).catch(err => {
        console.error("Failed to clear scanner", err);
        onScan(decodedText);
      });
    };

    const onScanFailure = (error: any) => {
      // ignore
    };

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scanner.clear().catch(error => console.error("Scanner cleanup error", error));
    };
  }, [onScan]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 border-bottom flex justify-between items-center bg-gray-50">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-800">Scan Customer QR</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-200 rounded-full transition-colors"
          >
            <X className="w-6 h-6 text-gray-500" />
          </button>
        </div>
        
        <div id="qr-reader" className="w-full"></div>
        
        <div className="p-6 text-center text-sm text-gray-500">
          Position the customer's QR code within the frame to automatically scan.
        </div>
      </div>
    </motion.div>
  );
}
