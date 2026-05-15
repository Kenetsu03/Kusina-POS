import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { cn } from '../lib/utils';

interface CardDesignProps {
  name: string;
  qrId: string;
  orientation: 'portrait' | 'landscape';
  design: 'classic' | 'modern' | 'minimal';
  validSince?: string;
}

export const designStyles = {
  classic: {
    bg: '#0f172a',
    accentBg: '#ea580c',
    textColor: '#ffffff',
    accentText: '#f97316',
    subText: '#94a3b8',
    qrBg: '#ffffff',
    border: 'none',
    shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
  },
  modern: {
    bg: '#ffffff',
    accentBg: '#0f172a',
    textColor: '#0f172a',
    accentText: '#ea580c',
    subText: '#64748b',
    qrBg: '#f8fafc',
    border: '1px solid #e2e8f0',
    shadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
  },
  minimal: {
    bg: '#ea580c',
    accentBg: '#ffffff',
    textColor: '#ffffff',
    accentText: '#ffffff',
    subText: '#fed7aa',
    qrBg: '#ffffff',
    border: 'none',
    shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
  }
};

export const CardDesign = React.forwardRef<HTMLDivElement, CardDesignProps>(({ 
  name, 
  qrId, 
  orientation = 'landscape', 
  design,
  validSince = new Date().toLocaleDateString()
}, ref) => {
  const isLandscape = orientation === 'landscape';
  const styles = designStyles[design];

  return (
    <div 
      ref={ref}
      className="w-full rounded-[24px] md:rounded-[32px] p-5 md:p-8 relative overflow-hidden h-full shadow-lg"
      style={{ 
        aspectRatio: '1.5857',
        backgroundColor: styles.bg,
        color: styles.textColor,
        border: styles.border,
        boxSizing: 'border-box',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
    >
      {/* Design Elements */}
      <div 
        className="absolute -top-10 -right-10 w-24 md:w-32 h-24 md:h-32 rounded-full opacity-20 blur-[30px] md:blur-[40px]"
        style={{ backgroundColor: styles.accentBg }}
      />
      <div 
        className="absolute -bottom-10 -left-10 w-24 md:w-32 h-24 md:h-32 rounded-full opacity-20 blur-[30px] md:blur-[40px]"
        style={{ backgroundColor: styles.accentBg }}
      />

      <div 
        className="relative z-10 h-full flex justify-between flex-row items-center gap-4 md:gap-8"
      >
        <div 
          className="flex flex-col min-w-0 flex-1 gap-4 md:gap-6"
        >
          <div className="flex items-center gap-2 md:gap-3">
            <div 
              className="w-8 h-8 md:w-10 md:h-10 rounded-[10px] md:rounded-[12px] flex items-center justify-center shadow-lg shrink-0"
              style={{ 
                backgroundColor: styles.accentBg,
              }}
            >
              <span className="font-black text-base md:text-xl" style={{ color: design === 'modern' ? '#ffffff' : styles.textColor }}>K</span>
            </div>
            <div className="min-w-0">
              <h4 className="font-black text-[10px] md:text-sm uppercase tracking-tight leading-none m-0 truncate" style={{ color: styles.textColor }}>Kusina Club</h4>
              <p className="text-[7px] md:text-[8px] font-bold uppercase tracking-widest mt-0.5 m-0" style={{ color: styles.subText }}>Official Loyalty Card</p>
            </div>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <p className="text-[8px] md:text-[10px] font-bold uppercase tracking-widest leading-none m-0" style={{ color: styles.subText }}>Member Name</p>
            <h2 
              className="font-black tracking-tight uppercase [overflow-wrap:anywhere] break-all leading-[1.1] m-0 text-xl md:text-3xl"
              style={{ color: styles.textColor }}
            >
              {name || 'Juan Dela Cruz'}
            </h2>
          </div>

          <div 
            className="flex justify-between items-end gap-4 mt-0"
          >
            <div className="min-w-0">
              <p className="text-[8px] md:text-[10px] font-bold uppercase tracking-widest leading-none m-0" style={{ color: styles.subText }}>Card ID</p>
              <p className="font-mono font-bold m-0 text-sm md:text-base truncate" style={{ color: styles.accentText }}>{qrId || 'CUST-XXXXXX'}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[7px] md:text-[8px] font-bold uppercase tracking-widest leading-none m-0" style={{ color: styles.subText }}>Valid Since</p>
              <p className="text-[8px] md:text-[10px] font-bold m-0" style={{ color: styles.textColor }}>{validSince}</p>
            </div>
          </div>
        </div>

        <div 
          className="p-4 md:p-6 rounded-[24px] md:rounded-[32px] flex items-center justify-center shrink-0 shadow-lg"
          style={{ 
            backgroundColor: styles.qrBg,
          }}
        >
          <QRCodeSVG value={qrId || 'PREVIEW'} size={140} level="H" includeMargin={false} className="max-w-full h-auto w-[120px] md:w-[150px]" />
        </div>
      </div>
    </div>
  );
});

