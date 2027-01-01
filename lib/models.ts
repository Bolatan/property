import type { Collection, ObjectId } from 'mongodb';
import { getMongoDb } from './mongo';
import type { Inquiry, Inspection, Property, PropertyMedia, UserProfile } from './property-types';
import type { Product, Quote } from './sales-types';

export type PropertyDoc = Omit<Property, '_id'> & { crmListingRevision?: number; crmListingPending?: boolean; crmListingAttemptedAt?: string; crmListingVariantSyncVersion?: number };
export type PropertyTombstone = { _id: ObjectId; revision: number; crmListingPending: boolean; crmListingAttemptedAt?: string };
export const PropertyTombstones = async () => (await getMongoDb()).collection<PropertyTombstone>('property_crm_tombstones');
export type PropertyMediaUploadDoc = {
  uploadId: string;
  fileId: string;
  propertyId: string;
  actorId: string;
  fileName: string;
  contentType: string;
  mediaType: PropertyMedia['type'];
  size: number;
  chunkCount: number;
  status: 'uploading' | 'finalizing' | 'completed';
  media?: PropertyMedia;
  createdAt: string;
  updatedAt: Date;
  expiresAt: Date;
};
export type PropertyMediaUploadChunkDoc = {
  _id: string;
  uploadId: string;
  index: number;
  data: Buffer;
  expiresAt: Date;
};
type CrmSyncState = { crmSyncPending?: boolean; crmSyncAttemptedAt?: string };
export type InquiryDoc = Inquiry & CrmSyncState;
export type InspectionDoc = Inspection & CrmSyncState;
export type AuditEvent = { actorId: string; action: string; targetType: string; targetId: string; details?: Record<string, unknown>; createdAt: string };
export type ContentDocument = { key: string; value: unknown; updatedAt: string; updatedBy: string };
export type PaymentDoc = {
  reference: string;
  userId: string;
  email: string;
  kind: 'featured_listing' | 'subscription';
  targetId?: string;
  plan?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'success' | 'failed';
  authorizationUrl?: string;
  paidAt?: string;
  gatewayResponse?: Record<string, unknown>;
  createdAt: string;
};
export type UserDoc = UserProfile & {
  passwordHash: string;
  passwordSalt: string;
  tokenVersion?: number;
  isActive?: boolean;
  emailVerified?: boolean;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpiresAt?: string | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: string | null;
};

export type ProductDoc = Omit<Product, '_id'> & { _id?: string };
export type QuoteDoc = Omit<Quote, '_id'> & { _id?: string };

export const Properties = async (): Promise<Collection<PropertyDoc>> => (await getMongoDb()).collection<PropertyDoc>('properties');
export const PropertyMediaUploads = async (): Promise<Collection<PropertyMediaUploadDoc>> => (await getMongoDb()).collection<PropertyMediaUploadDoc>('property_media_uploads');
export const PropertyMediaUploadChunks = async (): Promise<Collection<PropertyMediaUploadChunkDoc>> => (await getMongoDb()).collection<PropertyMediaUploadChunkDoc>('property_media_upload_chunks');
export const Inquiries = async (): Promise<Collection<InquiryDoc>> => (await getMongoDb()).collection<InquiryDoc>('inquiries');
export const Inspections = async (): Promise<Collection<InspectionDoc>> => (await getMongoDb()).collection<InspectionDoc>('inspections');
export const Users = async (): Promise<Collection<UserDoc>> => (await getMongoDb()).collection<UserDoc>('users');
export const AuditEvents = async (): Promise<Collection<AuditEvent>> => (await getMongoDb()).collection<AuditEvent>('audit_events');
export const SiteContent = async (): Promise<Collection<ContentDocument>> => (await getMongoDb()).collection<ContentDocument>('site_content');
export const Payments = async (): Promise<Collection<PaymentDoc>> => (await getMongoDb()).collection<PaymentDoc>('payments');
export const Products = async (): Promise<Collection<ProductDoc>> => (await getMongoDb()).collection<ProductDoc>('products');
export const Quotes = async (): Promise<Collection<QuoteDoc>> => (await getMongoDb()).collection<QuoteDoc>('quotes');
