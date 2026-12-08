export type CurrencyCode = 'NGN' | 'USD' | 'EUR' | 'GBP';

export interface Product {
  _id: string;
  sku: string;
  name: string;
  description?: string;
  unitPrice: number;
  currency: CurrencyCode;
  category?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteLineItem {
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  currency: CurrencyCode;
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';

export interface Quote {
  _id: string;
  dealId: string;
  quoteNumber: string;
  status: QuoteStatus;
  lineItems: QuoteLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  currency: CurrencyCode;
  validUntil?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
