import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const css = read('app/globals.css');
const root = css.match(/:root\s*\{([^}]+)\}/)[1];

function rgb(scope, token) {
  const match = scope.match(new RegExp('--' + token + ':\\s*(\\d+)\\s+(\\d+)%\\s+(\\d+)%'));
  assert.ok(match, token);
  const [, rawH, rawS, rawL] = match.map(Number);
  const h = rawH / 60, s = rawS / 100, l = rawL / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2;
  const channels = [[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h) % 6];
  return channels.map(v => v + m);
}
function luminance(rgb) {
  return rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum,v,i) => sum + v * [.2126,.7152,.0722][i],0);
}
function contrast(a,b) {
  const l = [luminance(a),luminance(b)].sort((x,y) => y-x);
  return (l[0]+.05)/(l[1]+.05);
}
test('brand has white cards and light green surfaces and controls', () => {
  assert.deepEqual(rgb(root,'background'), [1,1,1]);
  assert.deepEqual(rgb(root,'card'), [1,1,1]);
  for (const token of ['brand-surface','brand','brand-hover']) {
    const [r,g,b] = rgb(root,token);
    assert.ok(g > r && r > b && g > .65 && r > .4, token);
  }
  assert.doesNotMatch(css, /--gold:|oik-dark-surface/);
});
test('shared text, links, actions, light surfaces and form outlines retain contrast', () => {
  for (const [a,b] of [
    ['foreground','background'],['card-foreground','card'],['muted-foreground','muted'],
    ['muted-foreground','background'],['accent','background'],['accent-foreground','accent'],
    ['primary-foreground','primary'],['secondary-foreground','secondary'],
    ['brand-foreground','brand'],['brand-foreground','brand-hover'],['brand-foreground','brand-surface'],
    ['foreground','brand-surface'],['muted-foreground','brand-surface'],['accent','brand-surface'],
  ]) assert.ok(contrast(rgb(root,a),rgb(root,b)) >= 4.5, a + ' on ' + b);
  for (const surface of ['background','brand-surface']) {
    assert.ok(contrast(rgb(root,'input'),rgb(root,surface)) >= 3, 'input outline on ' + surface);
    assert.ok(contrast(rgb(root,'ring'),rgb(root,surface)) >= 3, 'focus ring on ' + surface);
  }
});
test('ordinary public and dashboard surfaces retain the lime and white theme', () => {
  for (const path of ['app/page.tsx','components/home-sections.tsx','components/site-footer.tsx','app/properties/page.tsx','app/properties/properties-client.tsx','app/blog/page.tsx','app/oil-palm-investment/page.tsx','app/account/page.tsx','app/admin/page.tsx','app/business/page.tsx','components/property-detail.tsx']) {
    const source = read(path);
    assert.match(source, /bg-brand-surface/, path);
    assert.doesNotMatch(source, /oik-dark-surface|bg-black|from-black/, path);
  }
  assert.match(css, /\.oik-home #contact\s*\{[^}]*color: hsl\(var\(--card-foreground\)\)/);
  assert.match(read('components/site-footer.tsx'), /bg-brand-surface text-brand-foreground/);
  assert.match(read('app/layout.tsx'), /themeColor: '#e9f7ed'/);
  assert.match(read('components/ui/button.tsx'), /default: 'border border-primary bg-brand text-brand-foreground/);
  assert.match(read('components/property-search-autocomplete.tsx'), /bg-brand text-brand-foreground/);
  assert.doesNotMatch(read('components/property-card.tsx'), /bg-sky-|from-black|bg-foreground/);
});

test('inner image heroes have a uniform dark green overlay while the landing hero right half is clear', () => {
  const uniform = css.match(/\.oik-hero-overlay\s*\{([^}]+)\}/)[1];
  assert.match(uniform, /background:\s*rgb\(0 100 0 \/ \.65\);/);
  assert.doesNotMatch(uniform, /gradient|transparent/);
  const landing = css.match(/\.oik-hero-overlay--landing\s*\{([^}]+)\}/)[1];
  assert.match(landing, /linear-gradient\(to right,/);
  assert.match(landing, /rgb\(0 100 0 \/ \.75\) 0%/);
  assert.match(landing, /rgb\(0 100 0 \/ 0\) 50%,\s*transparent 100%/);
  const home = read('components/hero-video-slider.tsx');
  assert.match(home, /oik-hero-overlay oik-hero-overlay--landing pointer-events-none absolute inset-0/);
  assert.match(home, /oik-hero-copy max-w-2xl lg:max-w-\[50%\]/);
  for (const path of ['app/team/page.tsx','app/oil-palm-investment/page.tsx']) {
    const source = read(path);
    assert.match(source, /oik-hero-overlay pointer-events-none absolute inset-0/);
    assert.doesNotMatch(source, /oik-hero-overlay--landing/);
  }
});

test('image and video heroes retain white copy and dark-green next sections', () => {
  assert.match(css, /\.oik-post-hero \{ background-color: #006400; color: #fff; \}/);
  assert.ok(contrast([1,1,1], [0,100/255,0]) >= 4.5);
  for (const path of ['components/hero-video-slider.tsx','app/team/page.tsx','app/oil-palm-investment/page.tsx']) {
    const source = read(path);
    assert.match(source, /oik-media-hero/);
    assert.match(source, /oik-hero-overlay(?: oik-hero-overlay--landing)? pointer-events-none absolute inset-0/);
    assert.match(source, /oik-hero-copy/);
    assert.doesNotMatch(source, /bg-brand-surface\/(?:90|95)|opacity-60|opacity-75/);
  }
  assert.match(read('app/page.tsx'), /<HeroVideoSlider \/>\s*\{\/\* Stats \*\/\}\s*<section className="oik-post-hero/);
  for (const path of ['app/team/page.tsx','app/oil-palm-investment/page.tsx','app/blog/page.tsx']) {
    const source = read(path);
    assert.match(source, /<\/section>\s*<section className="oik-post-hero[^"]*"><div className="mx-auto/);
    assert.match(source, /bg-card[^"]*text-card-foreground/);
  }
  assert.doesNotMatch(read('app/blog/page.tsx'), /oik-hero-overlay/);
});
