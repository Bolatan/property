import type { UserRole, Property } from './property-types';

// Persisted "business" role stays unchanged for current users and sessions.
export function canManageBusiness(role: unknown): role is 'admin' | 'business' {
  return role === 'admin' || role === 'business';
}
export function canAdminister(role: unknown): role is 'admin' {
  return role === 'admin';
}
export function canManageEnquiry(role: UserRole, actorId: string, ownerId?: string | null) {
  return canManageBusiness(role) || (['agent', 'owner'].includes(role) && actorId === ownerId);
}
export function canManageInspection(role: UserRole, actorId: string, ownerId?: string) {
  return canManageBusiness(role) || (['agent', 'owner', 'developer'].includes(role) && actorId === ownerId);
}
export function isEnquiryAssignee(role: unknown) {
  return role === 'agent' || role === 'owner';
}
// Business managers can maintain availability, but cannot grant verification.
export function newListingVerification(role: UserRole): Pick<Property, 'verified' | 'verificationStatus'> {
  return canAdminister(role) ? { verified: true, verificationStatus: 'verified' } : { verified: false, verificationStatus: 'pending' };
}
export function canChangeAvailability(role: UserRole, previous: Pick<Property, 'listingStatus' | 'verificationStatus'>, next?: Property['listingStatus']) {
  if (canAdminister(role) || next === undefined || next === previous.listingStatus) return true;
  if (previous.listingStatus === 'pending' || previous.listingStatus === 'suspended' || previous.verificationStatus === 'rejected') return false;
  return true;
}
export const BUSINESS_AUDIT_ACTIONS = [
  'property.created', 'property.updated', 'property.deleted', 'property.media.uploaded',
  'property.media.cover_set', 'property.media.deleted', 'listing.status.changed',
  'blog.created', 'blog.updated', 'blog.deleted', 'inquiry.status.changed',
  'inquiry.assigned', 'inspection.status.changed', 'property.crm.sync',
];
