'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import type { UserProfile } from '@/lib/property-types';
export default function SavePropertyButton({ propertyId }: { propertyId: string }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  useEffect(() => { fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((data) => { if (data?.user) { setUser(data.user); setSaved((data.user.savedPropertyIds || []).includes(propertyId)); } }).catch(() => undefined); }, [propertyId]);
  async function toggle() {
    if (!user) { router.push('/account'); return; }
    const response = await fetch(saved ? `/api/favorites?propertyId=${encodeURIComponent(propertyId)}` : '/api/favorites', saved ? { method: 'DELETE' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ propertyId }) });
    if (response.ok) setSaved(!saved);
  }
  return <Button type="button" variant="outline" className="rounded-full" onClick={toggle} aria-label={saved ? 'Remove from saved properties' : 'Save property'}><Heart className={`mr-2 h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />{saved ? 'Saved' : user ? 'Save property' : 'Sign in to save'}</Button>;
}
