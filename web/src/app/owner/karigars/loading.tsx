// Shown while the karigar list loads [C]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading karigars" width="max-w-5xl" cards={['h-44', 'h-96']} />;
}
