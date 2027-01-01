import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMPANY_ABOUT_LINKS } from '../lib/company-navigation.ts';
import { COMPANY_SERVICES, COMPANY_FAQ_GROUPS } from '../lib/company-info.ts';
import { readPropertyFilters } from '../lib/property-discovery.ts';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('both About destinations are native public app routes and use their shared navigation links', () => {
  assert.deepEqual(COMPANY_ABOUT_LINKS.map(link => link.href), ['/services', '/frequently-asked-questions']);
  for (const { href } of COMPANY_ABOUT_LINKS) {
    const page = read('app' + href + '/page.tsx');
    assert.match(page, /export const metadata/);
    assert.match(page, /<SiteHeader\s*\/>/);
    assert.match(page, /<SiteFooter\s*\/>/);
    assert.match(page, /<CompanyInfoHero[\s\S]*?\/>\s*<section className="oik-post-hero/);
    assert.match(page, /href="\/#contact"/);
    assert.doesNotMatch(page, /redirect\(|https?:\/\/oikinvestment\.com/);
  }
  assert.match(read('components/site-footer.tsx'), /COMPANY_ABOUT_LINKS\.map[\s\S]*<Link[^>]*href=\{link.href\}/);
});

test('all six service offerings have content and links to real property application destinations', () => {
  assert.deepEqual(COMPANY_SERVICES.map(service => service.title), [
    'Verified Land Acquisition & Sales',
    'Strategic Property Development',
    'Investment Advisory & Wealth Management',
    'Flexible Home Ownership Solutions',
    'Agricultural Land Investment',
    'OiK Academy & Professional Network',
  ]);
  assert.equal(new Set(COMPANY_SERVICES.map(service => service.id)).size, 6);
  for (const service of COMPANY_SERVICES) {
    assert.ok(service.description.length > 80);
    assert.match(service.href, /^\/(?:properties(?:\?category=house)?|oil-palm-investment|#contact)$/);
  }
  const home = COMPANY_SERVICES.find(service => service.id === 'home-ownership');
  assert.equal(readPropertyFilters(Object.fromEntries(new URL(home.href, 'https://example.com').searchParams)).category, 'house');
  const page = read('app/services/page.tsx');
  assert.match(page, /COMPANY_SERVICES\.map/);
  assert.match(page, /href=\{service.href\}/);
});

test('the FAQs include the ten source topics, grouped into their three original categories', () => {
  assert.deepEqual(COMPANY_FAQ_GROUPS.map(group => [group.title, group.questions.length]), [
    ['Buying Safely', 5], ['Paying Flexibly', 3], ['Investment Value', 2],
  ]);
  const questions = COMPANY_FAQ_GROUPS.flatMap(group => group.questions);
  assert.equal(new Set(questions.map(item => item.id)).size, 10);
  for (const item of questions) {
    assert.ok(item.question.endsWith('?'));
    assert.ok(item.answer.length > 50);
  }
  assert.match(questions.find(item => item.id === 'property-appreciation').answer, /not guaranteed/);
  const page = read('app/frequently-asked-questions/page.tsx');
  assert.match(page, /href=\{\x60#\$\{group.id\}\x60\}/);
  assert.match(page, /id=\{group.id\}/);
  assert.match(page, /<details[\s\S]*?<summary[\s\S]*?\{item.question\}[\s\S]*?\{item.answer\}/);
});

test('new page heroes have a uniform deep-green translucent overlay', () => {
  const hero = read('components/company-info-hero.tsx');
  assert.match(hero, /oik-hero-overlay--uniform pointer-events-none absolute inset-0/);
  assert.doesNotMatch(hero, /--split|w-1\/2|gradient/);
  const css = read('app/globals.css');
  assert.match(css, /\.oik-hero-overlay--uniform\s*\{\s*background-color:\s*hsl\(var\(--brand-deep\) \/ \.75\);\s*\}/);
});

test('FAQ Topics card bounces once on viewport entry and preserves sticky positioning and reduced motion', () => {
  const page = read('app/frequently-asked-questions/page.tsx');
  const entrance = read('components/faq-topics-entrance.tsx');
  const css = read('app/globals.css');
  assert.match(page, /<FaqTopicsEntrance>\s*<nav aria-label="FAQ categories"[\s\S]*?<\/nav>\s*<\/FaqTopicsEntrance>/);
  assert.match(entrance, /IntersectionObserver/);
  assert.match(entrance, /entry.isIntersecting/);
  assert.match(entrance, /observer.disconnect\(\);\s*setEntered\(true\);/);
  assert.match(entrance, /prefers-reduced-motion: reduce/);
  assert.match(entrance, /className="lg:sticky lg:top-24"/);
  assert.match(entrance, /entered \? 'faq-topics-bounce-in' : undefined/);
  assert.match(css, /\.faq-topics-bounce-in\s*\{[^}]*animation: faq-topics-enter 650ms/);
  assert.match(css, /@keyframes faq-topics-enter[\s\S]*?translateY\(10px\)[\s\S]*?translateY\(-3px\)[\s\S]*?translateY\(1px\)[\s\S]*?100%[^}]*transform: none/);
  const frames = css.slice(css.indexOf('@keyframes faq-topics-enter'), css.indexOf('@keyframes back-to-top-enter'));
  assert.doesNotMatch(frames, /scale\(/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.faq-topics-bounce-in\s*\{ animation: none; \}/);
  assert.match(css, /\.faq-topics-bounce-in:focus-within\s*\{ animation: none; \}/);
});

test('only the FAQ hero introduction uses the larger type size and extra top spacing', () => {
  const faq = read('app/frequently-asked-questions/page.tsx');
  const services = read('app/services/page.tsx');
  const hero = read('components/company-info-hero.tsx');
  assert.match(faq, /<CompanyInfoHero[\s\S]*?prominentDescription[\s\S]*?\/>/);
  assert.doesNotMatch(services, /prominentDescription/);
  assert.match(hero, /prominentDescription = false/);
  assert.ok(hero.includes("prominentDescription ? 'mt-8 text-xl' : 'mt-5 text-lg'"));
});

test('FAQ Topics card has a pronounced shadow against the green background', () => {
  const page = read('app/frequently-asked-questions/page.tsx');
  assert.match(page, /<nav aria-label="FAQ categories" className="[^"]*shadow-xl shadow-black\/30"/);
});

test('FAQ Topics navigation arrows are larger with a bold stroke', () => {
  const page = read('app/frequently-asked-questions/page.tsx');
  const topics = page.slice(page.indexOf('<nav aria-label="FAQ categories"'), page.indexOf('</nav>'));
  assert.match(topics, /<ArrowRight[^>]*strokeWidth=\{3\}[^>]*className="h-5 w-5 shrink-0 text-primary"/);
});
