'use client';

import { useState } from 'react';
import { canonicalLga, lgasForState, NIGERIAN_STATES } from '@/lib/nigeria-lgas';

export default function StateLgaFields({ initialState = '', initialLga = '', required = false, onSelectionChange }: { initialState?: string; initialLga?: string; required?: boolean; onSelectionChange?: (state: string, lga: string) => void }) {
  const [state, setState] = useState(initialState);
  const [lga, setLga] = useState(canonicalLga(initialState, initialLga) ?? '');
  const options = lgasForState(state);
  const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
  return <>
    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
      State
      <select name="state" required={required} value={state} onChange={event => { setState(event.target.value); setLga(''); onSelectionChange?.(event.target.value, ''); }} className={selectClass}>
        <option value="">{required ? 'Select state' : 'All states'}</option>
        {state && !NIGERIAN_STATES.includes(state) && <option value={state}>{state} (existing)</option>}
        {NIGERIAN_STATES.map(value => <option key={value} value={value}>{value === 'FCT' ? 'FCT (Abuja)' : value}</option>)}
      </select>
    </label>
    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
      {required ? 'LGA (optional)' : 'LGA'}
      <select name="lga" value={lga} onChange={event => { setLga(event.target.value); onSelectionChange?.(state, event.target.value); }} disabled={!options.length} className={selectClass + ' disabled:opacity-50'}>
        <option value="">{!options.length ? 'Select state first' : required ? 'Not specified' : 'All LGAs'}</option>
        {options.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </label>
  </>;
}
