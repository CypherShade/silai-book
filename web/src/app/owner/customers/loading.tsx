// Shown while the customer list loads [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading customers" width="max-w-7xl" cards={['h-20', 'h-96']} />;
}
