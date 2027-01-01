import Link from 'next/link';
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Handshake, Linkedin, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Users } from '@/lib/models';
import { cms } from '@/lib/cms';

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

type Profile = { key: string; name: string; subtitle?: string; bio?: string; photo?: string; photoCompact?: boolean; photoCompactZoom?: boolean; photoPaddedBottom?: boolean; staffPortrait?: boolean; email?: string; phone?: string; linkedin?: string; verified?: boolean; placeholder?: boolean; profileHref?: string };

// Only https images or site-relative paths (e.g. /staff/ada.jpg) are rendered; anything else is ignored.
const safePhoto = (url?: string) => (url && (/^https:\/\//i.test(url) || /^\/(?!\/)[\w./-]+$/.test(url)) ? url : undefined);
const safeLink = (url?: string) => (url && /^https:\/\//i.test(url) ? url : undefined);

// Compact portraits share the bottom edge of the centered, padded 3:2 reference photo
// (Wisdom) within the 4:3 frame, at both mobile and desktop padding sizes.
// The padded-bottom layout uses the 12px/16px inset of the vertical reference (Mayowa),
// with a 15.5% width increase over the standard padded portrait.
function ProfileCard({ person }: { person: Profile }) {
  const photo = safePhoto(person.photo);
  const linkedin = safeLink(person.linkedin);
  const compactSize = person.photoCompactZoom ? '-left-[20.5%] h-[128%] w-[141%]' : '-left-[14%] h-[116%] w-[128%]';
  return <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><div className={`relative flex aspect-[4/3] w-full shrink-0 items-center justify-center overflow-hidden ${person.staffPortrait ? 'bg-[#bbbbbb]' : 'bg-primary/10'}`}>{photo ? <img src={photo} alt={`Photo of ${person.name}`} loading="lazy" referrerPolicy="no-referrer" className={`absolute block object-contain ${person.staffPortrait ? 'bg-[#bbbbbb]' : 'bg-card'} ${person.photoCompact ? `bottom-[max(0.75rem,calc(5.5556%_+_0.5rem))] sm:bottom-[max(1rem,calc(5.5556%_+_0.6666667rem))] ${compactSize} max-w-none object-bottom p-0` : person.photoPaddedBottom ? 'bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 h-full w-[calc(115.5%_-_1.7325rem)] sm:w-[calc(115.5%_-_2.31rem)] max-w-none object-bottom p-0' : 'inset-0 h-full w-full object-center p-3 sm:p-4'}`} /> : person.placeholder ? <User aria-hidden="true" className="h-16 w-16 text-primary/40" /> : <span aria-hidden="true" className="font-display text-5xl font-semibold text-primary/60">{initials(person.name)}</span>}</div><div className="flex flex-1 flex-col p-6"><div className="flex items-center gap-2"><h3 className="font-display text-xl font-semibold">{person.name}</h3>{person.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-success" aria-label="Verified" />}</div>{person.subtitle && <p className="mt-1 text-sm font-medium text-accent">{person.subtitle}</p>}{person.bio && <p className="mt-3 line-clamp-5 text-sm leading-relaxed text-muted-foreground">{person.bio}</p>}{(person.phone || person.email || linkedin) && <div className="mt-4 space-y-1 text-sm">{person.phone && <a href={`tel:${person.phone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2 hover:underline"><Phone className="h-4 w-4" />{person.phone}</a>}{person.email && <a href={`mailto:${person.email}`} className="flex min-w-0 items-center gap-2 hover:underline"><Mail className="h-4 w-4 shrink-0" /><span className="break-all">{person.email}</span></a>}{linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline"><Linkedin className="h-4 w-4" />LinkedIn</a>}</div>}{person.profileHref && <div className="mt-auto pt-5"><Button asChild variant="outline" className="rounded-full"><Link href={person.profileHref}>View profile<ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div>}{person.placeholder && <p className="mt-auto pt-5 text-xs text-muted-foreground">Sample profile</p>}</div></article>;
}

const groups = [
  { icon: BriefcaseBusiness, title: 'Property Advisory', focus: 'Property discovery, site visits and practical guidance through the buying, selling and rental process.' },
  { icon: ShieldCheck, title: 'Client Operations', focus: 'Coordination of enquiries, documentation requests and communication with relevant project contacts.' },
  { icon: Handshake, title: 'Investment Partnerships', focus: 'Information sharing and partner coordination for real estate and agricultural investment enquiries.' },
];

export default async function TeamPage() {
  const [agents, teamEntries] = await Promise.all([loadStaff(), cms.getEntries('team')]);
  const teamStaff = teamEntries.map((entry) => entry.data).sort((a, b) => a.order - b.order);
  return <div className="min-h-screen"><SiteHeader/><main><section className="relative isolate overflow-hidden oik-media-hero px-4 pb-20 pt-32 sm:px-6 lg:px-8"><div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/team/team-hero.png')" }} /><div aria-hidden="true" className="oik-hero-overlay pointer-events-none absolute inset-0" /><div className="relative mx-auto max-w-7xl"><div className="oik-hero-copy max-w-2xl lg:max-w-[50%]"><p className="text-sm font-semibold uppercase tracking-widest text-secondary">People behind the work</p><h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold sm:text-6xl">A team focused on informed decisions</h1><p className="mt-6 max-w-2xl text-lg leading-relaxed text-white">Our work brings together property guidance, client support and investment information. Reach out and we’ll connect you with the right team for your enquiry.</p><Button asChild className="mt-8 rounded-full"><Link href="/#contact">Contact our team <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></div></section>
    <section className="oik-post-hero px-4 py-16 sm:px-6 lg:px-8 lg:py-24"><div className="mx-auto max-w-7xl"><div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-widest text-secondary">How we support you</p><h2 className="mt-3 font-display text-3xl font-semibold">The right expertise for each step</h2><p className="mt-4 leading-relaxed text-brand-surface">Our team combines these specialties to guide clients through property, advisory and investment enquiries.</p></div><div className="mt-10 grid gap-6 md:grid-cols-3">{groups.map((group)=><article key={group.title} className="rounded-2xl border bg-card p-7 text-card-foreground shadow-sm"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary"><group.icon className="h-6 w-6"/></span><h3 className="mt-5 font-display text-xl font-semibold">{group.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{group.focus}</p></article>)}</div></div></section>
    {teamStaff.length > 0 && <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24"><div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Our team</p><h2 className="mt-3 font-display text-3xl font-semibold">Meet the people behind OiK</h2><p className="mt-4 leading-relaxed text-muted-foreground">The professionals who guide clients through property, advisory and agricultural investment.</p></div><div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{teamStaff.map((member, index) => <ProfileCard key={`staff-${index}`} person={{ key: `staff-${index}`, name: member.name, subtitle: member.title, bio: member.bio, photo: member.photo, photoCompact: member.photoCompact, photoCompactZoom: member.photoCompactZoom, photoPaddedBottom: member.photoPaddedBottom, staffPortrait: true, email: member.email, phone: member.phone, linkedin: member.linkedin, placeholder: member.placeholder }} />)}</div></section>}
    {agents.length > 0 && <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"><div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Our agents</p><h2 className="mt-3 font-display text-3xl font-semibold">Verified property agents</h2><p className="mt-4 leading-relaxed text-muted-foreground">Agents verified by OiK who can guide you through listings, site visits and enquiries.</p></div><div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{agents.map((agent) => <ProfileCard key={agent.id} person={{ key: agent.id, name: agent.name, subtitle: agent.organization, bio: agent.biography, photo: agent.photograph, email: agent.email, phone: agent.phone, verified: true, profileHref: `/agents/${encodeURIComponent(agent.id)}` }} />)}</div></section>}
    <section className="bg-muted/40 px-4 py-16 text-center sm:px-6 lg:px-8"><h2 className="font-display text-3xl font-semibold">Looking for a property specialist?</h2><p className="mx-auto mt-3 max-w-2xl text-muted-foreground">Browse active listings and contact the responsible property professional from the property details page.</p><Button asChild className="mt-6 rounded-full"><Link href="/properties">Explore properties</Link></Button></section></main><SiteFooter/></div>;
}
