import { getCollection } from './mongo';
import type { Collection } from 'mongodb';
import type { Inquiry, Property } from './property-types';

/** MongoDB stores _id as ObjectId; the UI converts it to a string at the boundary. */
export type PropertyDoc = Omit<Property, '_id'>;
export type InquiryDoc = Inquiry;

export const Properties = async () =>
  getCollection<PropertyDoc>('properties');

export const Inquiries = async () =>
  getCollection<InquiryDoc>('inquiries');

export type { Collection };
