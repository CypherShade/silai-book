// 404 page [A]

import Link from 'next/link';
import { buttonClass } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <Icon name="scissors" className="size-12 text-tape-500" />
      <h1 className="mt-4 text-3xl font-semibold text-gray-900">Page not found</h1>
      <p className="mt-2 text-gray-600">The page you are looking for doesn’t exist or has moved.</p>
      <Link href="/" className={`${buttonClass()} mt-6`}>
        Go home
      </Link>
    </main>
  );
}
