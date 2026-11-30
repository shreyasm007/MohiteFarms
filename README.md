# PureOrigin — E-Commerce Platform

A full-stack e-commerce website for **PureOrigin**, a farmer-led Maharashtra brand led by Shubham Mohite and selling Khapli wheat and Shalu jowar products. Built with Next.js, TypeScript, Tailwind CSS, Supabase, and Razorpay.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS |
| State | Zustand (cart), React Server Components |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (Google OAuth + Phone OTP) |
| Storage | Supabase Storage (product images) |
| Payments | Razorpay (online + COD) |
| Deployment | Vercel |

## Features

### Customer-Facing
- 🏠 Premium homepage with hero, featured products, and brand story
- 🛍️ Product listings with category filtering
- 📦 Product detail pages with pack-size variants, prices, and live stock
- 🛒 Persistent cart (localStorage via Zustand)
- 🔐 Authentication required for checkout (Google / Phone OTP)
- 📍 Delivery address form with validation
- 🚚 Configurable shipping charges (free above threshold)
- 💳 Razorpay payments (UPI, cards, net banking, wallets)
- 💵 Cash on Delivery option (configurable)
- ✅ Order confirmation with details
- 📋 Order history (My Orders)
- ℹ️ About Us, FAQs, Contact, WhatsApp integration
- 📄 Shipping, Returns, Privacy, and Terms policies

### Admin Dashboard (`/admin`)
- 📊 Dashboard with stats (products, orders, revenue, low stock)
- ➕ Add/Edit/Delete products
- 📸 Image upload to Supabase Storage
- 📐 Manage pack sizes, prices, and inventory per variant
- 📦 View and manage orders (update status, add tracking)
- 🚚 Configure shipping charges and COD settings

### Security
- ✅ Server-side Razorpay signature verification
- ✅ Webhook handler for payment events
- ✅ Never exposes secret keys to the client
- ✅ Never marks unverified orders as paid
- ✅ Row-Level Security (RLS) on all tables
- ✅ Admin routes protected via middleware

