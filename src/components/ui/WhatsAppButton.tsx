'use client';

import { MessageCircle } from 'lucide-react';
import { siteConfig, whatsappLink } from '@/lib/site-config';

export function WhatsAppButton() {
  return (
    <a
      href={`${whatsappLink}?text=${encodeURIComponent(`Hi, I have a query about ${siteConfig.name} products`)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 z-40 w-14 h-14 bg-green-500 hover:bg-green-600 text-white rounded-full shadow-lg hover:shadow-xl flex items-center justify-center transition-all hover:scale-110 animate-float"
      aria-label="Chat on WhatsApp"
    >
      <MessageCircle className="w-6 h-6" />
    </a>
  );
}
