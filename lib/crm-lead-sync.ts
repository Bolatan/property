import type { ObjectId } from 'mongodb';
import { Inquiries, Inspections, type InquiryDoc, type InspectionDoc } from './models';
import { forwardLeadToCrm } from './crm-webhook';

export async function syncInquiryToCrm(id: ObjectId, record: InquiryDoc): Promise<boolean> {
  const property = Boolean(record.propertyId);
  const ok = await forwardLeadToCrm({
    platform_lead_id: id.toString(), source: 'website',
    form_id: property ? 'property-enquiry' : 'site-contact',
    name: record.name, email: record.email, phone: record.phone, message: record.message,
    created_time: record.createdAt,
    ...(property ? { property_id: record.propertyId, property_title: record.propertyTitle } : {}),
  });
  // Keep the source record pending until the CRM explicitly acknowledges receipt.
  // A failed concurrent retry must not reset a record another worker has synced.
  await (await Inquiries()).updateOne(
    { _id: id, crmSyncPending: true },
    { $set: { crmSyncPending: !ok, crmSyncAttemptedAt: new Date().toISOString() } },
  ).catch(() => console.error('Unable to update inquiry CRM sync status'));
  return ok;
}

export async function syncInspectionToCrm(record: InspectionDoc): Promise<boolean> {
  const ok = await forwardLeadToCrm({
    platform_lead_id: record.id, source: 'website', form_id: 'inspection-request',
    name: record.requesterName, email: record.requesterEmail, phone: record.requesterPhone,
    message: record.message ?? '', property_id: record.propertyId, property_title: record.propertyTitle,
    preferred_at: record.preferredAt, created_time: record.createdAt,
  });
  await (await Inspections()).updateOne(
    { id: record.id, crmSyncPending: true },
    { $set: { crmSyncPending: !ok, crmSyncAttemptedAt: new Date().toISOString() } },
  ).catch(() => console.error('Unable to update inspection CRM sync status'));
  return ok;
}

export async function retryPendingCrmLeads() {
  // Small bounded batch: avoid exceeding serverless timeouts during a CRM outage.
  const inquiries = await (await Inquiries()).find({ crmSyncPending: true }).sort({ crmSyncAttemptedAt: 1 }).limit(4).toArray();
  const inspections = await (await Inspections()).find({ crmSyncPending: true }).sort({ crmSyncAttemptedAt: 1 }).limit(4).toArray();
  const results = await Promise.all([
    ...inquiries.map(row => syncInquiryToCrm(row._id, row)),
    ...inspections.map(row => syncInspectionToCrm(row)),
  ]);
  return { attempted: results.length, synced: results.filter(Boolean).length, pending: results.filter(v => !v).length };
}
