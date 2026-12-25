// Landing page [A]
//
// Logged-in users go straight to their own home; everyone else sees the intro.
// Its own look (plum, orange cloth, Playfair) comes from the plum, ember and
// linen colours in globals.css and from landing.module.css.
//
// Photos: Unsplash licence (free to use and change, no credit needed), kept in
// src/assets/landing. By dkoi (cloth, cut out and tinted), soltanimedia
// (owner), pinamessina (measure), silgroup (cutting), ravinepz (stitching),
// its_arunprakash (ready), shanalirajpoot (delivered), anj4li (karigar) and
// nikutm (customer).

import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import cloth from '@/assets/landing/cloth.webp';
import customer from '@/assets/landing/customer.jpg';
import cutting from '@/assets/landing/cutting.jpg';
import delivered from '@/assets/landing/delivered.jpg';
import karigar from '@/assets/landing/karigar.jpg';
import measure from '@/assets/landing/measure.jpg';
import owner from '@/assets/landing/owner.jpg';
import ready from '@/assets/landing/ready.jpg';
import stitching from '@/assets/landing/stitching.jpg';
import LandingFooter from '@/components/LandingFooter';
import OrderSeam from '@/components/orders/OrderSeam';
import { getSession } from '@/server/auth/session';
import { ROLE_HOME } from '@/lib/validators/auth';
import css from './landing.module.css';

const NAV = [
  { href: '#process', label: 'How it works' },
  { href: '#karigars', label: 'Karigars' },
  { href: '#customers', label: 'Customers' },
];

const GARMENTS = ['Shalwar kameez', 'Kurta', 'Waistcoat', 'Sherwani'];

const FACTS = [
  { title: 'Measurements', text: 'Saved for every customer and garment. Measure again and the old set stays in the history.' },
  { title: 'Due dates', text: 'A day closes when the shop is full, so nothing is promised that can’t be stitched. Even before Eid.' },
  { title: 'Payments', text: 'Advance, paid and balance on every order, and what each karigar has earned.' },
];

const STAGES: { title: string; text: string; photo: StaticImageData; alt: string; offset: string }[] = [
  { title: 'Booked', text: 'Measurements taken, due date agreed.', photo: measure, alt: 'Measuring tape, thread and scissors on silk', offset: '' },
  { title: 'Cutting', text: 'The karigar opens the naap and cuts.', photo: cutting, alt: 'Hands cutting dark cloth beside a measuring tape', offset: 'lg:mt-20' },
  { title: 'Stitching', text: 'Each piece is followed on its own.', photo: stitching, alt: 'An old sewing machine by a window', offset: 'lg:mt-8' },
  { title: 'Ready', text: 'The customer sees it’s time to collect.', photo: ready, alt: 'A finished waistcoat with embroidered flowers and copper buttons', offset: 'lg:mt-28' },
  { title: 'Delivered', text: 'Balance paid, suit handed over.', photo: delivered, alt: 'A man in a black kurta adjusting his sleeve', offset: 'lg:mt-12' },
];

const PILL =
  'inline-flex items-center justify-center gap-3 whitespace-nowrap rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-4';
const EMBER = `${PILL} bg-ember text-plum-950 hover:bg-ember-light`;

function Arrow() {
  return (
    <svg viewBox="0 0 28 10" className="h-2.5 w-7 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M0 5h26M21.5 1 26 5l-4.5 4" />
    </svg>
  );
}

function CallToAction({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`${EMBER} ${css.caps} group h-14 px-8`}>
      {children}
      <Arrow />
    </Link>
  );
}

