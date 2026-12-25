// Shown while the reports load [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading reports" width="max-w-7xl" stats={4} cards={['h-96', 'h-96', 'h-64']} />;
}
