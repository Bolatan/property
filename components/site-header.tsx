'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Menu, Phone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const links = [
  { href: '/properties', label: 'Properties' },
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/#locations', label: 'Locations' },
  { href: '/#about', label: 'About' },
  { href: '/#contact', label: 'Contact' },
];

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-background/95 shadow-sm backdrop-blur border-b border-border'
          : 'bg-transparent text-white'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
              scrolled ? 'bg-primary text-primary-foreground' : 'bg-white/15 backdrop-blur'
            }`}
          >
            <Building2 className="h-5 w-5" />
          </span>
          <span className="font-display text-xl tracking-tight">
            OiK <span className="text-accent">Investment</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-sm font-medium opacity-90 transition hover:opacity-100 hover:text-accent"
            >
              {l.label}
            </Link>
          ))}
          <Button
            asChild
            className={`rounded-full px-5 ${
              scrolled ? 'bg-primary' : 'bg-accent hover:bg-accent/90'
            }`}
          >
            <a href="https://wa.me/2340000000000" target="_blank" rel="noreferrer">
              <Phone className="mr-2 h-4 w-4" /> Talk to Us
            </a>
          </Button>
        </nav>

        <button
          className="lg:hidden p-2"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div
          className={`lg:hidden border-t px-4 pb-6 pt-3 ${
            scrolled || open ? 'bg-background text-foreground' : 'bg-black/60 text-white backdrop-blur'
          }`}
        >
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block py-3 text-base font-medium"
            >
              {l.label}
            </Link>
          ))}
          <Button className="mt-3 w-full rounded-full bg-accent">
            <a href="https://wa.me/2340000000000" target="_blank" rel="noreferrer">
              Talk to Us
            </a>
          </Button>
        </div>
      )}
    </header>
  );
}
