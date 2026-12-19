import { getMongoDb } from './mongo';

export type BlogSection = { heading: string; body: string };
export type BlogPost = {
  slug: string; title: string; category: string; excerpt: string; intro: string;
  image: string; date: string; sections: BlogSection[]; status: 'draft' | 'published' | 'deleted';
  createdAt: string; updatedAt: string; publishedAt?: string | null;
};
export const BlogPosts = async () => (await getMongoDb()).collection<BlogPost>('blog_posts');

export const INITIAL_POSTS: Omit<BlogPost, 'createdAt' | 'updatedAt' | 'publishedAt'>[] = [
  {
    slug: 'property-due-diligence', category: 'Property guides', date: 'A practical guide',
    title: 'Property due diligence: questions to ask before you commit',
    excerpt: 'A checklist for reviewing title documents, boundaries, access, planning permissions, fees and the people involved in a property transaction.',
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85',
    intro: 'A property purchase is a significant decision. Take time to verify the information independently and understand the full transaction before paying or signing.',
    status: 'published',
    sections: [
      { heading: 'Verify the land and title', body: 'Ask for the title documents and have a qualified, independent property lawyer verify ownership, registration, boundaries, encumbrances and any restrictions on use. Do not rely only on a brochure or verbal assurances.' },
      { heading: 'Inspect the location', body: 'Visit the site where practical. Confirm access, infrastructure, drainage, planning context and that the property shown matches the documents. Ask about community matters and any pending development obligations.' },
      { heading: 'Understand the full cost', body: 'Request a written breakdown of the purchase price, taxes, legal fees, survey costs, service charges and any other obligations. Keep records of payments and use documented channels.' },
      { heading: 'Get independent advice', body: 'Consider advice from professionals who represent your interests. Verify each claim and avoid making a decision under pressure. This guide is educational and is not legal or financial advice.' },
    ],
  },
  {
    slug: 'understanding-agricultural-projects', category: 'Agricultural investment', date: 'Investor education',
    title: 'How to assess an agricultural investment opportunity',
    excerpt: 'Learn to examine project operations, land rights, cost assumptions, market exposure, liquidity and downside risks before making a decision.',
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85',
    intro: 'Agricultural projects combine operating, land, weather and market risks. Review the underlying business, not just projected outcomes.',
    status: 'published',
    sections: [
      { heading: 'Understand the operating model', body: 'Ask who owns or leases the land, who manages the farm, what infrastructure is in place and how planting, maintenance, harvesting, processing and sales are handled.' },
      { heading: 'Stress-test the assumptions', body: 'Review yield, crop maturity, costs, selling prices and timing assumptions. Ask what happens under lower yields, higher costs, delays or lower market prices. Returns are uncertain and capital may be at risk.' },
      { heading: 'Review legal and financial terms', body: 'Request complete contracts, fees, audited financials where available, governance arrangements, exit provisions and dispute procedures. Have independent legal and financial advisers review them.' },
      { heading: 'Check the people and protections', body: 'Verify the operator’s experience, references and relevant permissions. Understand insurance limits, environmental responsibilities and the project’s relationship with local communities. Never assume liquidity or guaranteed returns.' },
    ],
  },
  {
    slug: 'choosing-a-rental-property', category: 'Renting', date: 'Property guides',
    title: 'Choosing a rental home: location, costs and inspections',
    excerpt: 'Compare the full cost of renting, check the condition of a property and prepare useful questions for an inspection.',
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
    intro: 'A careful inspection and a full cost comparison can help you choose a rental home that fits your needs and budget.',
    status: 'published',
    sections: [
      { heading: 'Compare the total cost', body: 'Ask for a written breakdown of rent, deposit, agency or legal fees, service charges, utilities and renewal terms. Confirm payment instructions directly with the responsible party.' },
      { heading: 'Check the home in person', body: 'Inspect water, electricity, ventilation, doors, windows, plumbing and visible signs of damp or damage. Photograph concerns and ask how repairs are handled before signing.' },
      { heading: 'Review the agreement', body: 'Read the tenancy agreement carefully, including duration, notice periods, maintenance obligations, permitted use and deposit return conditions. Seek independent advice if anything is unclear.' },
      { heading: 'Assess the area', body: 'Consider commute, transport, services, noise, drainage and personal safety at different times of day. A scheduled inspection is a useful opportunity to ask specific questions.' },
    ],
  },
];

let seedPromise: Promise<void> | undefined;
/** $setOnInsert is safe on concurrent requests and never overwrites edited posts. */
export async function ensureSeededBlogPosts() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const collection = await BlogPosts();
      await collection.createIndex({ slug: 1 }, { unique: true });
      const now = new Date().toISOString();
      await collection.bulkWrite(INITIAL_POSTS.map((post) => ({
        updateOne: { filter: { slug: post.slug }, update: { $setOnInsert: { ...post, createdAt: now, updatedAt: now, publishedAt: now } }, upsert: true },
      })));
    })().catch((error) => { seedPromise = undefined; throw error; });
  }
  await seedPromise;
}

export function validateBlogPost(input: unknown): { post?: Pick<BlogPost, 'slug' | 'title' | 'category' | 'date' | 'excerpt' | 'intro' | 'image' | 'sections' | 'status'>; error?: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Blog details are required.' };
  const data = input as Record<string, unknown>;
  const values = ['slug', 'title', 'category', 'date', 'excerpt', 'intro', 'image'] as const;
  const limits: Record<string, number> = { slug: 100, title: 180, category: 80, date: 80, excerpt: 600, intro: 4000, image: 1000 };
  for (const name of values) {
    const value = data[name];
    if (typeof value !== 'string' || !value.trim() || value.length > limits[name]) return { error: `Enter a valid ${name} (maximum ${limits[name]} characters).` };
  }
  const slug = String(data.slug).trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: 'Slug must contain lowercase words, numbers, and hyphens only.' };
  const image = String(data.image).trim();
  if (!((image.startsWith('/') && !image.startsWith('//')) || (() => { try { return new URL(image).protocol === 'https:'; } catch { return false; } })())) return { error: 'Image must be an HTTPS URL or site-relative path.' };
  if (data.status !== 'draft' && data.status !== 'published') return { error: 'Choose draft or published status.' };
  if (!Array.isArray(data.sections) || data.sections.length < 1 || data.sections.length > 30 || data.sections.some((s) => !s || typeof s !== 'object' || typeof s.heading !== 'string' || !s.heading.trim() || s.heading.length > 180 || typeof s.body !== 'string' || !s.body.trim() || s.body.length > 10000)) return { error: 'Add 1–30 sections with headings and text.' };
  return { post: { slug, title: String(data.title).trim(), category: String(data.category).trim(), date: String(data.date).trim(), excerpt: String(data.excerpt).trim(), intro: String(data.intro).trim(), image, sections: (data.sections as BlogSection[]).map(({ heading, body }) => ({ heading: heading.trim(), body: body.trim() })), status: data.status as 'draft' | 'published' } };
}
