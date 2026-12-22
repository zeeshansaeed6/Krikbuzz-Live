import { MotionConfig } from 'framer-motion';
import { DarkWipe, Odometer, Scramble, DragLift, AvatarFan, ToastStack, SwipeActions, CheckDraw, CarouselDepth, DeleteCollapse } from './interactions.jsx';

// Ten small interactions, one card each. Every card works with a mouse, a finger and the keyboard,
// and every one settles instantly when the visitor has asked their system for reduced motion.
export function Showcase() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh overflow-x-clip pb-16">
        <header className="border-b border-rule bg-paper">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
            <a href="/" className="flex items-center gap-2 font-display text-[26px] font-bold leading-none">
              <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="var(--color-leather)" /><path d="M6 9c5 3 5 11 0 14M26 9c-5 3-5 11 0 14" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.2 2.4" /></svg>
              Krikbuzz <span className="text-field">Live</span>
            </a>
            <a href="/" className="text-[14px] font-medium text-ink-2 hover:text-field">Back to the match</a>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4">
          <h1 className="pt-10 font-display text-[48px] font-bold leading-[0.95] sm:text-[72px]">Ten interactions</h1>
          <p className="mt-3 max-w-xl text-[17px] text-ink-2">The small movements the match centre is built from, each on its own card. Try them with a mouse, a finger or the keyboard.</p>
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            <DarkWipe /><Odometer /><Scramble /><DragLift /><AvatarFan />
            <ToastStack /><SwipeActions /><CheckDraw /><CarouselDepth /><DeleteCollapse />
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
