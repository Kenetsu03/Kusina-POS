import { db } from '../lib/firebase';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  getDocs, 
  query, 
  where, 
  serverTimestamp,
  increment
} from 'firebase/firestore';
import { Customer, Order, OrderItem } from '../types';

import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

export const loyaltyService = {
  async getCustomerByQrId(qrId: string): Promise<Customer | null> {
    try {
      const q = query(collection(db, 'customers'), where('qrId', '==', qrId));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      const data = snapshot.docs[0].data();
      return { id: snapshot.docs[0].id, ...data } as Customer;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'customers');
      return null;
    }
  },

  calculateLoyalty(subtotal: number, currentTaps: number) {
    let discount = 0;
    let message = "";

    if (currentTaps === 5) {
      discount = subtotal * 0.5;
      message = "5 Scans Completed! 50% Discount applied.";
    } else if (currentTaps === 10) {
      discount = subtotal;
      message = "10 Scans Completed! This meal is FREE.";
    } else {
      const remaining = currentTaps < 5 ? 5 - currentTaps : 10 - currentTaps;
      message = `${currentTaps} scans. ${remaining} more for next reward!`;
    }

    return { discount, message };
  },

  async processOrder(
    customer: Customer, 
    items: OrderItem[], 
    subtotal: number, 
    discount: number, 
    isPayLater: boolean
  ) {
    const total = subtotal - discount;
    let nextTaps = customer.currentTaps + 1;
    if (customer.currentTaps === 10) {
      nextTaps = 0; // Reset after using the 10th scan reward
    }

    try {
      // 1. Create order
      const orderData = {
        customerId: customer.id,
        items,
        subtotal,
        discount,
        total,
        status: isPayLater ? 'PENDING_PAYMENT' : 'PAID',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const orderRef = await addDoc(collection(db, 'orders'), orderData);

      // 2. Update customer and product stock simultaneously
      const customerUpdate: any = {
        currentTaps: nextTaps,
        totalTaps: increment(1),
        updatedAt: serverTimestamp(),
      };

      if (isPayLater) {
        customerUpdate.totalDebt = increment(total);
      }

      await updateDoc(doc(db, 'customers', customer.id), customerUpdate);

      // 3. Update stock levels
      for (const item of items) {
        await updateDoc(doc(db, 'menu', item.id), {
          stock: increment(-item.quantity),
          updatedAt: serverTimestamp()
        });
      }

      return orderRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `customers/orders`);
      throw error;
    }
  },

  async settleDebt(customer: Customer, amount: number) {
    if (amount <= 0) return;
    
    try {
      await updateDoc(doc(db, 'customers', customer.id), {
        totalDebt: increment(-amount),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `customers/${customer.id}`);
    }
  },

  async updatePreferences(customerId: string, preferences: string) {
    try {
      await updateDoc(doc(db, 'customers', customerId), {
        preferences,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `customers/${customerId}`);
    }
  }
};
