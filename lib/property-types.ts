export type UserRole = 'seeker' | 'buyer' | 'tenant' | 'owner' | 'agent' | 'developer' | 'admin' | 'business';

export interface PropertyMedia {
  id: string;
  type: 'image' | 'video';
  name: string;
  contentType: string;
  size: number;
  url: string;
  uploadedAt: string;
}

// Matches CRM Unit Inventory assetType. Keep historical values readable.
export const PROPERTY_CATEGORIES = ['house', 'plot', 'flat', 'commercial'] as const;
export type PropertyCategory = typeof PROPERTY_CATEGORIES[number];
export type StoredPropertyType = PropertyCategory | 'land' | 'apartment';
export function normalizePropertyType(value: unknown): PropertyCategory | undefined {
  if (typeof value !== 'string') return;
  switch (value.trim().toLowerCase()) {
    case 'house': return 'house';
    case 'land': case 'plot': return 'plot';
    case 'apartment': case 'flat': return 'flat';
    case 'commercial': return 'commercial';
    default: return;
  }
}
export function propertyCategoryLabel(value: unknown): string {
  const category = normalizePropertyType(value);
  return category ? category[0].toUpperCase() + category.slice(1) : 'Unknown category';
}

/** Share the same category URLs between navigation and the listings page. */
export function propertyCategoryHref(category: PropertyCategory): string {
  return `/properties?category=${category}`;
}

export function filterPropertiesByCategory<T extends { type: StoredPropertyType }>(
  properties: T[], category: PropertyCategory | undefined
): T[] {
  return category ? properties.filter(property => normalizePropertyType(property.type) === category) : properties;
}

/** Per-option attributes; listing identity, images and lifecycle remain shared. */
export type OptionAvailability = 'available' | 'not available';
export type PropertyVariant = Partial<Pick<Property, 'price' | 'priceLabel' | 'bedrooms' | 'bqRooms' | 'bathrooms' | 'parkingSpaces' | 'areaSqm' | 'description'>> & { availabilityStatus?: OptionAvailability };

export interface Property {
  _id: string;
  listingId?: string;
  ownerId?: string;
  agentId?: string;
  title: string;
  location: string;
  state: string;
  /** Optional website-only Local Government Area. Not sent to CRM. */
  lga?: string | null;
  type: StoredPropertyType;
  status: 'for-sale' | 'rent' | 'sold' | 'lease';
  listingStatus?: 'draft' | 'pending' | 'available' | 'sold' | 'rented' | 'withdrawn' | 'suspended';
  price: number;
  priceLabel?: string;
  variants?: PropertyVariant[];
  bedrooms: number;
  /** Optional Boys’ Quarters room count; null/omitted means not specified. */
  bqRooms?: number | null;
  bathrooms: number;
  parkingSpaces?: number;
  /** Optional area in square metres. Omitted means not specified. */
  areaSqm?: number;
  image: string;
  images?: string[];
  media?: PropertyMedia[];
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
  ownerId?: string | null;
  requesterId?: string;
  status?: 'new' | 'contacted' | 'qualified' | 'inspection' | 'converted' | 'closed' | string;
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

export interface AgentProfile {
  biography?: string;
  photograph?: string;
  agency?: string;
  publicContact?: boolean;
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
  savedPropertyIds?: string[];
  agentProfile?: AgentProfile;
}

export function formatNaira(value: number): string {
  return '₦' + value.toLocaleString('en-NG');
}
