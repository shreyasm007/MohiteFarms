import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAdminUser } from '../src/lib/supabase/admin.ts';
import { safeRedirect } from '../src/lib/safe-redirect.ts';
import { validOrderRequest } from '../src/lib/order-validation.ts';
import { emailLink, phoneDigits, phoneLink, siteConfig, whatsappLink } from '../src/lib/site-config.ts';

test('public contact links use the configured business details', () => {
  assert.equal(phoneDigits, siteConfig.phone.replace(/\D/g, ''));
  assert.equal(phoneLink, `tel:+${phoneDigits}`);
  assert.equal(whatsappLink, `https://wa.me/${phoneDigits}`);
  assert.equal(emailLink, `mailto:${siteConfig.email}`);
});

test('admin access fails closed and matches exact configured user IDs', () => {
  const previous = process.env.ADMIN_USER_IDS;
  delete process.env.ADMIN_USER_IDS;
  assert.equal(isAdminUser('user-1'), false);
  process.env.ADMIN_USER_IDS = 'user-1, user-2';
  assert.equal(isAdminUser('user-2'), true);
  assert.equal(isAdminUser('user-3'), false);
  if (previous === undefined) delete process.env.ADMIN_USER_IDS;
  else process.env.ADMIN_USER_IDS = previous;
});

test('redirects remain local', () => {
  assert.equal(safeRedirect('/admin/products?x=1'), '/admin/products?x=1');
  for (const value of ['https://example.com', '//example.com', '/\\example.com', '/\n/example.com']) {
    assert.equal(safeRedirect(value), '/');
  }
});

test('order validation rejects invalid quantities, duplicates and addresses', () => {
  const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const address = { name: 'Customer', phone: '9876543210', address_line1: 'Address', city: 'Sangli', state: 'Maharashtra', pincode: '416001' };
  assert.equal(validOrderRequest([{ variant_id: id, quantity: 1 }], address), true);
  for (const quantity of [0, -1, 1.5, 101, '1']) {
    assert.equal(validOrderRequest([{ variant_id: id, quantity }], address), false);
  }
  assert.equal(validOrderRequest([{ variant_id: id, quantity: 1 }, { variant_id: id.toUpperCase(), quantity: 1 }], address), false);
  assert.equal(validOrderRequest([{ variant_id: id, quantity: 1 }], { ...address, pincode: 'bad' }), false);
});