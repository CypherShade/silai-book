// Global error boundary [A]
//
// Shown when a page throws while rendering. The real error is in the server
// logs; the user only sees the digest so they can report it.
'use client';

import { useEffect } from 'react';
import Button from '@/components/ui/Button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold text-gray-900">Something went wrong</h1>
      <p className="mt-2 text-gray-600">Please try again. If it keeps happening, tell the shop owner.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-gray-400">Ref: {error.digest}</p>}
      <div className="mt-6 flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="secondary" onClick={() => (window.location.href = '/')}>
          Go home
        </Button>
      </div>
    </main>
  );
}
