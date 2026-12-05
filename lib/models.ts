import type { Collection } from 'mongodb';
import { getMongoDb } from './mongo';
import type { Inquiry, Inspection, Property, UserProfile } from './property-types';

export type PropertyDoc = Omit<Property, '_id'>;
export type InquiryDoc = Inquiry;
export type InspectionDoc = Inspection;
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

export const Properties = async (): Promise<Collection<PropertyDoc>> =>
  (await getMongoDb()).collection<PropertyDoc>('properties');
export const Inquiries = async (): Promise<Collection<InquiryDoc>> =>
  (await getMongoDb()).collection<InquiryDoc>('inquiries');
export const Inspections = async (): Promise<Collection<InspectionDoc>> =>
  (await getMongoDb()).collection<InspectionDoc>('inspections');
export const Users = async (): Promise<Collection<UserDoc>> =>
  (await getMongoDb()).collection<UserDoc>('users');
