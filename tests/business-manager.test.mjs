import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canManageBusiness, canAdminister, canManageEnquiry, canManageInspection, isEnquiryAssignee, newListingVerification, canChangeAvailability, BUSINESS_AUDIT_ACTIONS } from '../lib/business-permissions.ts';
import { buildBusinessReport, reportCsv, reportPdf } from '../lib/business-report.ts';

test('business is an operational manager, not administrator', () => {
  for (const role of ['admin', 'business']) assert.equal(canManageBusiness(role), true);
  for (const role of ['buyer', 'tenant', 'agent', 'owner', 'developer', 'seeker', undefined, 'Business Manager']) assert.equal(canManageBusiness(role), false);
  assert.equal(canAdminister('admin'), true);
  assert.equal(canAdminister('business'), false);
});
test('management can handle all enquiries and inspections; other staff stay ownership-scoped', () => {
  assert.equal(canManageEnquiry('business', 'manager', 'other'), true);
  assert.equal(canManageInspection('business', 'manager', 'other'), true);
  assert.equal(canManageEnquiry('agent', 'agent', 'other'), false);
  assert.equal(canManageEnquiry('agent', 'agent', 'agent'), true);
  assert.equal(canManageInspection('developer', 'dev', 'dev'), true);
  assert.equal(canManageInspection('buyer', 'buyer', 'buyer'), false);
  assert.equal(isEnquiryAssignee('agent'), true);
  assert.equal(isEnquiryAssignee('admin'), false);
});
test('business cannot grant verification or bypass existing moderation', () => {
  assert.deepEqual(newListingVerification('business'), { verified: false, verificationStatus: 'pending' });
  assert.deepEqual(newListingVerification('admin'), { verified: true, verificationStatus: 'verified' });
  assert.equal(canChangeAvailability('business', { listingStatus: 'draft' }, 'available'), true);
  assert.equal(canChangeAvailability('business', { listingStatus: 'available' }, 'sold'), true);
  assert.equal(canChangeAvailability('business', { listingStatus: 'pending' }, 'available'), false);
  assert.equal(canChangeAvailability('business', { listingStatus: 'suspended' }, 'draft'), false);
  assert.equal(canChangeAvailability('business', { verificationStatus: 'rejected' }, 'available'), false);
  assert.equal(canChangeAvailability('admin', { listingStatus: 'suspended' }, 'available'), true);
});
const rows = [{ id: 'mongo1', listingId: 'listing1', title: '=SUM(1,2)', type: 'land', status: 'for-sale', listingStatus: 'available', crmListingPending: false }, { id: 'mongo2', title: 'Flat (test)', type: 'apartment', status: 'sold' }];
test('report counts aliases and historical property IDs without disclosing personal lead details', () => {
  const report = buildBusinessReport(rows, [{ propertyId: 'listing1', status: 'converted', email: 'secret@example.test' }, { propertyId: 'mongo1', status: 'new' }, { status: 'new' }], [{ propertyId: 'mongo2', status: 'requested' }]);
  assert.equal(report.metrics.activeListings, 1);
  assert.equal(report.metrics.conversionRate, 33.3);
  assert.equal(report.properties[0].enquiries, 2);
  assert.equal(report.properties[1].inspections, 1);
  assert.equal(report.categories.find(c => c.category === 'plot').total, 1);
  assert.equal(report.categories.find(c => c.category === 'flat').total, 1);
  assert.ok(!JSON.stringify(report).includes('secret@example.test'));
  const csv = reportCsv(report);
  assert.ok(csv.includes('"\'=SUM(1,2)"'));
  const pdf = reportPdf(report);
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('Flat \\(test\\)'));
  const offset = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(offset, offset + 4), 'xref');
});
test('business audit excludes user and security operations', () => {
  assert.ok(BUSINESS_AUDIT_ACTIONS.includes('inquiry.assigned'));
  assert.ok(!BUSINESS_AUDIT_ACTIONS.some(action => /^(user|agent|site-content|auth)\./.test(action)));
});
test('sensitive endpoints remain admin-only and shared mutations use explicit guards', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  for (const path of ['app/api/admin/route.ts', 'app/api/admin/users/route.ts', 'app/api/admin/users/[id]/password/route.ts', 'app/api/admin/users/[id]/password-reset/route.ts']) assert.match(read(path), /role\s*!==\s*'admin'/);
  for (const path of ['app/api/admin/properties/[id]/route.ts','app/api/admin/blog/[slug]/route.ts']) assert.match(read(path).split('export async function DELETE')[1], /canAdminister\(result.auth!\.user.role\)/);
  assert.match(read('app/api/admin/properties/import/route.ts'), /requirePropertyAdmin\(request\)/);
  assert.match(read('lib/admin-property-media.ts'), /canManageBusiness\(auth.user.role\)/);
  assert.match(read('app/api/dashboard/route.ts'), /inquiries: leadDocs.slice\(0, 5\), inspections: inspectionDocs.slice\(0, 5\)/);
});
