// 404 page [A]

import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-semibold text-teal-700">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-gray-900">Page not found</h1>
      <p className="mt-2 text-gray-600">The page you are looking for doesn’t exist or has moved.</p>
      <Link href="/" className="mt-6 text-sm font-medium text-teal-700 hover:underline">
        ← Back to home
      </Link>
    </main>
  );
}
