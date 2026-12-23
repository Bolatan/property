// Public company contact information. Keep SMTP and CRM routing separate.
const phone = '+234 806 780 2562';
const email = 'info@oikinvestment.com';
const digits = phone.replace(/\D/g, '');

export const COMPANY_CONTACT = {
  phone,
  email,
  telephoneHref: 'tel:+' + digits,
  emailHref: 'mailto:' + email,
  whatsappHref: 'https://wa.me/' + digits,
} as const;
