/** Sales pipeline (FR-OP) domain types */

export type CurrencyCode = 'NGN' | 'USD' | 'EUR' | 'GBP';

export type PipelineStageKey = string;

export interface PipelineStage {
  key: string;
  name: string;
  order: number;
  /** 0–100 win probability used in forecasting */
  winProbability: number;
  /** Fields that must be filled before moving into this stage */
  requiredFields: Array<'value' | 'currency' | 'expectedCloseDate' | 'ownerId' | 'nextStep' | 'contactName' | 'contactEmail' | 'contactPhone' | 'lossReason'>;
  color?: string;
  isWon?: boolean;
  isLost?: boolean;
}

export interface SalesPipeline {
  _id: string;
  name: string;
  description?: string;
  stages: PipelineStage[];
  isDefault?: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StageHistoryEntry {
  fromStageKey: string | null;
  toStageKey: string;
  changedBy: string;
  changedAt: string;
  note?: string;
}

export type DealStatus = 'open' | 'won' | 'lost';

export interface Deal {
  _id: string;
  pipelineId: string;
  stageKey: string;
  title: string;
  /** Linked property listing when applicable */
  propertyId?: string | null;
  propertyTitle?: string;
  contactName: string;
  contactEmail?: string;
  contactPhone?: string;
  value: number;
  currency: CurrencyCode;
  expectedCloseDate?: string;
  ownerId: string;
  ownerName?: string;
  nextStep?: string;
  status: DealStatus;
  lossReason?: string;
  stageHistory: StageHistoryEntry[];
  productIds?: string[];
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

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

export interface ForecastRow {
  ownerId: string;
  ownerName: string;
  openDeals: number;
  weightedValue: number;
  committedValue: number;
  currency: CurrencyCode;
}

export const DEFAULT_PIPELINE_STAGES: PipelineStage[] = [
  { key: 'lead', name: 'Lead', order: 1, winProbability: 10, requiredFields: ['contactName'], color: '#94a3b8' },
  { key: 'qualified', name: 'Qualified', order: 2, winProbability: 25, requiredFields: ['contactName', 'contactPhone', 'value'], color: '#60a5fa' },
  { key: 'viewing', name: 'Viewing / Inspection', order: 3, winProbability: 40, requiredFields: ['contactName', 'value', 'nextStep'], color: '#a78bfa' },
  { key: 'negotiation', name: 'Negotiation', order: 4, winProbability: 60, requiredFields: ['value', 'currency', 'expectedCloseDate', 'ownerId'], color: '#fbbf24' },
  { key: 'documentation', name: 'Documentation', order: 5, winProbability: 80, requiredFields: ['value', 'expectedCloseDate', 'nextStep'], color: '#34d399' },
  { key: 'won', name: 'Closed Won', order: 6, winProbability: 100, requiredFields: ['value'], color: '#22c55e', isWon: true },
  { key: 'lost', name: 'Closed Lost', order: 7, winProbability: 0, requiredFields: ['lossReason'], color: '#ef4444', isLost: true },
];

export function formatMoney(value: number, currency: CurrencyCode = 'NGN'): string {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString('en-NG')}`;
  }
}
