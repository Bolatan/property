import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANY_CONTACT } from '../lib/company-contact.ts';

test('public contacts have the requested display values and dialable links', () => {
  assert.equal(COMPANY_CONTACT.phone, '+234 806 780 2562');
  assert.equal(COMPANY_CONTACT.email, 'info@oikinvestment.com');
  assert.equal(COMPANY_CONTACT.telephoneHref, 'tel:+2348067802562');
  assert.equal(COMPANY_CONTACT.emailHref, 'mailto:info@oikinvestment.com');
  assert.equal(COMPANY_CONTACT.whatsappHref, 'https://wa.me/2348067802562');
});
