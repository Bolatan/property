'use client';

import { ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function BackToTopButton() {
  const scrollToTop = () => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, behavior });
  };

  return (
    <Button
      aria-label="Back to top"
      className="animate-back-to-top fixed bottom-6 right-6 z-40 h-12 w-12 rounded-full shadow-lg sm:bottom-8 sm:right-8"
      onClick={scrollToTop}
      size="icon"
      title="Back to top"
    >
      <ArrowUp aria-hidden="true" className="h-5 w-5" />
    </Button>
  );
}
