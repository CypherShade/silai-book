// A coat button rolling along a measuring tape (login and register pages)
//
// The tape is one rendered picture. The button is a strip of 24 rendered
// frames, a quarter turn in all: with four holes that is a full loop. A small
// simulation rolls it down the tape until it rests in the dip, then stops
// drawing. Clicking the button gives it a push. With reduced motion it is
// simply there, at rest.
'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import button from '@/assets/auth/button.webp';
import tape from '@/assets/auth/tape.webp';

/** Height of the tape's front edge at x = -0.1, -0.08, ... 1.1. Everything is in widths of the picture. */
const EDGE = [0.1688, 0.1677, 0.1667, 0.1659, 0.1653, 0.165, 0.1651, 0.166, 0.1681, 0.1716, 0.1771, 0.185, 0.1955, 0.2083, 0.2231, 0.2396, 0.2574, 0.2761, 0.2955, 0.315, 0.3344, 0.3532, 0.371, 0.3874, 0.402, 0.4142, 0.4237, 0.43, 0.4329, 0.4324, 0.4289, 0.4225, 0.4137, 0.4027, 0.3897, 0.375, 0.3589, 0.3419, 0.3244, 0.3068, 0.2896, 0.2733, 0.2582, 0.245, 0.2339, 0.2248, 0.2177, 0.2123, 0.2085, 0.2061, 0.205, 0.205, 0.2061, 0.2082, 0.2112, 0.215, 0.2196, 0.2249, 0.2307, 0.2369, 0.2434];
const X0 = -0.1;
const STEP = 0.02;

const RADIUS = 0.066;
const FRAMES = 24;
/** The button's radius inside one square frame. */
const RADIUS_IN_FRAME = 0.415;
const SIZE = RADIUS / RADIUS_IN_FRAME;

const GRAVITY = 0.7;
const FRICTION = 1.2;
const REST = 0.466;

function edge(x: number): { y: number; slope: number } {
  const i = Math.min(EDGE.length - 3, Math.max(1, Math.floor((x - X0) / STEP)));
  const t = (x - X0) / STEP - i;
  const [a, b, c, d] = [EDGE[i - 1]!, EDGE[i]!, EDGE[i + 1]!, EDGE[i + 2]!];
  // Catmull-Rom, so the slope has no steps
  const y = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const slope = (0.5 * (c - a + t * (2 * (2 * a - 5 * b + 4 * c - d) + 3 * t * (3 * (b - c) + d - a)))) / STEP;
  return { y, slope };
}

export default function RollingButton({ className = '' }: { className?: string }) {
  const ball = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const push = useRef<(from: number) => void>(() => {});

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let x = still ? REST : 1.03;
    let v = still ? 0 : -0.42;
    let rolled = 0;
    let last = 0;
    let request = 0;

    function draw() {
      if (!ball.current || !shadow.current) return;
      const { y, slope } = edge(x);
      const n = Math.hypot(1, slope);
      const cx = x + (slope / n) * RADIUS;
      const cy = y - RADIUS / n;
      const quarter = (((-rolled / RADIUS / (Math.PI / 2)) % 1) + 1) % 1;
      const frame = Math.floor(quarter * FRAMES) % FRAMES;
      ball.current.style.transform = `translate(${(cx - SIZE / 2) * 100}cqw, ${(cy - SIZE / 2) * 100}cqw)`;
      ball.current.style.backgroundPosition = `${(frame / (FRAMES - 1)) * 100}% 0`;
      ball.current.style.opacity = '1';
      shadow.current.style.transform = `translate(${x * 100}cqw, ${y * 100}cqw) rotate(${Math.atan(slope)}rad) translate(-50%, -115%)`;
      shadow.current.style.opacity = '1';
    }

    function tick(now: number) {
      // Never more than 1/30 s at once, so a paused tab does not jump.
      const dt = Math.min(1 / 30, (now - (last || now)) / 1000);
      last = now;
      const { slope } = edge(x);
      const n = Math.hypot(1, slope);
      v += ((GRAVITY * slope) / n - FRICTION * v) * dt;
      x += (v / n) * dt;
      if (x < 0.06 && v < 0) v = -v * 0.4;
      rolled += v * dt;
      draw();
      const resting = Math.abs(v) < 0.003 && Math.abs(slope) < 0.02;
      request = resting ? 0 : requestAnimationFrame(tick);
    }

    push.current = (from) => {
      if (still) return;
      v += from < 0 ? 0.42 : -0.42;
      last = 0;
      if (!request) request = requestAnimationFrame(tick);
    };

    draw();
    if (!still) request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, []);

  return (
    <div className={`[container-type:inline-size] ${className}`}>
      <div className="relative">
        <Image src={tape} alt="" priority sizes="(min-width: 1024px) 70vw, 112vw" className="h-auto w-full" />
        <span
          ref={shadow}
          aria-hidden="true"
          className="absolute top-0 left-0 h-[1.6cqw] w-[9cqw] rounded-full bg-[#4a1d05] opacity-0 blur-[0.7cqw]"
        />
        {/* Only a toy, so it is kept out of the way of keyboards and screen readers. */}
        <span
          ref={ball}
          aria-hidden="true"
          onPointerDown={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            push.current(e.clientX - (box.left + box.width / 2));
          }}
          className="absolute top-0 left-0 aspect-square cursor-pointer rounded-full bg-no-repeat opacity-0 brightness-110 will-change-transform"
          style={{ width: `${SIZE * 100}cqw`, backgroundImage: `url(${button.src})`, backgroundSize: `${FRAMES * 100}% 100%` }}
        />
      </div>
    </div>
  );
}