## Getting Started

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project
- A [Razorpay](https://razorpay.com) account
- A [Google Cloud](https://console.cloud.google.com) project (for OAuth)

### 1. Clone and Install

```bash
git clone <repo-url>
cd MohiteFarms
npm install
```

### 2. Set Up Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run `supabase/schema.sql` (creates tables, RLS, and seed data)
3. Then run `supabase/setup.sql` and `supabase/security.sql`. For an existing deployment, run `supabase/security.sql` as a migration before deploying these changes.
   If a required table is missing, verify that the SQL Editor project reference matches the host in `NEXT_PUBLIC_SUPABASE_URL`. Do not rerun `schema.sql` on an existing or partially initialized database: it creates tables and sample data and is not a repeatable migration.
4. **Storage**: Go to Storage → Create bucket `product-images` (set to public)
   Remove any Storage policies that allow anonymous or authenticated users to insert, update, or delete objects in this bucket, including broad policies applying to all buckets. Uploads go through the admin API.
5. **Auth Providers**:
   - Enable **Google** provider (add Client ID and Secret from Google Cloud)
   - Enable **Phone (OTP)** provider (configure Twilio or similar)
6. **URL Configuration**: Add your app URL to redirect URLs

### 3. Set Up Razorpay

1. Sign up at [razorpay.com](https://razorpay.com)
2. Get your Key ID and Key Secret from Dashboard → Settings → API Keys
3. Set up a webhook at Dashboard → Webhooks:
   - URL: `https://your-domain.com/api/razorpay/webhook`
   - Events: `payment.captured`, `payment.failed`, `refund.created`
   - Copy the webhook secret

### 4. Configure Environment

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ADMIN_USER_IDS=your-supabase-user-id
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your-razorpay-secret
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 5. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Admin Access

1. Sign in with your Google account or phone number
2. Navigate to `/admin`
3. In Supabase Authentication → Users, copy your account's user ID. Set `ADMIN_USER_IDS` to that ID in `.env.local` and in your deployment environment, then restart or redeploy. Multiple IDs can be separated by commas. Without this setting, admin access is denied.
4. Ensure the Supabase URL is the project root (for example `https://your-project.supabase.co`), not a `/rest/v1` URL. Configure Google in Supabase Auth and add the application callback URL under Auth URL Configuration.

### Add Available Products

1. Complete the Supabase setup above and sign in, then open `/admin/products/new`. The schema includes sample products and stock; review, update, or deactivate them before selling.
2. Enter the product name, description, category, and images. The slug is generated from the name.
3. Under **Pack Sizes & Pricing**, select **Add Variant** and enter its pack size, weight in grams, price, and a stock quantity greater than zero. Add more variants for other pack sizes.
4. Keep **Active (visible in store)** checked. Optionally select **Featured on homepage**, then choose **Create Product**.
5. To replenish stock later, open `/admin/products`, edit the product, update its variant stock, and save. A variant with zero stock cannot be purchased.

## Deployment on Vercel

### 1. Push to GitHub
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) and import your repository
2. Add all environment variables from `.env.local` to Vercel's Environment Variables
3. Update `NEXT_PUBLIC_APP_URL` to your production URL
4. Deploy

### 3. Post-Deployment
1. In Vercel, assign `pureorigin-farm.vercel.app` to the project and set `NEXT_PUBLIC_APP_URL` to `https://pureorigin-farm.vercel.app` in the production environment, then redeploy. The app's Google sign-in callback is based on the browser's current origin.
2. In Supabase Auth URL Configuration, set the Site URL to `https://pureorigin-farm.vercel.app` and add `https://pureorigin-farm.vercel.app/auth/callback` to the redirect allowlist. Keep `http://localhost:3000/auth/callback` for local development.
3. Configure the Razorpay webhook URL as `https://pureorigin-farm.vercel.app/api/razorpay/webhook` when setting up payments.
4. The Google Cloud OAuth callback remains the Supabase project's `https://<project-ref>.supabase.co/auth/v1/callback`; changing the website domain does not change it.

## Project Structure

```
src/
├── app/
│   ├── (pages)
│   │   ├── page.tsx              # Homepage
│   │   ├── products/             # Product listing & detail
│   │   ├── cart/                 # Shopping cart
│   │   ├── checkout/             # Checkout flow
│   │   ├── auth/                 # Login & OAuth callback
│   │   ├── orders/               # User's order history
│   │   ├── order-confirmation/   # Order success page
│   │   ├── about/                # About Us
│   │   ├── faq/                  # FAQs
│   │   ├── contact/              # Contact page
│   │   └── policies/             # Shipping, Returns, Privacy, Terms
│   ├── admin/                    # Admin dashboard
│   │   ├── products/             # Product CRUD
│   │   ├── orders/               # Order management
│   │   └── shipping/             # Shipping config
│   └── api/
│       ├── razorpay/             # Create order, verify, webhook
│       ├── orders/               # COD order creation
│       └── admin/                # Admin CRUD APIs
├── components/
│   ├── layout/                   # Header, Footer
│   ├── products/                 # ProductCard, ProductDetail, Filter
│   ├── admin/                    # ProductForm, OrderStatusUpdater
│   └── ui/                       # WhatsAppButton
├── lib/
│   ├── supabase/                 # Client, server, middleware utils
│   ├── store/                    # Zustand cart store
│   ├── types.ts                  # TypeScript types
│   └── utils.ts                  # Utility functions
└── middleware.ts                  # Route protection
```

## Customization

### Update Contact Info
- Update the name, owner, email, and phone in `src/lib/site-config.ts`. Phone and WhatsApp links are derived from the same number; confirm it is registered with WhatsApp.
- Update the Google Maps embed in the About page

### Admin Access Control
Admin access is restricted by `ADMIN_USER_IDS` on both admin pages and APIs. Do not use a public `NEXT_PUBLIC_` prefix for this setting. Review existing Supabase Storage policies and remove any direct client write access to `product-images`.

### Payment Operations
Configure `RAZORPAY_WEBHOOK_SECRET` and a `payment.captured` webhook before accepting online payments. Online checkout does not reserve stock while payment is in progress; paid orders with insufficient stock receive a shortage note and require manual follow-up. Refunds must currently be tracked manually in Razorpay.

## License

Private — All rights reserved.
