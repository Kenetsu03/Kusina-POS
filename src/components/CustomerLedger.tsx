import React, { useState } from 'react';
import { 
  X, 
  MapPin, 
  Phone, 
  Calendar, 
  ShoppingCart, 
  CreditCard, 
  CheckCircle2, 
  ChevronRight,
  TrendingUp,
  History as HistoryIcon,
  StickyNote,
  Save,
  Loader2,
  Printer
} from 'lucide-react';
import { Customer, Order, MenuItem } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { loyaltyService } from '../services/loyaltyService';
import Swal from 'sweetalert2';
import { printReceipt } from '../lib/receiptUtils';

interface CustomerLedgerProps {
  customer: Customer;
  orders: Order[];
  onClose: () => void;
}

export const CustomerLedger: React.FC<CustomerLedgerProps> = ({ customer, orders, onClose }) => {
  const [preferences, setPreferences] = useState(customer.preferences || '');
  const [isSavingPref, setIsSavingPref] = useState(false);
  const customerOrders = orders.filter(o => o.customerId === customer.id);
  const totalSpent = customerOrders.reduce((sum, o) => sum + o.total, 0);
  
  const handlePayment = async () => {
    if (customer.totalDebt <= 0) return;
    
    const { value: amount } = await Swal.fire({
      title: 'Settlement',
      text: `Settle debt for ${customer.name}`,
      input: 'number',
      inputLabel: `Current Debt: ${formatCurrency(customer.totalDebt)}`,
      inputValue: customer.totalDebt,
      showCancelButton: true,
      confirmButtonColor: '#ea580c',
      inputValidator: (value) => {
        if (!value || Number(value) <= 0) return 'Please enter a valid amount';
        if (Number(value) > customer.totalDebt) return 'Amount exceeds debt';
        return null;
      }
    });

    if (amount) {
      try {
        await loyaltyService.settleDebt(customer, Number(amount));
        Swal.fire('Success', 'Payment recorded', 'success');
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSavePreferences = async () => {
    setIsSavingPref(true);
    try {
      await loyaltyService.updatePreferences(customer.id, preferences);
      Swal.fire({
        title: 'Updated!',
        text: 'Customer preferences saved.',
        icon: 'success',
        timer: 1500,
        showConfirmButton: false
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingPref(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 md:p-6 bg-slate-900/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className="bg-[#FDFCFB] rounded-[32px] md:rounded-[48px] shadow-2xl w-full max-w-5xl h-full max-h-[95vh] md:max-h-[90vh] overflow-hidden border border-stone-200 flex flex-col lg:flex-row"
      >
        {/* Profile Sidebar */}
        <div className="lg:w-[320px] bg-white border-b lg:border-b-0 lg:border-r border-stone-100 p-6 md:p-8 flex flex-col shrink-0 overflow-y-auto no-scrollbar">
          <div className="flex justify-between items-start mb-6 md:mb-8">
            <div className="w-12 h-12 md:w-16 md:h-16 bg-orange-600 rounded-[24px] md:rounded-[28px] flex items-center justify-center text-white text-xl md:text-2xl font-black shadow-lg shadow-orange-100">
              {customer.name[0]}
            </div>
            <button onClick={onClose} className="p-2 text-stone-300 hover:text-orange-600 transition-colors lg:hidden">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-xl md:text-2xl font-black text-slate-900 tracking-tighter uppercase mb-1 break-all [overflow-wrap:anywhere] whitespace-normal leading-tight">{customer.name}</h3>
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-4 md:mb-8 truncate">{customer.qrId}</p>

            <div className="space-y-6">
              <div>
                <span className="text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest block mb-1">Financial State</span>
                <div className={cn(
                  "p-3 md:p-4 rounded-3xl border transition-all",
                  customer.totalDebt > 0 ? "bg-orange-50 border-orange-100" : "bg-green-50 border-green-100"
                )}>
                  <p className="text-[9px] md:text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">Balance Due</p>
                  <p className={cn("text-xl md:text-2xl font-mono font-black", customer.totalDebt > 0 ? "text-orange-600" : "text-green-600")}>
                    {formatCurrency(customer.totalDebt)}
                  </p>
                </div>
              </div>

               <div className="grid grid-cols-2 gap-2 md:gap-3 text-center">
                  <div className="bg-stone-50 p-2 md:p-3 rounded-2xl">
                    <p className="text-[9px] md:text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">Total Spent</p>
                    <p className="text-xs md:text-sm font-mono font-black text-slate-800">{formatCurrency(totalSpent)}</p>
                  </div>
                  <div className="bg-stone-50 p-2 md:p-3 rounded-2xl">
                    <p className="text-[9px] md:text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">Visits</p>
                    <p className="text-xs md:text-sm font-mono font-black text-slate-800">{customerOrders.length}</p>
                  </div>
              </div>

              {/* Preferences Section */}
              <div className="pt-4 border-t border-stone-100">
                <div className="flex items-center justify-between mb-3">
                   <span className="text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-widest flex items-center gap-1">
                     <StickyNote className="w-3 h-3" /> Special Notes
                   </span>
                   <button 
                    disabled={isSavingPref || preferences === customer.preferences}
                    onClick={handleSavePreferences}
                    className="text-[9px] font-black text-orange-600 uppercase tracking-widest disabled:opacity-30 flex items-center gap-1"
                   >
                     {isSavingPref ? <Loader2 className="w-3 h-3 animate-spin"/> : <Save className="w-3 h-3" />} Save
                   </button>
                </div>
                <textarea 
                  value={preferences}
                  onChange={e => setPreferences(e.target.value)}
                  placeholder="Diabetic, No spicy, etc..."
                  className="w-full bg-stone-50 border-stone-100 rounded-2xl p-3 text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-orange-200 transition-all min-h-[100px] resize-none border-2"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 md:mt-8 pt-4 md:pt-8 border-t border-stone-50 lg:border-t-0 lg:mt-auto">
             <button 
              onClick={handlePayment}
              disabled={customer.totalDebt <= 0}
              className="w-full bg-slate-900 text-white py-3 md:py-4 rounded-2xl font-black text-[10px] md:text-xs uppercase tracking-widest shadow-xl hover:bg-orange-600 transition-all active:scale-95 disabled:opacity-30"
             >
                Record Payment
             </button>
             <button onClick={onClose} className="w-full text-stone-400 font-bold p-3 md:p-4 text-[9px] md:text-[10px] uppercase tracking-widest hidden lg:block hover:text-orange-600">Close Profile</button>
          </div>
        </div>

        {/* Transaction History */}
        <div className="flex-1 flex flex-col min-h-0 bg-gray-50/30">
          <div className="p-4 md:p-8 border-b border-stone-100 flex justify-between items-center bg-white/50 backdrop-blur-md sticky top-0 z-10 shrink-0">
            <h4 className="text-xs md:text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <HistoryIcon className="w-4 h-4 text-orange-600" /> Transaction Ledger
            </h4>
            <button onClick={onClose} className="p-2 text-stone-300 hover:text-orange-600 transition-colors hidden lg:block">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 md:space-y-6">
            {customerOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-300 py-10">
                <ShoppingCart className="w-12 h-12 mb-4 opacity-20" />
                <p className="text-[10px] font-black uppercase tracking-widest">No transaction records found</p>
              </div>
            ) : (
              customerOrders.map(order => (
                <div key={order.id} className="bg-white rounded-[24px] md:rounded-[32px] p-4 md:p-6 border border-stone-100 shadow-sm hover:border-orange-200 transition-all group">
                  <div className="flex justify-between items-start mb-4 gap-2">
                    <div className="flex items-center gap-3 md:gap-4 min-w-0">
                      <div className={cn(
                        "w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center shrink-0",
                        order.status === 'PAID' ? "bg-green-50 text-green-600" : "bg-orange-50 text-orange-600"
                      )}>
                        {order.status === 'PAID' ? <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5" /> : <Calendar className="w-4 h-4 md:w-5 md:h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn(
                            "text-[7px] md:text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded",
                            order.status === 'PAID' ? "bg-green-100/50 text-green-700" : "bg-orange-100/50 text-orange-700"
                          )}>
                            {order.status}
                          </span>
                          <span className="text-[9px] md:text-[10px] font-mono text-stone-400 whitespace-nowrap">
                            {order.createdAt?.toDate().toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <h5 className="font-bold text-slate-800 text-[11px] md:text-sm mt-1 uppercase tracking-tight truncate">
                           {order.items.length} Product{order.items.length > 1 ? 's' : ''}
                        </h5>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                       <span className="text-sm md:text-lg font-mono font-black text-slate-900 tracking-tighter">{formatCurrency(order.total)}</span>
                       {order.discount > 0 && <p className="text-[7px] md:text-[8px] font-bold text-orange-600 uppercase tracking-widest italic">- {formatCurrency(order.discount)}</p>}
                       <button 
                        onClick={() => printReceipt(order, customer)}
                        className="p-1.5 bg-stone-100 text-stone-500 rounded-lg hover:bg-orange-600 hover:text-white transition-all"
                        title="Print Receipt"
                       >
                         <Printer className="w-3.5 h-3.5" />
                       </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4 pt-4 border-t border-stone-50">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="bg-stone-50/50 p-2 rounded-xl border border-stone-100 flex items-center justify-between">
                         <span className="text-[9px] md:text-[10px] font-bold text-slate-700 uppercase tracking-tight break-words whitespace-normal flex-1 pr-2">{item.name}</span>
                         <span className="text-[9px] md:text-[10px] font-mono font-black text-stone-400">x{item.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </motion.div>
    </div>

  );
};
