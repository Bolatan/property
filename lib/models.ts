import type { Collection } from 'mongodb';
import { getMongoDb } from './mongo';
import type { Inquiry, Property } from './property-types';

/** MongoDB stores _id as ObjectId; the UI converts it to a string at the boundary. */
export type PropertyDoc = Omit<Property, '_id'>;
export type InquiryDoc = Inquiry;

export const Properties = async (): Promise<Collection<PropertyDoc>> =>
  (await getMongoDb()).collection<PropertyDoc>('properties');

export const Inquiries = async (): Promise<Collection<InquiryDoc>> =>
  (await getMongoDb()).collection<InquiryDoc>('inquiries');
