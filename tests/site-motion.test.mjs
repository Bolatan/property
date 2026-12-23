import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Poppins is applied to body and display text with sans-serif fallback', () => {
  assert.match(read('app/layout.tsx'), /Poppins\(\{/);
  assert.match(read('app/layout.tsx'), /poppins.className/);
  assert.match(read('tailwind.config.ts'), /display: \['var\(--font-display\)', 'system-ui', 'sans-serif'\]/);
});

test('scroll reveals are motion-aware, progressive and observe newly rendered listings', () => {
  const hook = read('hooks/use-reveal.ts');
  const css = read('app/globals.css');
  assert.match(hook, /prefers-reduced-motion/);
  assert.match(hook, /IntersectionObserver/);
  assert.match(hook, /MutationObserver/);
  assert.match(hook, /observer.disconnect\(\)/);
  assert.match(hook, /mutations.disconnect\(\)/);
  assert.doesNotMatch(css, /\.animate-fade-up\s*\{\s*opacity:\s*0/);
  assert.match(css, /reveal-pending:not\(\.is-visible\):not\(:focus-within\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('hero retains navigation and pause controls and respects reduced motion', () => {
  const hero = read('components/hero-video-slider.tsx');
  for (const token of ['hero-reveal-title', 'hero-parallax', 'motionAllowed &&', 'requestAnimationFrame', 'cancelAnimationFrame', 'Previous slide', 'Next slide', 'Pause slide rotation', 'Browse Properties', 'Book a Consultation']) {
    assert.ok(hero.includes(token), token);
  }
  assert.match(hero, /isPaused\s*\|\|\s*isHovered\s*\|\|\s*hasFocus\s*\|\|\s*!motionAllowed/);
});

test('header and footer retain main navigation and contact integration', () => {
  const header = read('components/site-header.tsx');
  const footer = read('components/site-footer.tsx');
  for (const token of ['PropertyCategoryMenu', '/oil-palm-investment', '/blog', '/#how-it-works', '/#locations', '/#about', '/team', '/account', 'COMPANY_CONTACT.whatsappHref']) assert.ok(header.includes(token), token);
  for (const token of ['COMPANY_CONTACT.telephoneHref', 'COMPANY_CONTACT.emailHref', '/properties', '/team', '/blog', '/#contact', 'Turning Properties into Possibilities']) assert.ok(footer.includes(token), token);
});
