import React from 'react';
import { 
  TrendingUp, 
  Users, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownRight,
  Calendar,
  CreditCard,
  ShoppingCart as ShoppingCartIcon,
  Tag,
  BarChart as BarChartIcon
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Order, Customer, MenuItem } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { motion } from 'motion/react';
import { format, subDays, isSameDay } from 'date-fns';

interface SalesAnalyticsProps {
  orders: Order[];
  customers: Customer[];
  menu: MenuItem[];
}

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({ orders, customers, menu }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayOrders = orders.filter(o => {
    const orderDate = o.createdAt?.toDate();
    return orderDate && orderDate.getTime() >= today.getTime();
  });

  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0);
  const totalOrders = orders.length;
  
  // Calculate Profit
  const totalProfit = orders.reduce((sum, order) => {
    const orderProfit = order.items.reduce((itemSum, item) => {
      const menuItem = menu.find(m => m.id === item.id);
      const cost = menuItem?.cost || 0;
      return itemSum + ((item.price - cost) * item.quantity);
    }, 0);
    return sum + orderProfit - order.discount;
  }, 0);

  // Chart Data preparation (Last 7 days)
  const last7Days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), i)).reverse();
  const chartData = last7Days.map(date => {
    const dayOrders = orders.filter(o => {
      const orderDate = o.createdAt?.toDate();
      return orderDate && isSameDay(orderDate, date);
    });
    return {
      name: format(date, 'EEE'),
      revenue: dayOrders.reduce((sum, o) => sum + o.total, 0),
      orders: dayOrders.length
    };
  });

  // Top Products
  const productStats = orders.reduce((acc, order) => {
    order.items.forEach(item => {
      acc[item.name] = (acc[item.name] || 0) + item.quantity;
    });
    return acc;
  }, {} as Record<string, number>);

  const topProducts = Object.entries(productStats)
    .sort((a, b) => (b[1] as number) - (a[1] as number))
    .slice(0, 5);

  return (
    <div className="space-y-8 pb-20">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-600">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Total Sales</h3>
          </div>
          <p className="text-2xl font-black text-slate-800 tracking-tighter">{formatCurrency(totalRevenue)}</p>
          <div className="flex items-center gap-1 mt-1">
            <span className="text-[10px] text-green-600 font-bold uppercase tracking-tight">Today: {formatCurrency(todayRevenue)}</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center text-green-600">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Net Profit</h3>
          </div>
          <p className="text-2xl font-black text-green-600 tracking-tighter">{formatCurrency(totalProfit)}</p>
          <p className="text-[10px] text-stone-400 font-bold mt-1 uppercase tracking-widest">After rewards & costs</p>
        </div>

        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
              <ShoppingCartIcon className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Orders</h3>
          </div>
          <p className="text-2xl font-black text-slate-800 tracking-tighter">{totalOrders}</p>
          <p className="text-[10px] text-stone-400 font-bold mt-1 uppercase tracking-widest">Lifetime Servings</p>
        </div>

        <div className="bg-white p-6 rounded-[32px] border border-stone-100 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Patrons</h3>
          </div>
          <p className="text-2xl font-black text-slate-800 tracking-tighter">{customers.length}</p>
          <p className="text-[10px] text-stone-400 font-bold mt-1 uppercase tracking-widest">Registered Members</p>
        </div>
      </div>

      {/* Chart Section */}
      <div className="bg-white p-8 rounded-[40px] border border-stone-100 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <BarChartIcon className="w-4 h-4 text-orange-600" /> Revenue Trends
            </h3>
            <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-1">Daily settlement analysis</p>
          </div>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-orange-500" />
              <span className="text-[9px] font-black text-stone-400 uppercase">Revenue</span>
            </div>
          </div>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ea580c" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#ea580c" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                tickFormatter={(value) => `₱${value}`}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  borderRadius: '16px', 
                  border: 'none',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 900,
                  boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)'
                }}
                itemStyle={{ color: '#fff' }}
                cursor={{ stroke: '#ea580c', strokeWidth: 2, strokeDasharray: '5 5' }}
              />
              <Area 
                type="monotone" 
                dataKey="revenue" 
                stroke="#ea580c" 
                strokeWidth={4} 
                fillOpacity={1} 
                fill="url(#colorRev)" 
                animationDuration={1500}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Journal */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center px-2">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Operation Journal</h3>
            <span className="text-[10px] font-bold text-stone-300">Live Feedback</span>
          </div>
          <div className="bg-white rounded-[40px] shadow-sm border border-stone-200 overflow-x-auto custom-scrollbar no-scrollbar">
            <table className="w-full text-left min-w-[600px]">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="p-5 font-black text-[10px] uppercase tracking-widest text-stone-400 text-center w-16">Status</th>
                  <th className="p-5 font-black text-[10px] uppercase tracking-widest text-stone-400">Transaction</th>
                  <th className="p-5 font-black text-[10px] uppercase tracking-widest text-stone-400">Patron</th>
                  <th className="p-5 font-black text-[10px] uppercase tracking-widest text-stone-400 text-right">Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.slice(0, 10).map(order => (
                  <tr key={order.id} className="hover:bg-stone-50/50 transition-colors group">
                    <td className="p-5 text-center">
                      <div className={cn(
                        "w-2 h-2 rounded-full mx-auto",
                        order.status === 'PAID' ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "bg-orange-500 animate-pulse"
                      )} />
                    </td>
                    <td className="p-5">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 text-xs truncate max-w-[150px]">
                          {order.items.map(i => i.name).join(', ')}
                        </span>
                        <span className="text-[10px] font-mono text-stone-400">
                          {order.createdAt?.toDate().toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </td>
                    <td className="p-5">
                       <span className="font-bold text-slate-800 uppercase text-[10px] tracking-tight">
                         {customers.find(c => c.id === order.customerId)?.name || 'Guest'}
                       </span>
                    </td>
                    <td className="p-5 text-right">
                      <div className="flex flex-col">
                        <span className="font-mono font-black text-slate-900 text-sm">{formatCurrency(order.total)}</span>
                        {order.discount > 0 && <span className="text-[8px] text-orange-600 font-bold uppercase tracking-widest">Reward (-{formatCurrency(order.discount)})</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar Insights */}
        <div className="space-y-6">
          <div className="bg-slate-900 rounded-[40px] p-8 text-white relative overflow-hidden">
             <Tag className="absolute -right-4 -top-4 w-32 h-32 text-white/5 rotate-12" />
             <h3 className="text-xl font-black text-white uppercase tracking-tighter mb-6">Popular Flavors</h3>
             <div className="space-y-6">
               {topProducts.map(([name, count], i) => (
                 <div key={name} className="flex items-center gap-4">
                   <div className="w-8 h-8 rounded-xl bg-orange-600 flex items-center justify-center font-black text-xs text-white">
                     {i + 1}
                   </div>
                   <div className="flex-1">
                     <p className="text-xs font-bold uppercase tracking-wide break-words whitespace-normal">{name}</p>
                     <div className="h-1 bg-slate-800 rounded-full mt-2 relative overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: topProducts[0][1] ? `${((count as number) / (topProducts[0][1] as number)) * 100}%` : '0%' }}
                            className="absolute inset-0 bg-orange-600"
                          />
                     </div>
                   </div>
                   <span className="font-mono font-black text-orange-400 text-xs">{count}</span>
                 </div>
               ))}
               {topProducts.length === 0 && (
                 <div className="text-center py-10 opacity-30">
                    <p className="text-[10px] uppercase font-black tracking-widest">Insufficient data</p>
                 </div>
               )}
             </div>
          </div>

          <div className="bg-orange-50 rounded-[40px] p-8 border border-orange-100">
             <div className="flex items-center gap-3 mb-4">
                <Calendar className="w-5 h-5 text-orange-600" />
                <h3 className="text-xs font-black text-orange-950 uppercase tracking-widest">Payment Types</h3>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-orange-100">
                   <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">Settled</p>
                   <p className="text-xl font-black text-orange-600">{orders.filter(o => o.status === 'PAID').length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-orange-100">
                   <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-1">On Credit</p>
                   <p className="text-xl font-black text-orange-600">{orders.filter(o => o.status === 'PENDING_PAYMENT').length}</p>
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};
