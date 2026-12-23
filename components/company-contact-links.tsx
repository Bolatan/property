import { Mail, MessageCircle, Phone } from 'lucide-react';
import { COMPANY_CONTACT } from '@/lib/company-contact';

export default function CompanyContactLinks({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-foreground ${className}`}>
      <a href={COMPANY_CONTACT.telephoneHref} className="inline-flex items-center gap-1.5 hover:underline"><Phone aria-hidden="true" className="h-4 w-4 shrink-0" />{COMPANY_CONTACT.phone}</a>
      <a href={COMPANY_CONTACT.emailHref} className="inline-flex min-w-0 items-center gap-1.5 break-all hover:underline"><Mail aria-hidden="true" className="h-4 w-4 shrink-0" />{COMPANY_CONTACT.email}</a>
      <a href={COMPANY_CONTACT.whatsappHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline"><MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />WhatsApp</a>
    </div>
  );
}
