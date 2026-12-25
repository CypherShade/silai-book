// Change password: the measuring tape and coat button of the login page, and the form [A]
//
// Owner: Settings. Customer: My account.

import Image from 'next/image';
import button from '@/assets/auth/button.webp';
import tape from '@/assets/auth/tape.webp';
import ChangePasswordForm from '@/components/auth/ChangePasswordForm';

export default function PasswordPanel() {
  return (
    <section aria-labelledby="password-title" className="grid overflow-hidden rounded-3xl bg-white md:grid-cols-[1fr_1.15fr]">
      <div className="relative isolate min-h-72 md:min-h-96 overflow-hidden bg-[radial-gradient(90%_70%_at_10%_115%,#f07f2d66,transparent),linear-gradient(200deg,#8d7a9a,#6a5876_55%,#4f4159)] p-6 text-linen-light sm:p-8">
        <h2 id="password-title" className="text-3xl">
          Your account,
          <span className="block text-ember-light">sewn shut</span>
        </h2>
        <p className="mt-2 max-w-60 text-sm">A good password is like a good seam. Nobody should be able to pull it open.</p>
        <Image src={tape} alt="" sizes="560px" className="absolute top-32 -left-[12%] -z-10 w-[125%] max-w-none md:top-40 md:w-[130%]" />
        <span
          aria-hidden="true"
          className="absolute top-52 right-16 -z-10 hidden size-24 bg-[length:2400%_100%] bg-no-repeat md:block"
          style={{ backgroundImage: `url(${button.src})` }}
        />
      </div>
      <div className="p-6 sm:p-8">
        <ChangePasswordForm />
      </div>
    </section>
  );
}
