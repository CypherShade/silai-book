// Shown while one order's page loads [C]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading the order" width="max-w-6xl" cards={['h-96', 'h-64']} />;
}
