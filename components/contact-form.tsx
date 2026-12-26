'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import CompanyContactLinks from '@/components/company-contact-links';
import { CheckCircle2, Loader2, Send } from 'lucide-react';

export default function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('sending');
    setError('');

    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          phone: form.get('phone'),
          message: form.get('message'),
          website: form.get('website'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        setStatus('error');
        return;
      }
      setStatus('sent');
    } catch {
      setError('Network error — please check your connection and try again.');
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <CheckCircle2 className="h-12 w-12 text-success" />
        <h3 className="font-display text-2xl font-semibold text-foreground">Message received</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Thank you for reaching out. One of our advisors will get back to you
          within one business day.
        </p>
        <CompanyContactLinks className="justify-center" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
    >
      <div className="border-b border-border pb-4"><p className="mb-2 text-sm font-medium text-foreground">Contact OiK directly</p><CompanyContactLinks /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name" className="text-foreground">Full name</Label>
          <Input id="name" name="name" className="text-foreground" required placeholder="Adaeze Okafor" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-foreground">Email</Label>
          <Input id="email" name="email" type="email" className="text-foreground" required placeholder="Your email address" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone" className="text-foreground">Phone / WhatsApp</Label>
        <Input id="phone" name="phone" className="text-foreground" required placeholder="Your phone or WhatsApp number" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="message" className="text-foreground">Message</Label>
        <Textarea
          id="message"
          name="message"
          className="text-foreground"
          required
          rows={4}
          placeholder="Tell us what you're looking for — budget, preferred location, timeline…"
        />
      </div>
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {status === 'error' && (
        <p className="rounded-lg bg-error/10 px-4 py-3 text-sm text-error">{error}</p>
      )}
      <Button
        type="submit"
        disabled={status === 'sending'}
        className="w-full rounded-full py-6 text-base"
      >
        {status === 'sending' ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" /> Send Message
          </>
        )}
      </Button>
    </form>
  );
}
