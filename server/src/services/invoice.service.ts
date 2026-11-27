import PDFDocument from 'pdfkit';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class InvoiceService {
  async generateInvoicePdf(orderId: string): Promise<Buffer> {
    let order: any = null;
    let payment: any = null;

    if (isDatabaseConnected()) {
      order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            include: {
              product: true,
              vendor: true,
            },
          },
          customer: true,
          payment: true,
        },
      });
      payment = order?.payment;
    } else {
      order = store.orders.find(o => o.id === orderId);
      payment = store.payments.find(p => p.orderId === orderId);
    }

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    let shippingAddress = order.shippingAddress;
    if (typeof shippingAddress === 'string') {
      try {
        shippingAddress = JSON.parse(shippingAddress);
      } catch {
        // fallback string
      }
    }

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const buffers: Buffer[] = [];

      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', err => reject(err));

      // Header Banner
      doc.fillColor('#1e1b4b').rect(0, 0, doc.page.width, 100).fill();

      doc.fillColor('#ffffff')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text('NEXVIA MARKETPLACE', 40, 30);

      doc.fontSize(10)
        .font('Helvetica')
        .text('Official Tax Invoice & Order Receipt', 40, 60);

      doc.fontSize(12)
        .font('Helvetica-Bold')
        .text(`INVOICE: INV-${order.orderNumber}`, doc.page.width - 240, 35, { align: 'right' });

      doc.fontSize(10)
        .font('Helvetica')
        .text(`Date: ${new Date(order.createdAt).toLocaleDateString()}`, doc.page.width - 240, 55, { align: 'right' });

      // Customer and Order Info Box
      doc.fillColor('#334155').fontSize(11).font('Helvetica-Bold').text('BILLED TO:', 40, 125);
      doc.font('Helvetica').fontSize(10).fillColor('#1e293b');
      doc.text(shippingAddress?.name || order.customer?.name || order.customerName || 'Customer', 40, 142);
      doc.text(shippingAddress?.street || '123 Market Street', 40, 156);
      doc.text(`${shippingAddress?.city || ''}, ${shippingAddress?.state || ''} ${shippingAddress?.postalCode || ''}`, 40, 170);
      doc.text(`Country: ${shippingAddress?.country || 'USA'}`, 40, 184);
      doc.text(`Phone: ${shippingAddress?.phone || 'N/A'}`, 40, 198);

      // Order Details on the right
      doc.fillColor('#334155').fontSize(11).font('Helvetica-Bold').text('ORDER SUMMARY:', 360, 125);
      doc.font('Helvetica').fontSize(10).fillColor('#1e293b');
      doc.text(`Order Number: ${order.orderNumber}`, 360, 142);
      doc.text(`Order Status: ${order.status}`, 360, 156);
      doc.text(`Payment Status: ${payment?.status || 'PAID'}`, 360, 170);
      doc.text(`Payment Gateway: ${payment?.gateway || 'TEST_SANDBOX'}`, 360, 184);

      // Items Table Header
      const tableTop = 230;
      doc.fillColor('#f1f5f9').rect(40, tableTop, doc.page.width - 80, 24).fill();
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10);
      doc.text('Item Description', 48, tableTop + 7);
      doc.text('Vendor', 260, tableTop + 7);
      doc.text('Qty', 360, tableTop + 7, { align: 'center', width: 40 });
      doc.text('Unit Price', 410, tableTop + 7, { align: 'right', width: 60 });
      doc.text('Total', 480, tableTop + 7, { align: 'right', width: 70 });

      // Items Rows
      let y = tableTop + 30;
      doc.font('Helvetica').fontSize(9).fillColor('#334155');

      const items = order.items || [];
      for (const item of items) {
        const prodName = item.product?.name || item.productName || 'Product Item';
        const vendorName = item.vendor?.businessName || item.vendorName || 'Marketplace Seller';

        doc.text(prodName.length > 38 ? prodName.substring(0, 38) + '...' : prodName, 48, y, { width: 200 });
        doc.text(vendorName, 260, y, { width: 95 });
        doc.text(String(item.quantity), 360, y, { align: 'center', width: 40 });
        doc.text(`₹${Number(item.unitPrice).toLocaleString()}`, 410, y, { align: 'right', width: 60 });
        doc.text(`₹${Number(item.totalPrice).toLocaleString()}`, 480, y, { align: 'right', width: 70 });

        y += 22;
        // Draw line separator
        doc.strokeColor('#e2e8f0').lineWidth(0.5).moveTo(40, y).lineTo(doc.page.width - 40, y).stroke();
        y += 6;
      }

      // Financial Calculation Summary Box
      y += 15;
      const summaryLeft = 340;
      const summaryWidth = doc.page.width - 40 - summaryLeft;

      doc.fontSize(10).font('Helvetica');
      doc.text('Subtotal:', summaryLeft, y);
      doc.text(`₹${Number(order.subtotal).toLocaleString()}`, summaryLeft, y, { align: 'right', width: summaryWidth });
      y += 18;

      if (order.discount > 0) {
        doc.fillColor('#16a34a');
        doc.text(`Coupon Discount (${order.couponCode || 'APPLIED'}):`, summaryLeft, y);
        doc.text(`- ₹${Number(order.discount).toLocaleString()}`, summaryLeft, y, { align: 'right', width: summaryWidth });
        y += 18;
        doc.fillColor('#334155');
      }

      doc.text('Shipping & Handling:', summaryLeft, y);
      doc.text(order.shipping === 0 ? 'FREE' : `₹${order.shipping}`, summaryLeft, y, { align: 'right', width: summaryWidth });
      y += 18;

      doc.text('Estimated Tax (GST/VAT):', summaryLeft, y);
      doc.text(`₹${Number(order.tax).toLocaleString()}`, summaryLeft, y, { align: 'right', width: summaryWidth });
      y += 22;

      // Grand Total Highlight
      doc.fillColor('#4338ca').rect(summaryLeft - 10, y - 4, summaryWidth + 10, 26).fill();
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(12);
      doc.text('GRAND TOTAL:', summaryLeft, y + 3);
      doc.text(`₹${Number(order.total).toLocaleString()}`, summaryLeft, y + 3, { align: 'right', width: summaryWidth });

      // Footer
      doc.fillColor('#64748b').fontSize(8).font('Helvetica');
      doc.text(
        'Thank you for shopping at Nexvia Multi-Vendor Marketplace. For customer support or warranty inquiries, contact support@nexvia-marketplace.com',
        40,
        doc.page.height - 50,
        { align: 'center', width: doc.page.width - 80 }
      );

      doc.end();
    });
  }
}

export const invoiceService = new InvoiceService();
