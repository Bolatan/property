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
    assert.ok(g > b && b > r && Math.min(r,g,b) > .5, token);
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
test('large public and dashboard surfaces use light green, not dark styling', () => {
  for (const path of ['app/page.tsx','components/hero-video-slider.tsx','components/home-sections.tsx','components/site-footer.tsx','app/properties/page.tsx','app/properties/properties-client.tsx','app/team/page.tsx','app/blog/page.tsx','app/oil-palm-investment/page.tsx','app/account/page.tsx','app/admin/page.tsx','app/business/page.tsx','components/property-detail.tsx']) {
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