export default async function HomePage() {
  const user = await getSession();
  if (user) redirect(ROLE_HOME[user.role]);

  return (
    <div className="overflow-x-clip bg-linen text-plum-950">
      {/* ------------------------------------------------------------ Hero */}
      <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-plum text-linen-light">
        <div className={`${css.drift} pointer-events-none absolute -z-10 max-lg:top-[28rem] max-lg:-left-[62%] max-lg:w-[165%] sm:max-lg:top-[27rem] sm:max-lg:-left-[42%] sm:max-lg:w-[125%] lg:top-1/2 lg:-left-[3%] lg:w-[60%]`}>
          {/* Phones: turned, so the ends of the cloth run off the screen */}
          <div className="max-lg:-mt-[45%] max-lg:rotate-[38deg] lg:-translate-y-[56%]">
            <Image src={cloth} alt="" priority sizes="(min-width: 1024px) 60vw, 118vw" className={`${css.cloth} h-auto w-full`} />
          </div>
        </div>

        <header className="flex items-center justify-between gap-6 px-5 py-6 sm:px-10 lg:px-14 lg:py-8">
          <Link href="/" className={`${css.wordmark} text-3xl focus-visible:outline-linen-light`}>
            SilaiBook
          </Link>
          {/* On the plain side of the hero, clear of the cloth */}
          <div className={`${css.caps} flex items-center justify-between lg:w-[43%]`}>
            <nav aria-label="On this page" className="hidden gap-8 xl:flex">
              {NAV.map((l) => (
                <a key={l.href} href={l.href} className="decoration-ember decoration-2 underline-offset-8 hover:underline focus-visible:outline-linen-light">
                  {l.label}
                </a>
              ))}
            </nav>
            <Link href="/login" className={`${EMBER} ml-auto h-11 px-6 focus-visible:outline-linen-light`}>
              Log in
            </Link>
          </div>
        </header>

        <div className="flex flex-1 px-5 pt-10 pb-[72vw] sm:px-10 sm:pb-[52vw] lg:items-center lg:justify-end lg:px-14 lg:pt-2 lg:pb-[clamp(2rem,12svh,8rem)]">
          <div className={`${css.rise} lg:w-[43%]`}>
            <h1 className={`${css.display} text-[clamp(3rem,14.5vw,6.5rem)] whitespace-nowrap lg:text-[clamp(3.25rem,min(7vw,15svh),9rem)]`}>
              Cut to fit.
              <br />
              Ready on time.
            </h1>
            <p className="mt-7 max-w-sm text-lg leading-relaxed text-linen">
              Measurements, orders and due dates for your tailor shop, kept in one book.
            </p>
            <div className="mt-9">
              <CallToAction href="/register">Create your account</CallToAction>
            </div>
          </div>
        </div>

        {/* Pinned to the corner, so it never makes the hero taller than the screen */}
        <ul className={`${css.caps} absolute right-14 bottom-10 hidden space-y-3 text-linen before:mb-6 before:block before:h-px before:w-9 before:bg-linen xl:[@media(min-height:40rem)]:block`}>
          {GARMENTS.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </div>

      <main>
        {/* -------------------------------------------------------- Shops */}
        <section id="shop" className="mx-auto grid max-w-[90rem] scroll-mt-8 gap-12 px-5 py-24 sm:px-10 lg:grid-cols-12 lg:gap-8 lg:px-14 lg:py-40">
          <div className="lg:col-span-5">
            <Image
              src={owner}
              alt="A dressmaker with a measuring tape around her neck, marking cloth on her table"
              sizes="(min-width: 1024px) 40vw, 100vw"
              className={`${css.uncover} aspect-[4/5] w-full object-cover`}
            />
          </div>
          <div className="lg:col-span-6 lg:col-start-7 lg:self-end">
            <h2 className={`${css.display} text-5xl sm:text-6xl lg:text-[clamp(3.5rem,5.5vw,6rem)]`}>The naap register, without the paper</h2>
            <dl className="mt-12 lg:mt-16">
              {FACTS.map((f) => (
                <div key={f.title} className="grid gap-2 border-t border-plum-950/25 py-6 sm:grid-cols-[11rem_1fr] sm:gap-6">
                  <dt className={`${css.wordmark} text-2xl`}>{f.title}</dt>
                  <dd className="max-w-md leading-relaxed text-plum-800">{f.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ------------------------------------------------------ Process */}
        <section id="process" className="scroll-mt-8 pb-24 lg:pb-40">
          <div className="mx-auto max-w-[90rem]">
            <h2 className={`${css.display} max-w-4xl px-5 text-5xl sm:px-10 sm:text-6xl lg:px-14 lg:text-[clamp(3.5rem,5.5vw,6rem)]`}>
              Five steps from cloth to customer
            </h2>
            <ol className="mt-12 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:scroll-px-10 sm:px-10 lg:mt-20 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:px-14">
              {STAGES.map((s) => (
                <li key={s.title} className={`w-[68vw] shrink-0 snap-start sm:w-72 lg:w-auto ${s.offset}`}>
                  <Image
                    src={s.photo}
                    alt={s.alt}
                    sizes="(min-width: 1024px) 19vw, 68vw"
                    className={`${css.uncover} aspect-[3/4] w-full object-cover`}
                  />
                  <h3 className={`${css.wordmark} mt-5 text-2xl`}>{s.title}</h3>
                  <p className="mt-1 text-plum-800">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ----------------------------------------------------- Karigars */}
        <section id="karigars" className="relative isolate scroll-mt-0 bg-plum text-linen-light lg:flex lg:min-h-[52rem] lg:items-end">
          <Image
            src={karigar}
            alt="A tailor in a red shirt behind his counter, a measuring tape around his neck"
            sizes="100vw"
            className="aspect-[4/3] w-full object-cover object-[45%_50%] lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto lg:h-full"
          />
          <div className="bg-plum px-5 py-14 sm:px-10 lg:ml-auto lg:w-[38rem] lg:px-14 lg:py-16">
            <h2 className={`${css.display} text-5xl sm:text-6xl`}>The karigar knows what to stitch next</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-linen">
              Every piece opens on the phone with its measurements, design photos and due date. One tap marks it ready, and the
              pay for each delivered piece is counted.
            </p>
          </div>
        </section>

        {/* ---------------------------------------------------- Customers */}
        <section id="customers" className="mx-auto grid max-w-[90rem] scroll-mt-8 items-center gap-14 px-5 py-24 sm:px-10 lg:grid-cols-12 lg:gap-8 lg:px-14 lg:py-40">
          <div className="lg:col-span-5">
            <h2 className={`${css.display} text-5xl sm:text-6xl lg:text-[clamp(3.5rem,5.5vw,6rem)]`}>“Is my suit ready?”</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-plum-800">
              Customers log in and see for themselves. The slip has a QR code too, so a scan shows how far the order is and what is
              left to pay.
            </p>
            <div className="mt-9">
              <CallToAction href="/login">See your orders</CallToAction>
            </div>
          </div>
          <div className="relative lg:col-span-6 lg:col-start-7">
            <Image
              src={customer}
              alt="A woman in a white embroidered kurta"
              sizes="(min-width: 1024px) 48vw, 100vw"
              className={`${css.uncover} aspect-[4/5] w-full object-cover`}
            />
            {/* An example order, drawn with the same progress seam as the app */}
            <figure className="relative mx-3 -mt-24 bg-linen-light p-5 text-plum-950 sm:mx-0 sm:p-7 lg:absolute lg:bottom-12 lg:-left-28 lg:mt-0 lg:w-[30rem]">
              <figcaption className="mb-5 flex items-baseline justify-between gap-4">
                <span className={`${css.wordmark} text-2xl`}>White kurta</span>
                <span className="text-sm text-plum-800">Example, due Friday</span>
              </figcaption>
              <OrderSeam status="stitching" />
            </figure>
          </div>
        </section>
      </main>

      {/* ---------------------------------------------------------- Closing */}
      <section aria-label="Get started" className="relative isolate overflow-hidden bg-plum text-linen-light">
        <div className="pointer-events-none absolute -z-10 max-lg:top-[24rem] max-lg:-right-[62%] max-lg:w-[165%] sm:max-lg:top-[20rem] sm:max-lg:-right-[42%] sm:max-lg:w-[125%] lg:-top-[60%] lg:-right-[4%] lg:w-[50%]">
          <Image
            src={cloth}
            alt=""
            sizes="(min-width: 1024px) 50vw, 165vw"
            className="h-auto w-full -scale-x-100 max-lg:-mt-[45%] max-lg:rotate-[-38deg]"
          />
        </div>
        <div className="mx-auto flex min-h-[42rem] max-w-[90rem] flex-col lg:justify-center px-5 py-16 sm:px-10 lg:px-14 lg:py-24">
          <div className="lg:max-w-[52%]">
            <h2 className={`${css.display} text-6xl lg:text-[clamp(4rem,6.5vw,7.5rem)]`}>Your measurements, already waiting</h2>
            <div className="mt-10">
              <CallToAction href="/register">Create your account</CallToAction>
            </div>
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}
