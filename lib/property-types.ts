export interface Property {
  _id: string;
  title: string;
  location: string;
  state: string;
  type: 'land' | 'house' | 'apartment' | 'commercial';
  status: 'for-sale' | 'rent' | 'sold';
  price: number;
  priceLabel?: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  image: string;
  description: string;
  featured: boolean;
}

export interface Inquiry {
  name: string;
  email: string;
  phone: string;
  message: string;
  propertyId?: string | null;
  createdAt?: string;
}

export function formatNaira(value: number): string {
  return '₦' + value.toLocaleString('en-NG');
}
