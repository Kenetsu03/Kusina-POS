export interface Customer {
  id: string;
  name: string;
  qrId: string;
  currentTaps: number; // 0-10
  totalTaps: number;
  totalDebt: number;
  cardOrientation?: 'portrait' | 'landscape';
  cardDesign?: 'classic' | 'modern' | 'minimal';
  preferences?: string;
  createdAt: any;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  cost: number;
  category: string;
  imageUrl?: string;
  stock: number;
  minStock: number;
  active: boolean;
  tags?: string[];
}

export interface OrderItem extends MenuItem {
  quantity: number;
}

export interface Order {
  id: string;
  customerId: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  status: 'PAID' | 'PENDING_PAYMENT';
  createdAt: any;
}

export type ViewState = 'POS' | 'CUSTOMERS' | 'SCANNER' | 'MENU_ADMIN' | 'CUSTOMER_VIEW' | 'HISTORY' | 'REGISTRATION';
