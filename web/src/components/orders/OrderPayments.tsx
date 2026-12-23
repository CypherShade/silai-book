// OrderPayments [C]
//
// Puts Maimoona's PaymentsPanel on the order detail page. A Server Component
// page can't pass a function as a prop, so this small Client Component does:
// after a payment is saved the page's data is loaded again, and the balance at
// the top and the "Mark delivered" question are up to date.

'use client';

import { useRouter } from 'next/navigation';
import PaymentsPanel from '@/components/payments/PaymentsPanel';
import type { OrderPayments as OrderPaymentsData } from '@/lib/validators/order';

export default function OrderPayments({ orderId, data }: { orderId: number; data: OrderPaymentsData }) {
  const router = useRouter();
  return <PaymentsPanel orderId={orderId} initialData={data} onChange={() => router.refresh()} />;
}
