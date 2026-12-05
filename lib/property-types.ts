export type UserRole = 'seeker' | 'owner' | 'agent' | 'developer' | 'admin' | 'business';

export interface Property {
  _id: string;
  listingId?: string;
  ownerId?: string;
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
  verified?: boolean;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
}

export interface Inquiry {
  name: string;
  email: string;
  phone: string;
  message: string;
  propertyId?: string | null;
  createdAt?: string;
  ownerId?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  phone?: string;
  organization?: string;
  verified?: boolean;
}

export function formatNaira(value: number): string {
  return '₦' + value.toLocaleString('en-NG');
}
