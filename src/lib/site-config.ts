export const siteConfig = {
  name: 'PureOrigin',
  owner: 'Shubham Mohite',
  email: 'contact@mohitefarms.com',
  phone: '+91 8530345575',
} as const;

export const phoneDigits = siteConfig.phone.replace(/\D/g, '');
export const phoneLink = `tel:+${phoneDigits}`;
export const emailLink = `mailto:${siteConfig.email}`;
export const whatsappLink = `https://wa.me/${phoneDigits}`;