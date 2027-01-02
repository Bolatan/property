'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { PROPERTY_CATEGORIES, propertyCategoryHref, propertyCategoryLabel, type PropertyCategory } from '@/lib/property-types';
import { filteredPropertyHref, type CategoryLocations } from '@/lib/property-discovery';

type Props = {
  id: string;
  desktop?: boolean;
  locations: CategoryLocations | null;
  failed: boolean;
  onNavigate: () => void;
};

export default function PropertyCategoryMenu({ id, desktop = false, locations, failed, onNavigate }: Props) {
  const [hovered, setHovered] = useState<PropertyCategory | null>(null);
  const [pinned, setPinned] = useState<PropertyCategory | null>(null);
  const active = hovered ?? pinned;

  return (
    <ul className={desktop ? 'rounded-xl border border-border bg-card py-1 shadow-lg' : 'border-l border-border pl-3'}>
      {PROPERTY_CATEGORIES.map(category => {
        const label = propertyCategoryLabel(category);
        const expanded = active === category;
        const options = locations?.[category] ?? [];
        const panelId = id + '-' + category;
        const Icon = desktop ? ChevronRight : ChevronDown;
        return (
          <li key={category} className="relative"
            onPointerEnter={event => { if (desktop && event.pointerType === 'mouse') setHovered(category); }}
            onPointerLeave={event => { if (desktop && event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) setHovered(null); }}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setHovered(null); setPinned(value => value === category ? null : value); } }}>
            <div className="flex items-center">
              <Link prefetch={false} href={propertyCategoryHref(category)} onClick={onNavigate} className={desktop ? 'flex-1 px-4 py-2.5 text-sm font-medium hover:bg-muted hover:text-accent' : 'flex-1 py-3 pl-3 text-base font-medium text-muted-foreground hover:text-accent'}>{label}</Link>
              <button type="button" aria-label={label + ' locations'} aria-controls={panelId} aria-expanded={expanded}
                onClick={() => { if (pinned === category) { setPinned(null); setHovered(null); } else { setPinned(category); setHovered(null); } }}
                className="shrink-0 rounded p-3 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Icon aria-hidden="true" className={`h-4 w-4 transition-transform ${!desktop && expanded ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div id={panelId} hidden={!expanded} className={desktop ? 'absolute left-full top-0 z-10 w-72 pl-2' : 'ml-3 border-l border-border pl-3'}>
              <div className={desktop ? 'max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-card py-1 shadow-lg' : 'pb-2'}>
                <Link prefetch={false} href={propertyCategoryHref(category)} onClick={onNavigate} className="block px-4 py-2 text-sm font-medium hover:bg-muted hover:text-accent">All {label.toLowerCase()} listings</Link>
                {!locations && <p role="status" className="px-4 py-2 text-sm text-muted-foreground">{failed ? 'Locations unavailable. Browse all listings.' : 'Loading locations…'}</p>}
                {locations && !options.length && <p className="px-4 py-2 text-sm text-muted-foreground">No locations with available listings.</p>}
                {options.map(option => (
                  <Link prefetch={false} key={option.value} href={filteredPropertyHref(category, option.value)} onClick={onNavigate} className="block break-words px-4 py-2.5 text-sm hover:bg-muted hover:text-accent">
                    {option.label}{option.kind === 'state' ? ' — all areas' : ''}
                  </Link>
                ))}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
