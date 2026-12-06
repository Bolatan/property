import Link from 'next/link';
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Handshake, Mail, Phone, ShieldCheck } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Users } from '@/lib/models';

export const metadata = { title: 'Our Team | OiK Investment', description: 'Meet the teams supporting OiK Investment clients across property, advisory and agricultural opportunities.' };

export const dynamic = 'force-dynamic';

type StaffMember = { id: string; name: string; organization?: string; biography?: string; photograph?: string; email?: string; phone?: string };

// Staff are agents an administrator has marked as verified (Admin dashboard -> "Verify agent").
// Contact details appear only if the agent opted in, the same rule the public agent profile page uses.
async function loadStaff(): Promise<StaffMember[]> {
  try {
    const users = await (await Users()).find({ role: 'agent', verified: true, isActive: { $ne: false }, emailVerified: { $ne: false } }).sort({ name: 1 }).toArray();
    return users.map((user) => {
      const profile = user.agentProfile;
      const photograph = profile?.photograph && /^https:\/\//i.test(profile.photograph) ? profile.photograph : undefined;
      return { id: user.id, name: user.name, organization: profile?.agency || user.organization, biography: profile?.biography, photograph, ...(profile?.publicContact ? { email: user.email, phone: user.phone } : {}) };
    });
  } catch (error) {
    console.error('Unable to load team profiles', error);
    return [];
  }
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?';

const groups = [
  { icon: BriefcaseBusiness, title: 'Property Advisory', focus: 'Property discovery, site visits and practical guidance through the buying, selling and rental process.' },
  { icon: ShieldCheck, title: 'Client Operations', focus: 'Coordination of enquiries, documentation requests and communication with relevant project contacts.' },
  { icon: Handshake, title: 'Investment Partnerships', focus: 'Information sharing and partner coordination for real estate and agricultural investment enquiries.' },
];

export default async function TeamPage() {
  const staff = await loadStaff();
  return <div className="min-h-screen"><SiteHeader/><main><section className="bg-primary px-4 pb-20 pt-32 text-primary-foreground sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl"><p className="text-sm font-semibold uppercase tracking-widest text-accent">People behind the work</p><h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold sm:text-6xl">A team focused on informed decisions</h1><p className="mt-6 max-w-2xl text-lg leading-relaxed text-primary-foreground/75">Our work brings together property guidance, client support and investment information. Reach out and we’ll connect you with the right team for your enquiry.</p><Button asChild className="mt-8 rounded-full bg-accent"><Link href="/#contact">Contact our team <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></section>
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24"><div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-widest text-accent">How we support you</p><h2 className="mt-3 font-display text-3xl font-semibold">The right expertise for each step</h2><p className="mt-4 leading-relaxed text-muted-foreground">We avoid listing individual staff biographies until verified profile information is available. These team areas describe the support visitors can ask us about.</p></div><div className="mt-10 grid gap-6 md:grid-cols-3">{groups.map((group)=><article key={group.title} className="rounded-2xl border bg-card p-7 shadow-sm"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary"><group.icon className="h-6 w-6"/></span><h3 className="mt-5 font-display text-xl font-semibold">{group.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{group.focus}</p></article>)}</div></section>
    {staff.length > 0 && <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"><div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Our staff</p><h2 className="mt-3 font-display text-3xl font-semibold">Meet the property professionals</h2><p className="mt-4 leading-relaxed text-muted-foreground">Verified advisors and agents who can guide you through listings, site visits and enquiries.</p></div><div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{staff.map((person) => <article key={person.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><div className="relative flex aspect-[4/3] items-center justify-center bg-primary/10"><span aria-hidden="true" className="font-display text-5xl font-semibold text-primary/60">{initials(person.name)}</span>{person.photograph && <img src={person.photograph} alt={`Photo of ${person.name}`} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />}</div><div className="flex flex-1 flex-col p-6"><div className="flex items-center gap-2"><h3 className="font-display text-xl font-semibold">{person.name}</h3><BadgeCheck className="h-5 w-5 shrink-0 text-success" aria-label="Verified" /></div>{person.organization && <p className="mt-1 text-sm text-muted-foreground">{person.organization}</p>}{person.biography && <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-muted-foreground">{person.biography}</p>}{(person.phone || person.email) && <div className="mt-4 space-y-1 text-sm">{person.phone && <a href={`tel:${person.phone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2 hover:underline"><Phone className="h-4 w-4" />{person.phone}</a>}{person.email && <a href={`mailto:${person.email}`} className="flex items-center gap-2 hover:underline"><Mail className="h-4 w-4" />{person.email}</a>}</div>}<div className="mt-auto pt-5"><Button asChild variant="outline" className="rounded-full"><Link href={`/agents/${encodeURIComponent(person.id)}`}>View profile<ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div></article>)}</div></section>}
    <section className="bg-muted/40 px-4 py-16 text-center sm:px-6 lg:px-8"><h2 className="font-display text-3xl font-semibold">Looking for a property specialist?</h2><p className="mx-auto mt-3 max-w-2xl text-muted-foreground">Browse active listings and contact the responsible property professional from the property details page.</p><Button asChild className="mt-6 rounded-full"><Link href="/properties">Explore properties</Link></Button></section></main><SiteFooter/></div>;
}
