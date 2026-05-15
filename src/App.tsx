/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Menu as MenuIcon, 
  UserPlus, 
  Users, 
  QrCode, 
  ShoppingCart, 
  LogOut, 
  ChevronRight, 
  Trash2, 
  Plus, 
  Minus,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  CreditCard,
  History
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';

import { db, auth, googleProvider } from './lib/firebase';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp } from 'firebase/firestore';
import { signInWithPopup, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { Customer, MenuItem, Order, OrderItem, ViewState } from './types';
import { formatCurrency, cn } from './lib/utils';
import QRScanner from './components/QRScanner';
import { loyaltyService } from './services/loyaltyService';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import MemberCard from './components/MemberCard';
import { CardDesign } from './components/CardDesign';
import { handleFirestoreError, OperationType } from './lib/firestoreUtils';
import { InventoryManager } from './components/InventoryManager';
import { SalesAnalytics } from './components/SalesAnalytics';
import { CustomerLedger } from './components/CustomerLedger';
import { printReceipt } from './lib/receiptUtils';

const DEFAULT_MENU: Partial<MenuItem>[] = [
  { name: 'Pork Adobo', price: 65, cost: 35, category: 'Main', stock: 20, minStock: 5, active: true, imageUrl: 'https://images.unsplash.com/photo-1627308595229-7830a5c91f9f?auto=format&fit=crop&q=80&w=400' },
  { name: 'Dinuguan', price: 60, cost: 30, category: 'Main', stock: 15, minStock: 5, active: true, imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=400' },
  { name: 'Sinigang na Hipon', price: 85, cost: 50, category: 'Soup', stock: 10, minStock: 3, active: true, imageUrl: 'https://images.unsplash.com/photo-1546793665-c74683c3f38d?auto=format&fit=crop&q=80&w=400' },
  { name: 'Ginisang Monggo', price: 35, cost: 15, category: 'Veggie', stock: 25, minStock: 8, active: true, imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&q=80&w=400' },
  { name: 'Extra Rice', price: 15, cost: 5, category: 'Side', stock: 100, minStock: 20, active: true, imageUrl: 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&q=80&w=400' },
  { name: 'Coke (Small)', price: 20, cost: 12, category: 'Drinks', stock: 48, minStock: 12, active: true, imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400' },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeView, setActiveView] = useState<ViewState>('POS');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [newCustomer, setNewCustomer] = useState({ name: '', orientation: 'landscape' as 'portrait' | 'landscape', design: 'classic' as 'classic' | 'modern' | 'minimal' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFirestoreOffline, setIsFirestoreOffline] = useState(false);
  const [activeMemberCard, setActiveMemberCard] = useState<Customer | null>(null);
  const [activeLedgerCustomer, setActiveLedgerCustomer] = useState<Customer | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Auth check
  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setUser(user);
      setAuthLoading(false);
    });
  }, []);

  // Sync data
  useEffect(() => {
    if (!user) return;

    const unsubCustomers = onSnapshot(
      query(collection(db, 'customers'), orderBy('createdAt', 'desc')), 
      (snap) => {
        setCustomers(snap.docs.map(doc => {
          const data = doc.data() as any;
          return { 
            id: doc.id, 
            ...data,
            currentTaps: Number(data.currentTaps) || 0,
            totalTaps: Number(data.totalTaps) || 0,
            totalDebt: Number(data.totalDebt) || 0,
            totalSpent: Number(data.totalSpent) || 0,
          } as Customer;
        }));
      },
      (error) => {
        if (error.code === 'unavailable') setIsFirestoreOffline(true);
        handleFirestoreError(error, OperationType.GET, 'customers');
      }
    );

    const unsubMenu = onSnapshot(
      collection(db, 'menu'), 
      (snap) => {
        const items = snap.docs.map(doc => {
          const data = doc.data() as any;
          return { 
            id: doc.id, 
            ...data,
            price: Number(data.price) || 0,
            cost: Number(data.cost) || 0,
            stock: Number(data.stock) || 0,
            minStock: Number(data.minStock) || 0,
            active: data.active !== false,
            category: data.category || 'Main'
          } as MenuItem;
        });
        if (items.length === 0) {
          // Seed default if empty
          DEFAULT_MENU.forEach(item => {
            addDoc(collection(db, 'menu'), item).catch(err => handleFirestoreError(err, OperationType.WRITE, 'menu'));
          });
        }
        setMenu(items);
      },
      (error) => {
        if (error.code === 'unavailable') setIsFirestoreOffline(true);
        handleFirestoreError(error, OperationType.GET, 'menu');
      }
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')), 
      (snap) => {
        setOrders(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
      },
      (error) => {
        if (error.code === 'unavailable') setIsFirestoreOffline(true);
        handleFirestoreError(error, OperationType.GET, 'orders');
      }
    );

    return () => {
      unsubCustomers();
      unsubMenu();
      unsubOrders();
    };
  }, [user]);

  const handleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError('Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setCart([]);
      setSelectedCustomer(null);
    } catch (err) {
      setError('Failed to sign out');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center">
        <RotateCw className="w-8 h-8 text-orange-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-12 rounded-[48px] shadow-2xl max-w-sm w-full text-center border border-stone-200"
        >
          <div className="w-20 h-20 bg-orange-600 rounded-[32px] flex items-center justify-center mx-auto mb-8 shadow-lg shadow-orange-100">
            <ShoppingCart className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-black text-slate-800 uppercase tracking-tighter mb-2">Kusina POS</h1>
          <p className="text-stone-400 font-bold text-xs uppercase tracking-widest mb-10">Staff Registry Required</p>
          
          <button 
            onClick={handleSignIn}
            disabled={loading}
            className="w-full bg-slate-900 text-white py-5 rounded-3xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-orange-600 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign in with Google'}
          </button>
        </motion.div>
      </div>
    );
  }

  const addToCart = (item: MenuItem) => {
    if (item.stock <= 0) {
      Swal.fire({
        title: 'Out of Stock',
        text: `Sorry, ${item.name} is currently unavailable.`,
        icon: 'error',
        confirmButtonColor: '#ea580c'
      });
      return;
    }

    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        if (existing.quantity >= item.stock) {
          Swal.fire({
            title: 'Limited Stock',
            text: `Only ${item.stock} portions of ${item.name} available.`,
            icon: 'warning',
            confirmButtonColor: '#ea580c'
          });
          return prev;
        }
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    const item = menu.find(m => m.id === id);
    if (!item) return;

    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const newQty = Math.max(1, i.quantity + delta);
        if (newQty > item.stock) {
          Swal.fire({
            title: 'Limited Stock',
            text: `Only ${item.stock} portions available.`,
            icon: 'warning',
            confirmButtonColor: '#ea580c'
          });
          return i;
        }
        return { ...i, quantity: newQty };
      }
      return i;
    }));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const { discount, message: loyaltyMessage } = selectedCustomer 
    ? loyaltyService.calculateLoyalty(subtotal, selectedCustomer.currentTaps)
    : { discount: 0, message: 'TAP CUSTOMER QR FOR REWARDS' };

  const total = subtotal - discount;

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.name) return;
    setLoading(true);
    try {
      const qrId = `CUST-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
      const customerData = {
        name: newCustomer.name,
        qrId,
        currentTaps: 0,
        totalTaps: 0,
        totalDebt: 0,
        cardOrientation: newCustomer.orientation,
        cardDesign: newCustomer.design,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      
      const docRef = await addDoc(collection(db, 'customers'), customerData);
      
      Swal.fire({
        title: 'Success!',
        text: 'Member registered successfully!',
        icon: 'success',
        confirmButtonColor: '#ea580c',
        timer: 2000,
        showConfirmButton: false
      });

      // Wait a moment before switching views to keep context
      setTimeout(() => setActiveMemberCard({ id: docRef.id, ...customerData } as any), 500);
      setNewCustomer({ name: '', orientation: 'landscape', design: 'classic' });
      setActiveView('CUSTOMERS');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'customers');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async (isPayLater: boolean) => {
    if (!selectedCustomer) {
      setError('Please select a customer first');
      return;
    }
    if (cart.length === 0) return;

    setLoading(true);
    try {
      const orderId = await loyaltyService.processOrder(
        selectedCustomer,
        cart,
        subtotal,
        discount,
        isPayLater
      );

      // Check if user wants to print receipt
      const result = await Swal.fire({
        title: 'Order Complete!',
        text: 'Would you like to print the receipt?',
        icon: 'success',
        showCancelButton: true,
        confirmButtonText: 'Print Receipt',
        cancelButtonText: 'No thanks',
        confirmButtonColor: '#ea580c',
      });

      if (result.isConfirmed) {
        // Construct a temporary order object for printing
        const tempOrder: Order = {
          id: orderId,
          customerId: selectedCustomer.id,
          items: cart,
          subtotal,
          discount,
          total: subtotal - discount,
          status: isPayLater ? 'PENDING_PAYMENT' : 'PAID',
          createdAt: { toDate: () => new Date() } as any
        };
        printReceipt(tempOrder, selectedCustomer);
      }

      setCart([]);
      setSelectedCustomer(null);
      setError(null);
    } catch (err) {
      setError('Checkout failed. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async (qrId: string) => {
    setIsScannerOpen(false);
    setLoading(true);
    const customer = await loyaltyService.getCustomerByQrId(qrId);
    if (customer) {
      setSelectedCustomer(customer);
      setError(null);
    } else {
      setError('Customer not found');
    }
    setLoading(false);
  };

  const CartSection = () => (
    <>
      <div className="flex items-center justify-between mb-8 shrink-0">
        <h3 className="text-xl font-bold tracking-tight text-slate-800 uppercase flex items-center gap-2">
          Current Order <span className="bg-stone-100 text-stone-500 text-[10px] px-2 py-0.5 rounded font-black">{cart.reduce((a,b) => a + b.quantity, 0)} items</span>
        </h3>
        <button onClick={() => setCart([])} className="text-stone-300 hover:text-orange-500 transition-colors">
          <Trash2 className="w-5 h-5" />
        </button>
      </div>

      {selectedCustomer ? (
        <div className="mb-6 p-5 bg-slate-900 rounded-[32px] text-white relative overflow-hidden group shrink-0">
          <div className="z-10 relative">
            <div className="flex justify-between items-start mb-4 gap-2">
              <div className="min-w-0">
                <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 line-clamp-1">Loyalty Rewards</h2>
                <h3 className="text-sm font-black text-white uppercase tracking-tighter break-all [overflow-wrap:anywhere] leading-tight">
                  {selectedCustomer.name}
                </h3>
              </div>
              <span className="bg-orange-500 text-[10px] px-2 py-0.5 rounded font-bold uppercase shrink-0 h-fit">{selectedCustomer.currentTaps} Scans Completed</span>
            </div>
            <div className="flex-1 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-tight">
                  <span className="text-slate-400">Next Action</span>
                  <span className="text-orange-400 font-bold">
                    {selectedCustomer.currentTaps === 5 ? '50% DISCOUNT APPLIED' : 
                     selectedCustomer.currentTaps === 10 ? 'FREE MEAL APPLIED' : 
                     `${(selectedCustomer.currentTaps < 5 ? 5 : 10) - selectedCustomer.currentTaps} more for reward`}
                  </span>
                </div>
                <div className="flex justify-between">
                  {[...Array(10)].map((_, i) => (
                    <div 
                      key={i} 
                      className={cn(
                        "w-3 h-3 rounded-full transition-all",
                        i < selectedCustomer.currentTaps 
                          ? "bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.4)]" 
                          : "bg-slate-700",
                        i === (selectedCustomer.currentTaps) && "ring-2 ring-orange-500 ring-offset-2 ring-offset-slate-900 animate-pulse"
                      )}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4">
                   <div className={cn("bg-slate-800 p-2.5 rounded-xl border border-slate-700 transition-opacity", selectedCustomer.currentTaps !== 5 && "opacity-50")}>
                      <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest">Target 5</p>
                      <p className="text-[10px] font-bold text-orange-400">50% OFF</p>
                   </div>
                   <div className={cn("bg-slate-800 p-2.5 rounded-xl border border-slate-700 transition-opacity", selectedCustomer.currentTaps !== 10 && "opacity-50")}>
                      <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest">Target 10</p>
                      <p className="text-[10px] font-bold text-orange-400">FREE MEAL</p>
                   </div>
                </div>
              </div>
              <button 
                onClick={() => setSelectedCustomer(null)}
                className="w-full py-3 bg-white text-slate-900 rounded-2xl font-bold text-[10px] uppercase tracking-widest mt-6 hover:bg-orange-600 hover:text-white transition-all shadow-lg"
              >
                Change Customer
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-6 p-8 border-2 border-dashed border-stone-100 rounded-[40px] text-center text-stone-400 group hover:border-orange-100 transition-all bg-stone-50/50 shrink-0">
          <QrCode className="w-8 h-8 mx-auto mb-4 opacity-20 group-hover:opacity-40 group-hover:scale-110 transition-all" />
          <p className="text-[10px] font-black uppercase tracking-widest leading-loose">Waiting for Customer Scan</p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto min-h-0 mb-6 space-y-4 pr-2 custom-scrollbar">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-stone-300 py-10">
            <div className="w-16 h-16 bg-stone-50 rounded-full flex items-center justify-center mb-4">
              <ShoppingCart className="w-6 h-6 opacity-40" />
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-center px-4 leading-relaxed">Your order will appear here</p>
          </div>
        ) : (
          cart.map(item => (
            <div key={item.id} className="flex items-center gap-4 group animate-in slide-in-from-right-4 duration-300">
              <div className="flex-1">
                <h4 className="font-bold text-slate-800 text-xs leading-tight uppercase tracking-tight break-words whitespace-normal flex-1 min-w-0">{item.name}</h4>
                <span className="text-[10px] font-mono font-bold text-stone-400">{formatCurrency(item.price)}</span>
              </div>
              <div className="flex items-center gap-2 bg-stone-50 rounded-xl p-1 px-2 border border-stone-100">
                <button onClick={() => updateQuantity(item.id, -1)} className="text-stone-400 hover:text-orange-600 p-1"><Minus className="w-3 h-3" /></button>
                <span className="text-xs font-mono font-black w-4 text-center text-slate-800">{item.quantity}</span>
                <button onClick={() => updateQuantity(item.id, 1)} className="text-stone-400 hover:text-orange-600 p-1"><Plus className="w-3 h-3" /></button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 pt-6 border-t border-stone-100 shrink-0">
        <div className="flex justify-between text-[10px] font-bold uppercase tracking-tight">
          <span className="text-stone-400">Basic Subtotal</span>
          <span className="font-mono text-slate-800">{formatCurrency(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-tight">
            <span className="text-orange-600 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Applied Discount
            </span>
            <span className="font-mono text-orange-600">-{formatCurrency(discount)}</span>
          </div>
        )}
        <div className="flex justify-between items-end pt-4 bg-orange-50/30 p-4 rounded-3xl border border-orange-100/50">
          <span className="text-[8px] font-black uppercase tracking-widest text-stone-500">Total PHP</span>
          <span className="text-3xl font-mono font-black tracking-tighter text-orange-600">{formatCurrency(total)}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-6">
          <button
            disabled={cart.length === 0 || loading}
            onClick={() => handleCheckout(false)}
            className="bg-orange-600 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-orange-100/50 disabled:opacity-50 hover:translate-y-[-2px] active:scale-95 transition-all"
          >
            {loading ? <RotateCw className="animate-spin w-4 h-4 mx-auto" /> : 'Confirm Pay'}
          </button>
          <button
            disabled={cart.length === 0 || loading || !selectedCustomer}
            onClick={() => handleCheckout(true)}
            className="bg-stone-100 text-stone-600 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest disabled:opacity-30 hover:bg-stone-200 transition-all active:scale-95 border border-stone-200"
          >
            Eat Later
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-gray-900 font-sans flex flex-col md:flex-row h-screen overflow-hidden relative">
      <AnimatePresence>
        {isFirestoreOffline && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-red-600 text-white text-[10px] font-black uppercase tracking-widest py-2 px-4 text-center absolute top-0 left-0 right-0 z-[100] flex items-center justify-center gap-2"
          >
            <AlertCircle className="w-3 h-3" />
            Firestore is offline. Some features may be limited.
          </motion.div>
        )}
      </AnimatePresence>
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between p-4 bg-white border-b border-gray-100 z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-orange-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-100">
            <ShoppingCart className="text-white w-4 h-4" />
          </div>
          <h1 className="text-lg font-black tracking-tight text-slate-800 uppercase">Kusina</h1>
        </div>
        <div className="flex items-center gap-2">
          {activeView === 'POS' && (
            <button 
              onClick={() => setIsCartOpen(!isCartOpen)}
              className="relative p-2 text-stone-400 hover:text-orange-600 transition-colors"
            >
              <ShoppingCart className="w-6 h-6" />
              {cart.length > 0 && (
                <span className="absolute top-0 right-0 w-4 h-4 bg-orange-600 text-white rounded-full flex items-center justify-center text-[8px] font-black border-2 border-white">
                  {cart.reduce((a, b) => a + b.quantity, 0)}
                </span>
              )}
            </button>
          )}
          <button 
            onClick={() => setIsScannerOpen(true)}
            className="p-2 text-stone-400 hover:text-orange-600 transition-colors"
          >
            <QrCode className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Sidebar - Desktop Only */}
      <nav className="hidden md:flex w-20 lg:w-64 bg-white border-r border-gray-100 flex-col items-center py-8 z-10 shrink-0 h-full">
        <div className="mb-12 flex flex-col items-center px-4">
          <div className="w-12 h-12 bg-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-100 mb-2">
            <ShoppingCart className="text-white w-6 h-6" />
          </div>
          <h1 className="text-xl font-black tracking-tight hidden lg:block text-slate-800 uppercase">Kusina</h1>
          <span className="text-[10px] uppercase tracking-widest font-bold text-stone-400 hidden lg:block">POS System</span>
        </div>

        <div className="mb-4 px-4 hidden lg:block">
          <div className="bg-stone-50 p-3 rounded-2xl border border-stone-100">
            <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-1">Active Staff</p>
            <p className="text-[10px] font-bold text-slate-800 truncate">{user?.email}</p>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2 px-2 lg:px-6">
          {[
            { id: 'POS', icon: ShoppingCart, label: 'Register' },
            { id: 'CUSTOMERS', icon: Users, label: 'Customers', badge: customers.length },
            { id: 'MENU_ADMIN', icon: MenuIcon, label: 'Stock Manager', badge: menu.filter(i => i.stock <= i.minStock).length },
            { id: 'HISTORY', icon: History, label: 'Analytics' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id as any)}
              className={cn(
                "w-full flex items-center justify-center lg:justify-start gap-4 p-4 rounded-2xl transition-all duration-200 relative text-left",
                activeView === item.id 
                  ? "bg-white text-orange-600 shadow-sm border border-stone-200" 
                  : "text-stone-400 hover:bg-stone-50 hover:text-slate-600"
              )}
            >
              <item.icon className={cn("w-5 h-5", activeView === item.id ? "text-orange-600" : "text-stone-400")} />
              <span className="font-bold text-sm hidden lg:block">{item.label}</span>
              {item.badge ? (
                <span className="absolute top-3 right-3 lg:static lg:ml-auto w-5 h-5 bg-orange-600 text-white rounded-full flex items-center justify-center text-[10px] font-black border-2 border-white shadow-sm">
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        <div className="w-full px-4 pt-4 border-t border-stone-100 mt-auto">
          <button 
            onClick={() => setActiveView('CUSTOMER_VIEW')}
            className="w-full flex items-center justify-center lg:justify-start gap-4 p-4 text-stone-400 hover:text-orange-600 transition-colors"
          >
            <QrCode className="w-5 h-5" />
            <span className="font-bold hidden lg:block text-xs uppercase tracking-wider">Public Link</span>
          </button>
          <button 
            onClick={handleSignOut}
            className="w-full flex items-center justify-center lg:justify-start gap-4 p-4 text-stone-400 hover:text-red-500 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-bold hidden lg:block text-xs uppercase tracking-wider">Sign Out</span>
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex items-center justify-around p-2 z-50">
        {[
          { id: 'POS', icon: ShoppingCart, label: 'Register' },
          { id: 'CUSTOMERS', icon: Users, label: 'Customers', badge: customers.length },
          { id: 'MENU_ADMIN', icon: MenuIcon, label: 'Stock Manager', badge: menu.filter(i => i.stock <= i.minStock).length },
          { id: 'HISTORY', icon: History, label: 'Analytics' },
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id as any)}
            className={cn(
              "flex flex-col items-center gap-1 p-2 flex-1 transition-all relative",
              activeView === item.id ? "text-orange-600 scale-110" : "text-stone-400"
            )}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[10px] font-black uppercase tracking-tighter">{item.label.split(' ')[0]}</span>
            {item.badge ? (
              <span className="absolute top-1 right-1/4 w-4 h-4 bg-orange-600 text-white rounded-full flex items-center justify-center text-[8px] font-black border-2 border-white shadow-sm">
                {item.badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen relative bg-gray-50/50">
        <AnimatePresence mode="wait">
          {activeView === 'POS' && (
            <motion.div 
              key="pos"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 md:p-6 lg:p-10 flex flex-col lg:flex-row gap-6 md:gap-8 min-h-0 h-full"
            >
              <div className="flex-1 flex flex-col min-h-0">
                <header className="mb-6 flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-stone-200 shrink-0">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center text-white font-bold text-xl shrink-0">K</div>
                    <div className="hidden sm:block">
                      <h2 className="text-lg md:text-xl font-bold text-slate-900 tracking-tight">Main Counter <span className="text-stone-400 font-normal ml-2">v2.4</span></h2>
                      <p className="text-[10px] text-stone-500 uppercase tracking-widest font-bold">Today's Specials Selection</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => setIsScannerOpen(true)}
                      className="bg-white border border-stone-200 text-orange-600 px-4 md:px-6 py-2.5 rounded-xl flex items-center gap-2 font-bold shadow-sm hover:shadow-md transition-all active:scale-95 text-xs md:text-sm"
                    >
                      <QrCode className="w-4 h-4" />
                      <span className="hidden sm:inline">Tap Customer</span>
                      <span className="sm:hidden">Scan</span>
                    </button>
                  </div>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-20 overflow-y-auto custom-scrollbar flex-1 pr-1">
                  {menu.map(item => (
                    <button
                      key={item.id}
                      onClick={() => addToCart(item)}
                      disabled={!item.active || item.stock <= 0}
                      className={cn(
                        "bg-white p-5 rounded-[28px] text-left shadow-sm border border-stone-200 group transition-all flex flex-col justify-between h-44 relative overflow-hidden",
                        item.stock > 0 && item.active ? "hover:border-orange-300 hover:translate-y-[-2px] active:scale-95" : "opacity-60 cursor-not-allowed grayscale"
                      )}
                    >
                      <div className="w-full aspect-video bg-stone-100 rounded-2xl mb-4 flex items-center justify-center text-stone-400 font-bold text-[10px] uppercase tracking-wider overflow-hidden relative">
                        {item.imageUrl ? (
                          <img 
                            src={item.imageUrl} 
                            alt={item.name} 
                            className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          item.name
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/40 to-transparent group-hover:opacity-0 transition-opacity" />
                        {item.stock <= item.minStock && item.stock > 0 && (
                          <div className="absolute top-2 right-2 bg-orange-600 text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter">
                            Low Stock: {item.stock}
                          </div>
                        )}
                        {item.stock <= 0 && (
                          <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] flex items-center justify-center">
                            <span className="bg-white text-stone-900 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">Sold Out</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                           <h3 className="font-bold text-slate-800 leading-tight text-[11px] md:text-sm break-words whitespace-normal min-w-0">{item.name}</h3>
                           <div className="flex items-center gap-2">
                            <span className="text-orange-600 font-mono font-bold text-sm tracking-tight">{formatCurrency(item.price)}</span>
                            <span className={cn(
                              "text-[8px] font-black uppercase tracking-widest",
                              item.stock <= item.minStock ? "text-orange-600" : "text-stone-300"
                            )}>Stock: {item.stock}</span>
                           </div>
                        </div>
                        <div className={cn(
                          "p-2 rounded-xl transition-colors",
                          item.stock > 0 ? "bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white" : "bg-stone-50 text-stone-200"
                        )}>
                          <Plus className="w-4 h-4" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

                {/* Cart Toggle Overlay for Mobile & Tablet */}
                <AnimatePresence>
                  {isCartOpen && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="lg:hidden fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[60] p-4 flex flex-col justify-end"
                      onClick={() => setIsCartOpen(false)}
                    >
                      <motion.div 
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "100%" }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="bg-white rounded-[32px] md:rounded-[40px] w-full max-h-[90vh] flex flex-col p-6 overflow-hidden shadow-2xl"
                        onClick={e => e.stopPropagation()}
                      >
                        <div className="w-12 h-1.5 bg-stone-100 rounded-full mx-auto mb-6 shrink-0" />
                        <CartSection />
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>


                {/* Cart Section - Desktop Only */}
                <div className="hidden lg:flex w-[400px] bg-white rounded-[40px] shadow-2xl shadow-stone-200/50 flex-col p-8 sticky top-0 h-full border border-stone-200">
                  <CartSection />
                </div>
              </motion.div>
            )}

          {activeView === 'CUSTOMERS' && (
            <motion.div 
              key="customers"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-4 md:p-10 max-w-6xl mx-auto w-full pb-24 md:pb-10"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
                <h2 className="text-2xl md:text-4xl font-black tracking-tight text-slate-800 uppercase">Patrons</h2>
                <button 
                  onClick={() => setActiveView('REGISTRATION')}
                  className="w-full sm:w-auto bg-orange-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-orange-100 hover:translate-y-[-2px] transition-all"
                >
                  <UserPlus className="w-5 h-5" /> Registered Members
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {customers.map(customer => (
                  <div key={customer.id} className="bg-white p-6 rounded-[32px] shadow-sm border border-stone-200 hover:border-orange-200 hover:shadow-md transition-all group">
                      <div className="flex justify-between items-start mb-6">
                        <div 
                          className="flex items-center gap-4 cursor-pointer hover:bg-stone-50 p-2 -m-2 rounded-2xl transition-colors flex-1"
                          onClick={() => setActiveLedgerCustomer(customer)}
                        >
                          <div className="w-12 h-12 bg-stone-100 rounded-2xl flex items-center justify-center font-black text-stone-400 group-hover:bg-orange-600 group-hover:text-white transition-all">
                            {customer.name[0]}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-lg text-slate-800 tracking-tight leading-tight uppercase underline decoration-stone-200 underline-offset-4 break-all [overflow-wrap:anywhere] whitespace-normal">{customer.name}</h3>
                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block truncate">{customer.qrId}</span>
                          </div>
                        </div>
                      <div className="text-right">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Debt</span>
                        <span className={cn("text-lg font-mono font-black", customer.totalDebt > 0 ? "text-orange-600" : "text-green-600")}>
                          {formatCurrency(customer.totalDebt)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between items-end mb-2">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Scans Progress</span>
                          <span className="font-mono font-black text-orange-600 italic">{customer.currentTaps}/10</span>
                        </div>
                        <div className="flex gap-1.5 h-2">
                          {[...Array(10)].map((_, i) => (
                            <div 
                              key={i} 
                              className={cn(
                                "flex-1 rounded-full",
                                i < customer.currentTaps ? "bg-orange-600 shadow-[0_0_4px_rgba(249,115,22,0.2)]" : "bg-stone-50"
                              )}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => { setSelectedCustomer(customer); setActiveView('POS'); }}
                          className="flex-1 bg-stone-50 text-stone-600 py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-orange-600 hover:text-white transition-all border border-stone-100"
                        >
                          Checkout
                        </button>
                        <button 
                          onClick={() => setActiveMemberCard(customer)}
                          className="bg-stone-50 text-stone-600 px-4 py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-orange-100 hover:text-orange-600 transition-all border border-stone-100"
                          title="View Member Card"
                        >
                          <CreditCard className="w-4 h-4" />
                        </button>
                        {customer.totalDebt > 0 && (
                          <button 
                            onClick={async () => {
                              if (confirm(`Settle debt of ${formatCurrency(customer.totalDebt)}?`)) {
                                await loyaltyService.settleDebt(customer, customer.totalDebt);
                              }
                            }}
                            className="bg-green-50 text-green-600 px-4 py-3 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-green-600 hover:text-white transition-all flex items-center gap-2 border border-green-100"
                          >
                            <CreditCard className="w-4 h-4" /> Pay
                          </button>
                        )}
                        <button 
                          onClick={() => setActiveMemberCard(customer)}
                          className="w-12 h-12 bg-stone-50 flex items-center justify-center rounded-xl p-2 cursor-pointer hover:bg-orange-50 transition-all border border-stone-100 hover:border-orange-200"
                        >
                          <QRCodeSVG value={customer.qrId} size={100} className="w-full h-full" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeView === 'REGISTRATION' && (
            <motion.div 
               key="reg"
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               className="p-4 md:p-10 flex items-center justify-center min-h-full pb-24 md:pb-10"
            >
              <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-center bg-white p-6 md:p-10 lg:p-12 rounded-[32px] md:rounded-[48px] lg:rounded-[64px] shadow-2xl border border-stone-200 max-w-5xl w-full">
                <div className="w-full lg:w-[400px]">
                  <div className="text-center lg:text-left mb-10">
                    <div className="w-20 h-20 bg-orange-50 rounded-[32px] flex items-center justify-center mx-auto lg:mx-0 mb-6">
                      <UserPlus className="w-10 h-10 text-orange-600" />
                    </div>
                    <h2 className="text-3xl font-black tracking-tight text-slate-800 uppercase">Join Club</h2>
                    <p className="text-stone-400 font-bold text-xs uppercase tracking-widest mt-2">Create a production-ready loyalty card</p>
                  </div>

                  <form onSubmit={handleCreateCustomer} className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Full Name</label>
                      <input 
                        autoFocus
                        required
                        type="text" 
                        placeholder="Juan Dela Cruz"
                        value={newCustomer.name}
                        onChange={e => setNewCustomer({ ...newCustomer, name: e.target.value })}
                        className="w-full bg-stone-50 border-stone-100 focus:border-orange-500 focus:bg-white rounded-2xl p-4 font-bold text-slate-800 transition-all outline-none border-2"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Card Design</label>
                        <select 
                          value={newCustomer.design}
                          onChange={e => setNewCustomer({ ...newCustomer, design: e.target.value as any })}
                          className="w-full bg-stone-50 border-stone-100 focus:border-orange-500 focus:bg-white rounded-2xl p-4 font-bold text-slate-800 transition-all outline-none border-2 text-xs"
                        >
                          <option value="classic">Classic Dark</option>
                          <option value="modern">Modern White</option>
                          <option value="minimal">Minimal Orange</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      disabled={loading}
                      className="w-full bg-orange-600 text-white py-5 rounded-3xl font-black text-xs uppercase tracking-widest shadow-xl shadow-orange-100/50 hover:translate-y-[-2px] active:scale-95 transition-all"
                    >
                      {loading ? 'Processing...' : 'Register & Print Card'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => setActiveView('CUSTOMERS')}
                      className="w-full text-stone-400 font-black p-2 text-[10px] uppercase tracking-widest hover:text-orange-600"
                    >
                      Go Back
                    </button>
                  </form>
                </div>

                <div className="flex-1 w-full max-w-sm lg:max-w-md">
                  <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-6 text-center">Live Card Preview</p>
                  <div className="perspective-1000">
                    <motion.div
                      animate={{ rotateY: 5, rotateX: 2 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                      className="shadow-2xl rounded-[32px] overflow-hidden"
                    >
                      <CardDesign 
                        name={newCustomer.name}
                        qrId="CUST-PREVIEW"
                        orientation="landscape"
                        design={newCustomer.design}
                      />
                    </motion.div>
                  </div>
                  <div className="mt-8 p-6 bg-orange-50/50 rounded-3xl border border-orange-100/50">
                     <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest mb-3">Card Specifications</p>
                     <ul className="grid grid-cols-1 gap-2">
                        <li className="flex items-center gap-2 text-[10px] text-stone-500 font-bold">
                          <div className="w-1 h-1 bg-orange-400 rounded-full" />
                          QR-H ERROR CORRECTION
                        </li>
                        <li className="flex items-center gap-2 text-[10px] text-stone-500 font-bold">
                          <div className="w-1 h-1 bg-orange-400 rounded-full" />
                          HIGH-DPI VECTOR READY
                        </li>
                        <li className="flex items-center gap-2 text-[10px] text-stone-500 font-bold">
                          <div className="w-1 h-1 bg-orange-400 rounded-full" />
                          STANDARD CR-80 RATIO
                        </li>
                     </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeView === 'CUSTOMER_VIEW' && (
            <motion.div 
              key="cust-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-stone-100 min-h-screen text-slate-800 p-10 flex flex-col items-center justify-center overflow-hidden relative"
            >
              <div className="relative z-10 w-full max-w-sm">
                <div className="bg-white rounded-[48px] p-10 text-gray-900 shadow-2xl relative overflow-hidden border border-stone-200">
                  <div className="text-center mb-8">
                    <span className="bg-orange-100 text-orange-600 px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-3 inline-block">Loyalty Membership</span>
                    <h2 className="text-2xl font-black tracking-tight text-slate-800 uppercase">Rewards Code</h2>
                  </div>

                  <div className="aspect-square bg-stone-50 rounded-[40px] p-10 flex flex-col items-center justify-center border border-stone-200 mb-8 shadow-inner">
                    {!selectedCustomer ? (
                      <div className="text-center space-y-4">
                        <QrCode className="w-16 h-16 text-stone-200 mx-auto" />
                        <p className="text-xs font-bold text-stone-400 uppercase tracking-widest">Select your profile</p>
                        <select 
                          className="w-full p-4 rounded-2xl bg-white border border-stone-200 font-bold text-xs shadow-sm focus:border-orange-500 outline-none transition-all"
                          onChange={(e) => setSelectedCustomer(customers.find(c => c.id === e.target.value) || null)}
                        >
                          <option value="">Choose your name...</option>
                          {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center animate-in zoom-in-95 duration-300">
                        <QRCodeSVG value={selectedCustomer.qrId} size={256} className="w-full h-full mb-6" />
                        <div className="text-center">
                          <p className="font-mono font-black text-orange-600 tracking-tighter text-xl">{selectedCustomer.qrId}</p>
                          <p className="text-[10px] font-bold text-stone-400 mt-1 uppercase tracking-widest">Tap to Earn Rewards</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedCustomer && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-end">
                        <div>
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Active Taps</span>
                          <span className="text-3xl font-black text-orange-600 font-mono tracking-tighter">{selectedCustomer.currentTaps}/10</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Total Debt</span>
                          <span className="text-xl font-bold text-orange-400 font-mono tracking-tight">{formatCurrency(selectedCustomer.totalDebt)}</span>
                        </div>
                      </div>
                      <div className="flex gap-1.5 h-3">
                        {[...Array(10)].map((_, i) => (
                           <div 
                              key={i} 
                              className={cn(
                                "flex-1 rounded-full ring-1 ring-stone-100",
                                i < selectedCustomer.currentTaps ? "bg-orange-600 shadow-lg shadow-orange-100" : "bg-stone-50"
                              )}
                           />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                  <div className="mt-8 text-center px-6 space-y-4">
                    {selectedCustomer && (
                      <button 
                        onClick={() => setActiveMemberCard(selectedCustomer)}
                        className="w-full bg-orange-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-orange-100/50 hover:translate-y-[-2px] transition-all flex items-center justify-center gap-2"
                      >
                         <QrCode className="w-4 h-4" /> Save Membership Card
                      </button>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-white p-3 rounded-2xl border border-stone-200">
                          <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">5 Taps</p>
                          <p className="text-xs font-black text-slate-800">50% OFF</p>
                       </div>
                       <div className="bg-white p-3 rounded-2xl border border-stone-200">
                          <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">10 Taps</p>
                          <p className="text-xs font-black text-slate-800">FREE MEAL</p>
                       </div>
                    </div>
                    <button 
                      onClick={() => { setSelectedCustomer(null); setActiveView('POS'); }}
                      className="text-stone-400 hover:text-orange-600 transition-colors flex items-center justify-center gap-2 mx-auto font-black uppercase tracking-widest text-[10px] border border-stone-300 px-6 py-2 rounded-full"
                    >
                      <LogOut className="w-4 h-4" /> Close Profile
                    </button>
                  </div>
              </div>
            </motion.div>
          )}

          {activeView === 'HISTORY' && (
            <motion.div 
               key="history"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="p-4 md:p-10 max-w-6xl mx-auto w-full pb-24 md:pb-10"
            >
              <header className="mb-12">
                <h2 className="text-2xl md:text-4xl font-black tracking-tighter text-slate-800 uppercase">Operation Center</h2>
                <p className="text-stone-400 font-bold text-[10px] uppercase tracking-widest mt-2 px-1">Performance Metrics & Transaction Archive</p>
              </header>
              <SalesAnalytics orders={orders} customers={customers} menu={menu} />
            </motion.div>
          )}

          {activeView === 'MENU_ADMIN' && (
            <motion.div 
              key="menu-admin"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-4 md:p-10 max-w-6xl mx-auto w-full pb-24 md:pb-10"
            >
              <header className="mb-12">
                <h2 className="text-2xl md:text-4xl font-black tracking-tight text-slate-800 uppercase">Stock Intelligence</h2>
                <p className="text-stone-400 font-bold text-[10px] uppercase tracking-widest mt-2 px-1">Inventory Control & Profit Metrics</p>
              </header>

              <InventoryManager menu={menu} />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isScannerOpen && (
            <QRScanner 
              onScan={handleScan}
              onClose={() => setIsScannerOpen(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeMemberCard && (
            <MemberCard 
              customer={activeMemberCard}
              onClose={() => setActiveMemberCard(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeLedgerCustomer && (
            <CustomerLedger 
              customer={activeLedgerCustomer}
              orders={orders}
              onClose={() => setActiveLedgerCustomer(null)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Static CSS for scrollbar */}
      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #fdfcfb;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}} />
    </div>
  );
}
