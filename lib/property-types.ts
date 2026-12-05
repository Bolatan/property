export type UserRole = 'seeker' | 'buyer' | 'tenant' | 'owner' | 'agent' | 'developer' | 'admin' | 'business';

export interface Property {
  _id: string;
  listingId?: string;
  ownerId?: string;
  agentId?: string;
  title: string;
  location: string;
  state: string;
  type: 'land' | 'house' | 'apartment' | 'commercial';
  status: 'for-sale' | 'rent' | 'sold' | 'lease';
  listingStatus?: 'draft' | 'pending' | 'available' | 'sold' | 'rented' | 'withdrawn' | 'suspended';
  price: number;
  priceLabel?: string;
  bedrooms: number;
  bathrooms: number;
  parkingSpaces?: number;
  areaSqm: number;
  image: string;
  images?: string[];
  virtualTourUrl?: string;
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
  propertyTitle?: string;
  createdAt?: string;
  ownerId?: string;
  status?: string;
}

export type InspectionStatus = 'requested' | 'approved' | 'rejected' | 'rescheduled' | 'cancelled' | 'completed';
export interface Inspection {
  id: string;
  propertyId: string;
  propertyTitle: string;
  requesterId?: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  ownerId?: string;
  preferredAt: string;
  confirmedAt?: string;
  message?: string;
  status: InspectionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  phone?: string;
  whatsapp?: string;
  publicContact?: boolean;
  organization?: string;
  verified?: boolean;
  emailVerified?: boolean;
  isActive?: boolean;
}

export function formatNaira(value: number): string {
  return '₦' + value.toLocaleString('en-NG');
}
