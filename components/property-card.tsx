import { Bath, BedDouble, MapPin, Maximize } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatNaira, propertyCategoryLabel } from '@/lib/property-types';
import { imgSrc } from '@/lib/img-src';
import type { Property } from '@/lib/property-types';

export default function PropertyCard({ property }: { property: Property }) {
  const statusLabel = property.status === 'rent' ? 'For Rent' : property.status === 'sold' ? 'Sold' : 'For Sale';
  return (
    <Link href={`/properties/${encodeURIComponent(property.listingId || property._id)}`} className="group block overflow-hidden rounded-sm border border-border bg-card transition-colors duration-300 hover:border-accent focus-visible:border-accent">
      <article>
        <div className="relative aspect-[4/3] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}<img src={imgSrc(property.images?.[0] || property.image)} alt={property.title} className="h-full w-full object-cover motion-image" loading="lazy" />
          <Badge className={`absolute left-3 top-3 rounded-sm px-3 py-1 text-xs font-semibold ${property.status === 'rent' ? 'bg-white' : property.status === 'sold' ? 'bg-muted' : 'bg-brand'}`}>{statusLabel}</Badge>
          {property.featured && <Badge className="absolute right-3 top-3 rounded-sm bg-brand-surface px-3 py-1 text-xs font-semibold">Featured</Badge>}
          <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-sm border border-border bg-white px-3 py-2 text-primary"><p className="font-display text-2xl font-semibold">{formatNaira(property.price)}{property.priceLabel && <span className="text-sm font-normal opacity-80"> {property.priceLabel}</span>}</p></div>
        </div>
        <div className="p-5"><h3 className="font-display text-xl font-medium text-foreground">{property.title}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-accent" />{property.location} · {propertyCategoryLabel(property.type)}</p><p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{property.description}</p>
          <div className="mt-4 flex items-center gap-5 border-t border-border pt-4 text-sm text-muted-foreground">{property.bedrooms > 0 && <span className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" />{property.bedrooms} Beds</span>}{property.bathrooms > 0 && <span className="flex items-center gap-1.5"><Bath className="h-4 w-4" />{property.bathrooms} Baths</span>}<span className="flex items-center gap-1.5"><Maximize className="h-4 w-4" />{property.areaSqm} m²</span></div>
        </div>
      </article>
    </Link>
  );
}
