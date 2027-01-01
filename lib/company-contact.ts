// Public company contact information. Keep SMTP and CRM routing separate.
const phone = '+234 806 780 2562';
const email = 'info@oikinvestment.com';
const address = 'Suite i-257/271, Road 5, Ikota Shopping Complex, VGC, Lekki Ajah, Lagos';
const digits = phone.replace(/\D/g, '');

export const COMPANY_CONTACT = {
  phone,
  email,
  address,
  mapsHref: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address + ', Nigeria'),
  telephoneHref: 'tel:+' + digits,
  emailHref: 'mailto:' + email,
  whatsappHref: 'https://wa.me/' + digits,
} as const;
