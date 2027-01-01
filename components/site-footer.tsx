import Link from 'next/link';
import Image from 'next/image';
import { Mail, MapPin, Phone } from 'lucide-react';
import { COMPANY_CONTACT } from '@/lib/company-contact';
import { COMPANY_ABOUT_LINKS } from '@/lib/company-navigation';

export default function SiteFooter() {
  return (
    <footer className="oik-footer border-t border-border bg-brand-surface text-brand-foreground">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_0.8fr_1.2fr]">
          <div>
            <Link href="/" className="inline-flex max-w-full rounded-sm bg-white p-2" aria-label="OiK Investment Limited home">
              <Image src="/oik-logo.png" alt="OiK Investment Limited" width={720} height={367} className="h-auto w-full max-w-[175px] object-contain" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">A trusted partner on your journey to land ownership, home acquisition, wealth creation and real estate development — across Nigeria and beyond.</p>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-accent">Explore</h3>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li><Link className="transition hover:text-accent" href="/properties">All Properties</Link></li>
              <li><Link className="transition hover:text-accent" href="/oil-palm-investment">Oil Palm Investment</Link></li>
              <li><Link className="transition hover:text-accent" href="/team">Our Team</Link></li>
              <li><Link className="transition hover:text-accent" href="/blog">Blog &amp; Insights</Link></li>
              <li><Link className="transition hover:text-accent" href="/#locations">Locations &amp; Pricing</Link></li>
              <li><Link className="transition hover:text-accent" href="/#how-it-works">How It Works</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-accent">Company</h3>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li><Link className="transition hover:text-accent" href="/#about">About OiK</Link></li>
              {COMPANY_ABOUT_LINKS.map((link) => (
                <li key={link.href}><Link className="transition hover:text-accent" href={link.href}>{link.label}</Link></li>
              ))}
              <li><Link className="transition hover:text-accent" href="/#contact">Contact</Link></li>
              <li><Link className="transition hover:text-accent" href="/account">Account</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-accent">Contact</h3>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><a href={COMPANY_CONTACT.mapsHref} target="_blank" rel="noopener noreferrer" className="transition hover:text-accent hover:underline">{COMPANY_CONTACT.address}</a></li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-accent" /><a className="transition hover:text-accent" href={COMPANY_CONTACT.telephoneHref}>{COMPANY_CONTACT.phone}</a></li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-accent" /><a className="break-all transition hover:text-accent" href={COMPANY_CONTACT.emailHref}>{COMPANY_CONTACT.email}</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-xs text-muted-foreground sm:flex-row"><p>© {new Date().getFullYear()} OiK Investment Limited. All rights reserved.</p><p>Turning Properties into Possibilities.</p></div>
      </div>
    </footer>
  );
}
