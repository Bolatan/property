import { collection } from './mongo';
import type { Property, Inquiry } from './property-types';

export type { Property, Inquiry };

export const Properties = () => collection<Property>('properties');
export const Inquiries = () => collection<Inquiry>('inquiries');
