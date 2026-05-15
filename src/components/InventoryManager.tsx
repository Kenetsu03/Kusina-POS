import React, { useState } from 'react';
import { 
  Package, 
  Trash2, 
  Plus, 
  Minus, 
  Edit, 
  BarChart3, 
  ArrowUpRight, 
  AlertCircle,
  Search,
  Filter,
  CheckCircle2,
  X,
  Upload
} from 'lucide-react';
import { MenuItem } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { db } from '../lib/firebase';
import { collection, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import Swal from 'sweetalert2';

interface InventoryManagerProps {
  menu: MenuItem[];
}

export const InventoryManager: React.FC<InventoryManagerProps> = ({ menu }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [isEditing, setIsEditing] = useState<Partial<MenuItem> | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const categories = ['All', ...new Set(menu.map(item => item.category))];

  const filteredMenu = menu.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesLowStock = !showLowStockOnly || item.stock <= item.minStock;
    return matchesSearch && matchesCategory && matchesLowStock;
  });

  const lowStockItems = menu.filter(item => item.stock <= item.minStock);
  const totalInventoryValue = menu.reduce((sum, item) => sum + (item.price * item.stock), 0);
  const potentialProfit = menu.reduce((sum, item) => sum + ((item.price - (item.cost || 0)) * item.stock), 0);

  const handleUpdateStock = async (id: string, delta: number) => {
    try {
      const item = menu.find(m => m.id === id);
      if (!item) return;
      const newStock = Math.max(0, item.stock + delta);
      await updateDoc(doc(db, 'menu', id), {
        stock: newStock,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ea580c',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!'
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, 'menu', id));
        Swal.fire('Deleted!', 'Item has been removed.', 'success');
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditing) return;

    try {
      const productData = {
        ...isEditing,
        imageUrl: isEditing.imageUrl || '',
        price: Number(isEditing.price),
        cost: Number(isEditing.cost),
        stock: Number(isEditing.stock),
        minStock: Number(isEditing.minStock),
        updatedAt: serverTimestamp(),
      };

      if (isEditing.id) {
        const { id, ...rest } = productData;
        await updateDoc(doc(db, 'menu', id), rest as any);
      } else {
        await addDoc(collection(db, 'menu'), {
          ...productData,
          active: true,
          tags: isEditing.tags || [],
          createdAt: serverTimestamp()
        });
      }

      setIsFormOpen(false);
      setIsEditing(null);
      Swal.fire({
        title: 'Saved!',
        icon: 'success',
        timer: 1500,
        showConfirmButton: false
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleGlobalPriceAdjust = async () => {
    const { value: percentage } = await Swal.fire({
      title: 'Global Price Adjust',
      text: 'Adjust all product prices by a percentage (%)',
      input: 'number',
      inputPlaceholder: 'Enter percentage (e.g. 10 for +10%, -5 for -5%)',
      showCancelButton: true,
      confirmButtonColor: '#ea580c',
    });

    if (percentage) {
      const factor = 1 + (Number(percentage) / 100);
      const result = await Swal.fire({
        title: 'Are you sure?',
        text: `This will update ${menu.length} items. Prices will be multiplied by ${factor.toFixed(2)}`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ea580c',
      });

      if (result.isConfirmed) {
        try {
          for (const item of menu) {
            await updateDoc(doc(db, 'menu', item.id), {
              price: Math.round(item.price * factor),
              updatedAt: serverTimestamp()
            });
          }
          Swal.fire('Updated!', 'All prices have been adjusted.', 'success');
        } catch (err) {
          console.error(err);
        }
      }
    }
  };

  return (
    <div className="space-y-8 pb-20">
      {/* Stats Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-600">
              <Package className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Total Inventory</h3>
          </div>
          <p className="text-3xl font-black text-slate-800 tracking-tighter">{formatCurrency(totalInventoryValue)}</p>
          <p className="text-[10px] text-stone-400 font-bold mt-1 uppercase tracking-widest">Market Value</p>
        </div>

        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center text-green-600">
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Potential Profit</h3>
          </div>
          <p className="text-3xl font-black text-green-600 tracking-tighter">{formatCurrency(potentialProfit)}</p>
          <p className="text-[10px] text-stone-400 font-bold mt-1 uppercase tracking-widest">Projected Margin</p>
        </div>

        <button 
          onClick={handleGlobalPriceAdjust}
          className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm hover:border-orange-200 transition-all text-left"
        >
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-600">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Bulk Actions</h3>
          </div>
          <p className="text-xl font-black text-slate-800 tracking-tighter">Global Price Adjust</p>
          <p className="text-[10px] font-bold mt-1 uppercase tracking-widest text-orange-600">Update all items (%)</p>
        </button>

        <button 
          onClick={() => setShowLowStockOnly(!showLowStockOnly)}
          className={cn(
            "p-6 rounded-[32px] border shadow-sm transition-all animate-in fade-in slide-in-from-bottom-4 text-left",
            lowStockItems.length > 0 ? "bg-orange-50 border-orange-100" : "bg-white border-stone-100",
            showLowStockOnly && "ring-2 ring-orange-600 ring-offset-2"
          )}
        >
          <div className="flex items-center gap-4 mb-4">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center",
              lowStockItems.length > 0 ? "bg-orange-600 text-white" : "bg-stone-50 text-stone-300"
            )}>
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Low Stock Alerts</h3>
          </div>
          <p className={cn(
            "text-3xl font-black tracking-tighter",
            lowStockItems.length > 0 ? "text-orange-600" : "text-stone-300"
          )}>{lowStockItems.length}</p>
          <p className="text-[10px] font-bold mt-1 uppercase tracking-widest text-stone-400">Items needing refill</p>
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-4 rounded-[32px] border border-stone-100 shadow-sm">
        <div className="flex items-center gap-4 flex-1 w-full md:w-auto overflow-hidden">
          <div className="relative flex-1 max-w-xs shrink-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-300" />
            <input 
              type="text" 
              placeholder="Search catalog..."
              className="w-full bg-stone-50 border-stone-100 focus:bg-white focus:border-orange-500 rounded-2xl py-3 pl-12 pr-4 outline-none border-2 text-sm font-bold transition-all"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                  selectedCategory === cat 
                    ? "bg-slate-900 text-white" 
                    : "bg-stone-50 text-stone-400 hover:bg-stone-100"
                )}
              >
                {cat}
              </button>
            ))}
            <button
              onClick={() => setShowLowStockOnly(!showLowStockOnly)}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2",
                showLowStockOnly 
                  ? "bg-orange-600 text-white shadow-lg shadow-orange-100" 
                  : "bg-orange-50 text-orange-600 hover:bg-orange-100"
              )}
            >
              <AlertCircle className="w-3 h-3" /> Low Stock
            </button>
          </div>
        </div>
        <button 
          onClick={() => { setIsEditing({ category: 'Main', stock: 0, minStock: 5, price: 0, cost: 0 }); setIsFormOpen(true); }}
          className="bg-orange-600 text-white px-8 py-3 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-orange-100 hover:translate-y-[-2px] transition-all w-full md:w-auto justify-center"
        >
          <Plus className="w-5 h-5" /> New Product
        </button>
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMenu.map(item => (
          <div key={item.id} className={cn(
            "bg-white p-6 rounded-[32px] border transition-all flex flex-col group",
            item.stock <= item.minStock ? "border-orange-200 bg-orange-50/20" : "border-stone-100 hover:border-orange-200"
          )}>
            <div className="flex justify-between items-start mb-6">
              <div className="flex gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center transition-all overflow-hidden relative",
                  item.stock <= item.minStock ? "bg-orange-600 text-white" : "bg-stone-50 text-stone-300 group-hover:bg-orange-50 group-hover:text-orange-600"
                )}>
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <Package className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-lg text-slate-800 uppercase tracking-tight leading-tight break-words whitespace-normal">{item.name}</h4>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">{item.category}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => { setIsEditing(item); setIsFormOpen(true); }}
                  className="p-2 text-stone-300 hover:text-orange-600 transition-colors"
                >
                  <Edit className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => handleDelete(item.id)}
                  className="p-2 text-stone-300 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-auto">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Stock</span>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-xl font-mono font-black",
                    item.stock <= item.minStock ? "text-orange-600" : "text-slate-800"
                  )}>{item.stock}</span>
                  {item.stock <= item.minStock && <AlertCircle className="w-4 h-4 text-orange-600 animate-pulse" />}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Sell Price</span>
                <span className="text-xl font-mono font-black text-orange-600">{formatCurrency(item.price)}</span>
              </div>
              <div className="text-right flex items-center gap-2 justify-end">
                <button 
                  onClick={() => handleUpdateStock(item.id, 5)}
                  className="p-3 bg-stone-50 rounded-xl hover:bg-green-50 hover:text-green-600 transition-all text-stone-400 border border-transparent hover:border-green-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
               <div 
                className={cn(
                  "h-full transition-all duration-1000",
                  item.stock <= item.minStock ? "bg-orange-600" : "bg-green-500"
                )}
                style={{ width: `${Math.min(100, (item.stock / (item.minStock * 4)) * 100)}%` }}
               />
            </div>
          </div>
        ))}
      </div>

      {/* Editor Modal */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[32px] md:rounded-[48px] shadow-2xl w-full max-w-lg overflow-y-auto max-h-[90vh] border border-stone-200 no-scrollbar"
            >
              <div className="p-6 md:p-10 border-b border-stone-100 flex justify-between items-center sticky top-0 bg-white z-10">
                <div>
                  <h3 className="text-xl md:text-2xl font-black text-slate-800 uppercase tracking-tighter">
                    {isEditing?.id ? 'Edit Product' : 'New Product'}
                  </h3>
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mt-1">Catalog Entry Details</p>
                </div>
                <button onClick={() => setIsFormOpen(false)} className="p-2 text-stone-300 hover:text-orange-600 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="p-6 md:p-10 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                   <div className="col-span-2">
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Product Name</label>
                    <input 
                      required
                      type="text" 
                      value={isEditing?.name || ''}
                      onChange={e => setIsEditing({ ...isEditing!, name: e.target.value })}
                      placeholder="e.g. Pork Adobo"
                      className="w-full bg-stone-50 border-stone-100 focus:bg-white focus:border-orange-500 rounded-2xl p-4 font-bold outline-none border-2 transition-all"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Product Image</label>
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200 flex items-center justify-center overflow-hidden">
                        {isEditing?.imageUrl ? (
                          <img src={isEditing.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-8 h-8 text-stone-200" />
                        )}
                      </div>
                      <label className="flex-1">
                        <div className="bg-stone-50 border-2 border-stone-100 rounded-2xl p-4 flex items-center justify-center gap-2 cursor-pointer hover:border-orange-500 transition-all">
                          <Upload className="w-5 h-5 text-stone-400" />
                          <span className="text-xs font-bold text-stone-600">Choose Image File</span>
                        </div>
                        <input 
                          type="file" 
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setIsEditing({ ...isEditing!, imageUrl: reader.result as string });
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                      {isEditing?.imageUrl && (
                        <button 
                          type="button"
                          onClick={() => setIsEditing({ ...isEditing!, imageUrl: '' })}
                          className="p-2 text-red-400 hover:text-red-500"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Category</label>
                    <select 
                      value={isEditing?.category || 'Main'}
                      onChange={e => setIsEditing({ ...isEditing!, category: e.target.value })}
                      className="w-full bg-stone-50 border-stone-100 rounded-2xl p-4 font-bold outline-none border-2 text-xs"
                    >
                      <option value="Main">Main Course</option>
                      <option value="Soup">Soup</option>
                      <option value="Veggie">Vegetable</option>
                      <option value="Side">Side Dish</option>
                      <option value="Drinks">Drinks</option>
                    </select>
                  </div>

                   <div>
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Selling Price</label>
                    <input 
                      required
                      type="number" 
                      value={isEditing?.price ?? ''}
                      onChange={e => setIsEditing({ ...isEditing!, price: Number(e.target.value) || 0 })}
                      className="w-full bg-stone-50 border-stone-100 rounded-2xl p-4 font-bold outline-none border-2"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Cost Price</label>
                    <input 
                      required
                      type="number" 
                      value={isEditing?.cost ?? ''}
                      onChange={e => setIsEditing({ ...isEditing!, cost: Number(e.target.value) || 0 })}
                      className="w-full bg-stone-50 border-stone-100 rounded-2xl p-4 font-bold outline-none border-2"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Initial Stock</label>
                      <input 
                        type="number" 
                        value={isEditing?.stock ?? 0}
                        onChange={e => setIsEditing({ ...isEditing!, stock: Number(e.target.value) || 0 })}
                        className="w-full bg-stone-50 border-stone-100 rounded-2xl p-4 font-bold outline-none border-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-stone-400 uppercase tracking-widest mb-3 px-1">Min. Alert</label>
                      <input 
                        type="number" 
                        value={isEditing?.minStock ?? 5}
                        onChange={e => setIsEditing({ ...isEditing!, minStock: Number(e.target.value) || 0 })}
                        className="w-full bg-stone-50 border-stone-100 rounded-2xl p-4 font-bold outline-none border-2"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6 flex gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="flex-1 text-stone-400 font-black text-[10px] uppercase tracking-widest p-4 rounded-3xl border border-stone-100 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button 
                    className="flex-[2] bg-orange-600 text-white p-4 rounded-3xl font-black text-xs uppercase tracking-widest shadow-xl shadow-orange-100/50 hover:translate-y-[-2px] transition-all"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
