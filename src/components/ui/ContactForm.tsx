'use client';

import { WHATSAPP_LINK } from '@/lib/utils';

export function ContactForm() {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const message = [
      `Name: ${form.get('name')}`,
      `Phone: ${form.get('phone')}`,
      form.get('email') ? `Email: ${form.get('email')}` : '',
      `Message: ${form.get('message')}`,
    ].filter(Boolean).join('\n');
    window.open(`${WHATSAPP_LINK}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-sand/50 p-6 space-y-4">
      <label className="block"><span className="input-label">Your Name</span><input name="name" type="text" className="input-field" placeholder="Full name" required /></label>
      <label className="block"><span className="input-label">Phone Number</span><input name="phone" type="tel" className="input-field" placeholder="+91 XXXXX XXXXX" required /></label>
      <label className="block"><span className="input-label">Email (optional)</span><input name="email" type="email" className="input-field" placeholder="your@email.com" /></label>
      <label className="block"><span className="input-label">Message</span><textarea name="message" className="input-field min-h-[120px] resize-y" placeholder="How can we help you?" required /></label>
      <button type="submit" className="btn-primary w-full py-3">Continue to WhatsApp</button>
    </form>
  );
}