'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Building2, Menu, Phone, UserCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const links = [
  { href: '/properties', label: 'Properties' },
  { href: '/oil-palm-investment', label: 'Oil Palm Investment' },
  { href: '/team', label: 'Our Team' },
  { href: '/blog', label: 'Blog' },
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
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled ? 'bg-background/95 shadow-sm backdrop-blur border-b border-border' : 'bg-transparent text-white'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 font-semibold"><span className={`flex h-9 w-9 items-center justify-center rounded-lg ${scrolled ? 'bg-primary text-primary-foreground' : 'bg-white/15'}`}><Building2 className="h-5 w-5" /></span><span className="font-display text-lg">OiK Investment</span></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 xl:flex">{links.map((link) => <Link key={link.href} href={link.href} className="text-sm font-medium opacity-90 transition hover:opacity-100 hover:text-accent">{link.label}</Link>)}</nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" className="rounded-full"><Link href="/account"><UserCircle className="mr-2 h-4 w-4" />Account</Link></Button>
          <Button asChild className={`rounded-full px-5 ${scrolled ? 'bg-primary' : 'bg-accent hover:bg-accent/90'}`}><a href="https://wa.me/2340000000000" target="_blank" rel="noreferrer"><Phone className="mr-2 h-4 w-4" />Talk to Us</a></Button>
        </div>
        <button className="p-2 xl:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
      </div>
      {open && <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t bg-background px-4 pb-6 pt-3 text-foreground xl:hidden">
        {links.map((link) => <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="block py-3 text-base font-medium">{link.label}</Link>)}
        <Link href="/account" onClick={() => setOpen(false)} className="block py-3 text-base font-medium">Account / Dashboard</Link>
        <Button asChild className="mt-3 w-full rounded-full bg-accent"><a href="https://wa.me/2340000000000" target="_blank" rel="noreferrer">Talk to Us</a></Button>
      </div>}
    </header>
  );
}
