// Shown while one customer's page loads [B]

import PageSkeleton from '@/components/loading/PageSkeleton';

export default function Loading() {
  return <PageSkeleton label="Loading customer" width="max-w-5xl" stats={3} cards={['h-40', 'h-64', 'h-64']} />;
}
