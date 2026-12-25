// The due date box of the order page [C]
//
//   <OrderDue status={order.status} dueDate={order.dueDate} today={shopToday()} />

import { dueInfo } from '@/lib/dueInfo';
import { formatDate, statusLabel } from '@/lib/format';
import { daysBetween } from '@/lib/validators/order';

export default function OrderDue({ status, dueDate, today }: { status: string; dueDate: string; today: string }) {
  const finished = ['ready', 'delivered', 'cancelled'].includes(status);
  const left = daysBetween(today, dueDate);
  const late = !finished && left < 0;
  const title = finished ? statusLabel(status) : left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} left` : dueInfo(dueDate, today).title;
  const look = late ? 'bg-blush text-red-900' : finished ? 'bg-thread-100 text-thread-800' : left === 0 ? 'bg-apricot text-tape-800' : 'bg-lilac text-brand-900';

  return (
    <section aria-label="Due date" className={`flex flex-col justify-between gap-3 rounded-3xl p-5 ${look}`}>
      <div>
        <p className="text-xs font-bold">Due date</p>
        <p className="font-display text-3xl leading-tight">{title}</p>
      </div>
      <p className="text-sm font-semibold">
        {left < 0 ? 'Was due' : 'Due'} {formatDate(dueDate)}
      </p>
    </section>
  );
}
