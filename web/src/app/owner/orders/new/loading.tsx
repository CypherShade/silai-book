// Shown while the New order form loads [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading the order form" width="max-w-7xl" cards={['h-40', 'h-60', 'h-40']} />;
}
