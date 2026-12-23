// Shown while the customer list loads [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading customers" width="max-w-5xl" cards={['h-44', 'h-96']} />;
}
