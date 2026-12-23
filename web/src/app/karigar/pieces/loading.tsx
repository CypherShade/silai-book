// Shown while "My pieces" loads [C]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading your pieces" width="max-w-3xl" cards={['h-72', 'h-72']} />;
}
