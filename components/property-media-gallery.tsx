/* eslint-disable @next/next/no-img-element */

import type { Property } from '@/lib/property-types';

type PropertyMediaGalleryProps = {
  property: Property;
};

export default function PropertyMediaGallery({ property }: PropertyMediaGalleryProps) {
  const uploadedImages = (property.media || []).filter((item) => item.type === 'image').map((item) => item.url);
  const images = Array.from(new Set([property.image, ...(property.images || []), ...uploadedImages].filter(Boolean)));
  const videos = (property.media || []).filter((item) => item.type === 'video');

  return <div className="overflow-hidden rounded-2xl bg-card">
    {images[0] && <img src={images[0]} alt={property.title} className="aspect-[16/10] w-full object-cover" />}
    {(images.length > 1 || videos.length > 0) && <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {images.slice(1).map((image, index) => <img key={`${image}-${index}`} src={image} alt={`${property.title} view ${index + 2}`} className="aspect-[4/3] w-full rounded-xl object-cover" />)}
      {videos.map((item) => <video key={item.id} src={item.url} controls preload="none" poster={images[0]} aria-label={`${property.title} video walkthrough`} className="aspect-[4/3] w-full rounded-xl bg-muted object-cover" />)}
    </div>}
  </div>;
}
