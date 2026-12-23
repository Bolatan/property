'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Phone, UserCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COMPANY_CONTACT } from '@/lib/company-contact';
import PropertyCategoryMenu from '@/components/property-category-menu';
import type { CategoryLocations } from '@/lib/property-discovery';

const aboutSublinks = [
  { href: '/team', label: 'Our Team' },
  { href: '/#contact', label: 'Contact' },
];

const links = [
  { href: '/oil-palm-investment', label: 'Oil Palm Investment' },
  { href: '/blog', label: 'Blog' },
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/#locations', label: 'Locations' },
];

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [propertiesHover, setPropertiesHover] = useState(false);
  const [propertiesPinned, setPropertiesPinned] = useState(false);
  const propertiesOpen = propertiesHover || propertiesPinned;
  const [mobilePropertiesOpen, setMobilePropertiesOpen] = useState(false);
  const [locations, setLocations] = useState<CategoryLocations | null>(null);
  const [locationsFailed, setLocationsFailed] = useState(false);
  const locationsMenuOpen = propertiesOpen || (open && mobilePropertiesOpen);
  useEffect(() => {
    if (!locationsMenuOpen) return;
    const controller = new AbortController();
    setLocationsFailed(false);
    fetch('/api/properties/locations', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load locations');
        const result = await response.json();
        if (!controller.signal.aborted) setLocations(result.locations);
      })
      .catch(() => { if (!controller.signal.aborted) setLocationsFailed(true); });
    return () => controller.abort();
  }, [locationsMenuOpen]);
  const propertiesRef = useRef<HTMLDivElement>(null);
  const propertiesToggleRef = useRef<HTMLButtonElement>(null);
  const closeMobile = () => { setOpen(false); setMobilePropertiesOpen(false); };
  useEffect(() => {
    if (!propertiesOpen) return;
    const outside = (event: PointerEvent) => {
      if (!propertiesRef.current?.contains(event.target as Node)) { setPropertiesHover(false); setPropertiesPinned(false); }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const focusWasInside = propertiesRef.current?.contains(document.activeElement);
      setPropertiesHover(false); setPropertiesPinned(false);
      if (focusWasInside) propertiesToggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [propertiesOpen]);
  // Hover opens the About menu temporarily; a click pins it open so the click can't cancel the hover.
  const [aboutHover, setAboutHover] = useState(false);
  const [aboutPinned, setAboutPinned] = useState(false);
  const aboutOpen = aboutHover || aboutPinned;
  const aboutRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!aboutOpen) return;
    const closeIfOutside = (event: MouseEvent | TouchEvent) => { if (aboutRef.current && !aboutRef.current.contains(event.target as Node)) setAboutPinned(false); };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setAboutPinned(false); setAboutHover(false); } };
    document.addEventListener('mousedown', closeIfOutside);
    document.addEventListener('touchstart', closeIfOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('mousedown', closeIfOutside); document.removeEventListener('touchstart', closeIfOutside); document.removeEventListener('keydown', closeOnEscape); };
  }, [aboutOpen]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 text-foreground transition-[background-color,border-color,box-shadow] duration-500 motion-reduce:transition-none ${scrolled ? 'bg-background/95 border-b border-border backdrop-blur-xl' : 'bg-background/90 border-b border-transparent backdrop-blur-md'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center px-1" aria-label="OiK Investment Limited home">
          <svg viewBox="0 0 800 408" role="img" aria-label="OiK Investment Limited" className="h-12 w-auto sm:h-14" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <filter id="oik-nav-remove-white" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
                <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -5 -5 -5 0 14.7" />
              </filter>
              <clipPath id="oik-nav-emblem-interior">
                <ellipse cx="211" cy="204" rx="153" ry="148" />
              </clipPath>
            </defs>
            <image href="/oik-logo.jpg" width="800" height="408" filter="url(#oik-nav-remove-white)" />
            {/* Preserve the original white house and window inside the green emblem. */}
            <image href="/oik-logo.jpg" width="800" height="408" clipPath="url(#oik-nav-emblem-interior)" />
          </svg>
        </Link>
        <nav aria-label="Main navigation" className="ml-auto hidden items-center gap-4 xl:flex 2xl:gap-6">
          <div
            ref={propertiesRef}
            className="relative"
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPropertiesHover(true); }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse' && !propertiesRef.current?.contains(document.activeElement)) setPropertiesHover(false);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) { setPropertiesHover(false); setPropertiesPinned(false); }
            }}
          >
            <div className="flex items-center gap-1">
              <Link href="/properties" onClick={() => { setPropertiesHover(false); setPropertiesPinned(false); }} className="motion-nav-link text-sm font-medium text-foreground transition hover:text-accent">Properties</Link>
              <button
                ref={propertiesToggleRef}
                type="button"
                aria-label="Properties submenu"
                aria-expanded={propertiesOpen}
                aria-controls="desktop-property-categories"
                onClick={() => { if (propertiesPinned) { setPropertiesPinned(false); setPropertiesHover(false); } else setPropertiesPinned(true); }}
                className="flex items-center rounded p-1 text-foreground transition hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${propertiesOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div id="desktop-property-categories" hidden={!propertiesOpen} className="absolute left-0 top-full w-44 pt-2 motion-menu">
              {propertiesOpen && <PropertyCategoryMenu id="desktop-locations" desktop locations={locations} failed={locationsFailed} onNavigate={() => { setPropertiesHover(false); setPropertiesPinned(false); }} />}
            </div>
          </div>
          {links.map((link) => <Link key={link.href} href={link.href} className="motion-nav-link text-sm font-medium text-foreground transition hover:text-accent">{link.label}</Link>)}
          <div
            ref={aboutRef}
            className="relative"
            onMouseEnter={() => setAboutHover(true)}
            onMouseLeave={() => setAboutHover(false)}
          >
            <div className="flex items-center gap-1">
              <Link
                href="/#about"
                className="motion-nav-link text-sm font-medium text-foreground transition hover:text-accent"
              >
                About
              </Link>
              <button
                type="button"
                className="flex items-center text-foreground transition hover:text-accent"
                aria-expanded={aboutOpen}
                aria-haspopup="menu"
                aria-label="About submenu"
                onClick={() => setAboutPinned((v) => !v)}
              >
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${aboutOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {aboutOpen && (
              <div role="menu" className="absolute left-0 top-full w-44 pt-2 motion-menu">
                <div className="overflow-hidden rounded-sm border border-border bg-card py-1 shadow-lg">
                  {aboutSublinks.map((sub) => (
                    <Link key={sub.href} href={sub.href} role="menuitem" onClick={() => { setAboutHover(false); setAboutPinned(false); }} className="block px-4 py-2.5 text-sm text-foreground transition hover:bg-muted hover:text-accent">{sub.label}</Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </nav>
        <div className="ml-3 hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" className="rounded-sm"><Link href="/account"><UserCircle className="mr-2 h-4 w-4" />Account</Link></Button>
          <Button asChild className="rounded-sm border border-primary bg-primary px-4 hover:bg-primary/90"><a href={COMPANY_CONTACT.whatsappHref} target="_blank" rel="noreferrer"><Phone className="mr-2 h-4 w-4" />Talk to Us</a></Button>
        </div>
        <button className="p-2 xl:hidden" onClick={() => { if (open) closeMobile(); else setOpen(true); }} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
      </div>
      {open && <div className="motion-menu max-h-[calc(100vh-4rem)] overflow-y-auto border-t bg-background px-4 pb-6 pt-3 text-foreground xl:hidden">
        <div className="flex items-center justify-between">
          <Link href="/properties" onClick={closeMobile} className="flex-1 py-3 text-base font-medium">Properties</Link>
          <button type="button" onClick={() => setMobilePropertiesOpen(value => !value)} aria-expanded={mobilePropertiesOpen} aria-controls="mobile-property-categories" aria-label="Properties submenu" className="rounded p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ChevronDown aria-hidden="true" className={`h-5 w-5 transition-transform ${mobilePropertiesOpen ? 'rotate-180' : ''}`} /></button>
        </div>
        <div id="mobile-property-categories" hidden={!mobilePropertiesOpen}>
          {mobilePropertiesOpen && <PropertyCategoryMenu id="mobile-locations" locations={locations} failed={locationsFailed} onNavigate={closeMobile} />}
        </div>
        {links.map((link) => <Link key={link.href} href={link.href} onClick={closeMobile} className="block py-3 text-base font-medium">{link.label}</Link>)}
        <Link href="/#about" onClick={closeMobile} className="block py-3 text-base font-medium">About</Link>
        {aboutSublinks.map((sub) => <Link key={sub.href} href={sub.href} onClick={closeMobile} className="block py-2 pl-3 text-base font-medium text-muted-foreground">{sub.label}</Link>)}
        <Link href="/account" onClick={closeMobile} className="block py-3 text-base font-medium">Account / Dashboard</Link>
        <Button asChild className="mt-3 w-full rounded-sm bg-primary"><a href={COMPANY_CONTACT.whatsappHref} target="_blank" rel="noreferrer">Talk to Us</a></Button>
      </div>}
    </header>
  );
}
