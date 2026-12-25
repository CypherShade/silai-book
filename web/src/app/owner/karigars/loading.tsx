// Shown while the karigar list loads [C]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading karigars" width="max-w-7xl" cards={['h-20', 'h-96']} />;
}
