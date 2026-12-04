// Display formatting shared by Server and Client Components [A]

/** '2026-12-18' -> 'Fri, 18 Dec 2026' without time-zone shifts. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** 12500 -> 'Rs 12,500' */
export function formatRs(amount: number): string {
  return `Rs ${amount.toLocaleString('en-PK')}`;
}

const STATUS_LABELS: Record<string, string> = {
  booked: 'Booked',
  cutting: 'Cutting',
  stitching: 'Stitching',
  ready: 'Ready',
  alteration_requested: 'Alteration',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/** 'alteration_requested' -> 'Alteration' */
export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}
