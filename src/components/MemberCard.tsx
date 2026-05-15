import React, { useRef } from 'react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { Download, Printer, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Customer } from '../types';
import { cn } from '../lib/utils';
import Swal from 'sweetalert2';
import { CardDesign, designStyles } from './CardDesign';

interface MemberCardProps {
  customer: Customer;
  onClose: () => void;
}

export default function MemberCard({ customer, onClose }: MemberCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);
  
  const orientation = customer.cardOrientation || 'landscape';
  const design = customer.cardDesign || 'classic';
  const isLandscape = orientation === 'landscape';
  
  const styles = designStyles[design];

  const handleDownloadPDF = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 4,
        useCORS: true,
        backgroundColor: styles.bg,
        logging: false,
        onclone: (clonedDoc) => {
          const styleElements = clonedDoc.getElementsByTagName('style');
          for (let i = 0; i < styleElements.length; i++) {
            const style = styleElements[i];
            if (style.innerHTML.includes('oklch')) {
              style.innerHTML = style.innerHTML.replace(/oklch\([^)]+\)/g, '#000000');
            }
          }
          const elements = clonedDoc.getElementsByTagName('*');
          for (let i = 0; i < elements.length; i++) {
            const el = elements[i] as HTMLElement;
            if (el.style) {
              el.style.transition = 'none';
              el.style.animation = 'none';
            }
          }
        }
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [120, 85]
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Kusina-Member-${customer.name.replace(/\s+/g, '-')}.pdf`);
      
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'PDF Saved to Desktop',
        showConfirmButton: false,
        timer: 3000
      });
    } catch (err) {
      console.error('PDF Generation Error:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 4,
        useCORS: true,
        backgroundColor: styles.bg,
        logging: false,
        onclone: (clonedDoc) => {
          const styleElements = clonedDoc.getElementsByTagName('style');
          for (let i = 0; i < styleElements.length; i++) {
            const style = styleElements[i];
            if (style.innerHTML.includes('oklch')) {
              style.innerHTML = style.innerHTML.replace(/oklch\([^)]+\)/g, '#000000');
            }
          }
          const elements = clonedDoc.getElementsByTagName('*');
          for (let i = 0; i < elements.length; i++) {
            const el = elements[i] as HTMLElement;
            if (el.style) {
              el.style.transition = 'none';
              el.style.animation = 'none';
            }
          }
        }
      });
      
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Kusina-Member-${customer.name.replace(/\s+/g, '-')}.png`;
      link.href = dataUrl;
      link.click();

      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Image Saved to Device',
        showConfirmButton: false,
        timer: 3000
      });
    } catch (err) {
      console.error('Image Generation Error:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: styles.bg,
        logging: false,
        onclone: (clonedDoc) => {
          const styleElements = clonedDoc.getElementsByTagName('style');
          for (let i = 0; i < styleElements.length; i++) {
            const style = styleElements[i];
            if (style.innerHTML.includes('oklch')) {
              style.innerHTML = style.innerHTML.replace(/oklch\([^)]+\)/g, '#000000');
            }
          }
          const elements = clonedDoc.getElementsByTagName('*');
          for (let i = 0; i < elements.length; i++) {
            const el = elements[i] as HTMLElement;
            if (el.style) {
              el.style.transition = 'none';
              el.style.animation = 'none';
            }
          }
        }
      });
      
      const dataUrl = canvas.toDataURL('image/png');
      const printWindow = window.open('', '', 'width=900,height=900');
      
      if (!printWindow) {
        Swal.fire({
          title: 'Pop-up Blocked',
          text: 'Please allow pop-ups to print the card.',
          icon: 'warning',
          confirmButtonColor: '#ea580c'
        });
        return;
      }

      const windowContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Print Member Card - ${customer.name}</title>
            <style>
              @page { size: auto; margin: 0; }
              body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #ffffff; font-family: system-ui; }
              .container { text-align: center; width: 100%; max-width: ${isLandscape ? '100mm' : '85mm'}; padding: 20px; }
              img { width: 100%; border-radius: 15px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); border: 1px solid #eee; }
              .no-print { margin-top: 20px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <img src="${dataUrl}" />
              <div class="no-print text-sm font-bold uppercase tracking-widest">Kusina Club Member Card</div>
            </div>
            <script>
              window.onload = () => {
                setTimeout(() => {
                  window.print();
                  window.close();
                }, 300);
              };
            </script>
          </body>
        </html>
      `;
      
      printWindow.document.open();
      printWindow.document.write(windowContent);
      printWindow.document.close();
    } catch (err) {
      console.error('Print Error:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className={cn(
        "bg-white rounded-[32px] md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col relative animate-in fade-in zoom-in duration-300",
        isLandscape ? "max-w-xl w-full" : "max-w-sm w-full"
      )}>
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 md:top-6 md:right-6 p-2 bg-stone-100 rounded-full text-stone-400 hover:text-orange-600 transition-colors z-10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 md:p-8 pb-2 md:pb-4">
          <h3 className="text-lg md:text-xl font-black text-slate-800 uppercase tracking-tighter">Member Card Generated</h3>
          <p className="text-stone-400 font-bold text-[9px] md:text-[10px] uppercase tracking-widest mt-1">Design: {design}</p>
        </div>

        <div className="p-4 md:p-8">
          <CardDesign 
            ref={cardRef}
            name={customer.name}
            qrId={customer.qrId}
            orientation={orientation}
            design={design}
          />
        </div>

        <div className="p-6 md:p-8 pt-0 flex flex-col gap-3 md:gap-4">
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <button 
              onClick={handleDownloadPDF}
              disabled={isGenerating}
              className="bg-orange-600 text-white py-3 md:py-4 rounded-2xl font-black text-[9px] md:text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-orange-100 hover:translate-y-[-2px] disabled:opacity-50 disabled:translate-y-0 transition-all font-mono"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Save PDF
            </button>
            <button 
              onClick={handleDownloadImage}
              disabled={isGenerating}
              className="bg-white border-2 border-stone-100 text-slate-800 py-3 md:py-4 rounded-2xl font-black text-[9px] md:text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-stone-50 disabled:opacity-50 transition-all font-mono"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />} Save Image
            </button>
          </div>
          <button 
            onClick={handlePrint}
            disabled={isGenerating}
            className="bg-stone-800 text-white py-3 md:py-4 rounded-[20px] md:rounded-3xl font-black text-[9px] md:text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-900 shadow-xl shadow-stone-200 disabled:opacity-50 transition-all font-mono"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />} Print Member Card
          </button>
        </div>
      </div>
    </div>

  );
}
