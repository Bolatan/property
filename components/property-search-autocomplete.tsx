'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MapPin, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getPropertySuggestions, type PropertySuggestion, type PropertySuggestionListing } from '@/lib/property-autocomplete';
import type { PropertyFilters } from '@/lib/property-discovery';

export default function PropertySearchAutocomplete({ listings, filters, initialQuery }: {
  listings: PropertySuggestionListing[];
  filters: PropertyFilters;
  initialQuery: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = useMemo(() => getPropertySuggestions(listings, query, filters), [listings, query, filters]);
  const open = focused && suggestions.length > 0;
  const activeIndex = open && active < suggestions.length ? active : -1;
  const listId = id + '-suggestions';
  const optionId = (index: number) => listId + '-' + index;

  function choose(suggestion: PropertySuggestion) {
    // Commit the controlled input before submitting the normal GET form.
    // The category/state/LGA fields remain part of the same form submission.
    const form = inputRef.current?.form;
    flushSync(() => { setQuery(suggestion.value); setFocused(false); setActive(-1); });
    form?.requestSubmit();
  }

  return (
    <div className="relative flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">Search properties</label>
      <Input
        id={id}
        ref={inputRef}
        type="search"
        name="q"
        value={query}
        maxLength={160}
        placeholder="Title, keyword or location"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); setActive(-1); }}
        onChange={event => { setQuery(event.target.value); setFocused(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            setFocused(false); setActive(-1);
          } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
            event.preventDefault();
            setFocused(true);
            const next = event.key === 'ArrowDown'
              ? (activeIndex + 1) % suggestions.length
              : activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1;
            setActive(next);
            // The bounded list may scroll on a small mobile viewport.
            requestAnimationFrame(() => document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' }));
          } else if (event.key === 'Enter' && activeIndex >= 0) {
            event.preventDefault();
            choose(suggestions[activeIndex]);
          }
        }}
      />
      {open && (
        <ul id={listId} role="listbox" aria-label="Property search suggestions" className="absolute inset-x-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          {suggestions.map((item, index) => {
            const Icon = item.kind === 'Property' ? Search : MapPin;
            return (
              <li key={item.value} id={optionId(index)} role="option" aria-selected={activeIndex === index}
                onPointerDown={event => event.preventDefault()}
                onClick={() => choose(item)}
                className={'flex cursor-pointer items-start gap-2 rounded px-3 py-2.5 text-sm ' + (activeIndex === index ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words font-medium">{item.value}</span>
                <span className={'shrink-0 text-xs ' + (activeIndex === index ? 'text-primary-foreground' : 'text-muted-foreground')}>{item.kind}</span>
              </li>
            );
          })}
        </ul>
      )}
      <span className="sr-only" role="status">{open ? suggestions.length + ' suggestions available. Use arrow keys to navigate.' : ''}</span>
    </div>
  );
}
