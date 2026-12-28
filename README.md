# Digital Marketplace

A Telegram Mini App marketplace starter built with React, TypeScript, Vite and Tailwind CSS.

## First release

- Email services: legitimate business email setup, custom-domain mailboxes and migration.
- Business leads: consent-based, lawfully sourced business contact data.
- Gift cards: authorized gift-card listings only.
- Responsive dark interface designed for Telegram Web Apps.

This is a starter UI, not a live store. Checkout, payment verification, seller onboarding and Telegram authentication must be connected and tested before accepting orders or money.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite.

## Environment

Set the Supabase project URL and publishable key in `.env` when the backend is ready. Never put a Supabase service-role or secret key in frontend environment variables.

## Deploy

Deploy the Vite app to Vercel or another static hosting provider. Set the build command to `npm run build` and output directory to `dist`. Configure the deployed HTTPS URL as the Telegram Mini App URL with BotFather.

## Database

The initial SQL draft is in `supabase/schema.sql`. Review and apply it in your own Supabase project only after configuring authentication and reviewing the RLS policies.

## Compliance and trust

Do not list stolen, compromised, or unauthorized accounts; OTP interception or security bypass services; or unlawfully collected personal data. Only list services and digital goods you are authorized to provide. Display clear product terms, refund rules and seller verification details.
