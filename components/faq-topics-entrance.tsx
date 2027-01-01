'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

// Animate once when the Topics card first becomes visible, not while it is
// still below the hero. Content remains usable without motion or JavaScript.
export default function FaqTopicsEntrance({ children }: { children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const element = card.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setEntered(true);
      }
    }, { threshold: 0.15 });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="lg:sticky lg:top-24">
      <div ref={card} className={entered ? 'faq-topics-bounce-in' : undefined}>
        {children}
      </div>
    </div>
  );
}
