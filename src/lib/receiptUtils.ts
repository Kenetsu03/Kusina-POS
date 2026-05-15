import { Order, Customer } from '../types';
import { formatCurrency } from './utils';

export const printReceipt = (order: Order, customer: Customer) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const dateStr = order.createdAt?.toDate ? order.createdAt.toDate().toLocaleString() : new Date().toLocaleString();

  const html = `
    <html>
      <head>
        <title>Receipt - ${order.id}</title>
        <style>
          @media print {
            @page { margin: 0; }
            body { margin: 0.5cm; }
          }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 12px;
            line-height: 1.2;
            color: #000;
            max-width: 300px;
            margin: 0 auto;
            padding: 20px;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .divider { border-top: 1px dashed #000; margin: 10px 0; }
          .bold { font-weight: bold; }
          .header { margin-bottom: 20px; }
          .header h1 { margin: 0; font-size: 18px; text-transform: uppercase; }
          .item { display: flex; justify-content: space-between; margin-bottom: 4px; }
          .item-name { flex: 1; padding-right: 10px; }
          .footer { margin-top: 20px; font-size: 10px; }
          .qr-placeholder { margin-top: 15px; border: 1px solid #000; padding: 10px; display: inline-block; }
        </style>
      </head>
      <body>
        <div class="text-center header">
          <h1>Kusina Club</h1>
          <p>Official Loyalty Program</p>
          <p>${dateStr}</p>
        </div>

        <div class="divider"></div>
        
        <p><span class="bold">Customer:</span> ${customer.name}</p>
        <p><span class="bold">Card ID:</span> ${customer.qrId}</p>
        <p><span class="bold">Order Type:</span> ${order.status === 'PAID' ? 'CASH/SETTLED' : 'PAY LATER'}</p>

        <div class="divider"></div>

        <div class="bold" style="margin-bottom: 8px;">ITEMS</div>
        ${order.items.map(item => `
          <div class="item">
            <div class="item-name">${item.quantity}x ${item.name}</div>
            <div class="text-right">${formatCurrency(item.price * item.quantity)}</div>
          </div>
        `).join('')}

        <div class="divider"></div>

        <div class="item">
          <div>Subtotal</div>
          <div class="text-right">${formatCurrency(order.subtotal)}</div>
        </div>
        ${order.discount > 0 ? `
          <div class="item">
            <div>Discount</div>
            <div class="text-right">-${formatCurrency(order.discount)}</div>
          </div>
        ` : ''}
        <div class="divider"></div>
        <div class="item bold" style="font-size: 14px;">
          <div>TOTAL</div>
          <div class="text-right">${formatCurrency(order.total)}</div>
        </div>

        <div class="divider"></div>

        <div class="text-center footer">
          <p>Thank you for dining with us!</p>
          <p>Earn more rewards on your next visit.</p>
          <p>ORDER ID: ${order.id}</p>
        </div>

        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
};
