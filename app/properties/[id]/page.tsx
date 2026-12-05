import PropertyDetail from '@/components/property-detail';

export default function PropertyDetailPage({ params }: { params: { id: string } }) {
  return <PropertyDetail propertyId={params.id} />;
}
