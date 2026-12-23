// Shown while My orders loads [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading your orders" width="max-w-3xl" cards={['h-40', 'h-40', 'h-40']} />;
}
