// Shown while the board page loads [C]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading the board" width="max-w-6xl" cards={['h-24', 'h-96']} />;
}
