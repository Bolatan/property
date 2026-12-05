import { getCollection } from './mongo';
import type { Inquiry, Property, UserProfile } from './property-types';

export type PropertyDoc = Omit<Property, '_id'>;
export type InquiryDoc = Inquiry;
export type UserDoc = UserProfile & { passwordHash: string; passwordSalt: string };

export const Properties = async () => getCollection<PropertyDoc>('properties');
export const Inquiries = async () => getCollection<InquiryDoc>('inquiries');
export const Users = async () => getCollection<UserDoc>('users');
