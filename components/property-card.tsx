import { Bath, BedDouble, MapPin, Maximize } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatNaira } from '@/lib/property-types';
import type { Property } from '@/lib/property-types';

export default function PropertyCard({ property }: { property: Property }) {
  const statusLabel =
    property.status === 'rent'
      ? 'For Rent'
      : property.status === 'sold'
        ? 'Sold'
        : 'For Sale';

  return (
    <article className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={property.image}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent" />
        <Badge
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold ${
            property.status === 'rent'
              ? 'bg-sky-700'
              : property.status === 'sold'
                ? 'bg-neutral-700'
                : 'bg-accent'
          }`}
        >
          {statusLabel}
        </Badge>
        <div className="absolute bottom-3 left-3 text-white">
          <p className="font-display text-2xl font-semibold drop-shadow">
            {formatNaira(property.price)}
            {property.priceLabel && (
              <span className="text-sm font-normal opacity-80"> {property.priceLabel}</span>
            )}
          </p>
        </div>
      </div>

      <div className="p-5">
        <h3 className="font-display text-xl font-semibold text-foreground">
          {property.title}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 text-accent" /> {property.location}
        </p>
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {property.description}
        </p>
        <div className="mt-4 flex items-center gap-5 border-t border-border pt-4 text-sm text-muted-foreground">
          {property.bedrooms > 0 && (
            <span className="flex items-center gap-1.5">
              <BedDouble className="h-4 w-4" /> {property.bedrooms} Beds
            </span>
          )}
          {property.bathrooms > 0 && (
            <span className="flex items-center gap-1.5">
              <Bath className="h-4 w-4" /> {property.bathrooms} Baths
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Maximize className="h-4 w-4" /> {property.areaSqm} m²
          </span>
        </div>
      </div>
    </article>
  );
}
