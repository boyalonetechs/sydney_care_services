# Sydney Care

**Personalised aged care support at home and in the community.**

Sydney Care is a Next.js marketing site for an aged-care provider offering home and community
support, retirement living and residential aged care. The visual direction and content structure
are inspired by the [Bolton Clarke](https://www.boltonclarke.com.au/) reference site.

---

## Overview

- Thoughtful, personalised support that helps people feel safe, connected and confident.
- A calm, warm brand system built around a cream/sage/gold palette.
- A responsive hero section with clear calls to action and social proof.

## Tech Stack

| Layer      | Choice                                             |
| ---------- | -------------------------------------------------- |
| Framework  | Next.js 16.5 (App Router)                          |
| UI         | React 19                                           |
| Language   | TypeScript                                         |
| Styling    | Tailwind CSS 4 (`@tailwindcss/turbopack`)          |
| Compiler   | React Compiler                                     |
| Linting    | ESLint (`eslint-config-next`)                      |

## Getting Started

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

```bash
npm run dev      # Start the development server
npm run build    # Create a production build
npm start        # Run the production build
npm run lint     # Run ESLint
```

### Backend

The site is backed by a Rust (Axum + PostgreSQL) API and transactional email worker in
[`backend/`](./backend). The frontend proxies `/api/*` to the backend through `API_INTERNAL_URL`
(default `http://127.0.0.1:8080`, configured in `.env.local`) so admin session cookies remain
same-origin. `/admin` requires a staff login at `/admin/login`.

Quick start:

```bash
docker compose -f backend/docker-compose.yml up -d   # Postgres
cp backend/.env.example backend/.env                 # add RESEND_API_KEY for live email
cd backend
cargo run --bin sydney-care-seed                    # idempotent catalog + admin account
cargo run --bin sydney-care-api                     # API on :8080
cargo run --bin sydney-care-worker                  # email outbox worker (Resend)
```

The seed binary loads the real service and blog catalog content plus carers and the initial staff
account. It does not create demo referrals, clients, appointments, messages or notifications, so
the admin views start empty and populate from live submissions and staff actions. Public
“Book An Appointment” submissions create a pending appointment (and a new client when needed) in
admin Appointments with the preferred day, time, contact number and notes, rather than a referral. Local admin
credentials seeded by default: `amara@sydneycare.local` / `AmaraDev!2026`. See
[`backend/README.md`](./backend/README.md) for configuration, API routes, email templates, tests
and production notes, and [`docs/sydney-care-backend-plan.md`](./docs/sydney-care-backend-plan.md)
for the full architecture plan.

A separate **Client & Family Portal** lives at `/portal` with its own
`client_accounts` / `client_sessions` tables and `sydney_client_session` cookie, independent of
staff auth. Clients verify their email before activation, then see upcoming and past appointments
(without internal care notes), can update contact details and request reschedules or
cancellations. Staff review pending requests inside the admin Appointments view. Transactional
email (verification, welcome, password reset, booking/confirmation, portal change requests and
optional reminders) is delivered through Resend via the durable outbox worker.

## Project Structure

```
src/
├── app/
│   ├── layout.tsx        # Root layout, fonts and metadata
│   ├── page.tsx          # Home route
│   ├── about/
│   │   └── page.tsx      # About route
│   ├── blog/
│   │   └── page.tsx      # Blog archive route
│   ├── contact/
│   │   └── page.tsx      # Contact route
│   ├── team/
│   │   └── page.tsx      # Team route
│   ├── services/
│   │   └── page.tsx      # Services route
│   ├── globals.css       # Brand tokens and font wiring
│   └── favicon.ico
└── components/
    ├── Footer.tsx          # Site footer (navigation, socials, newsletter)
    ├── Navbar.tsx          # Shared responsive nav + mobile hamburger menu
    ├── CareHeartIcon.tsx   # Shared heart icon
    ├── about/
    │   ├── AboutHeroSection.tsx   # About hero
    │   ├── OurStorySection.tsx    # Story intro + stats
    │   ├── MissionVisionSection.tsx # Mission & vision cards
    │   ├── OurValuesSection.tsx   # Values grid with imagery
    │   └── AppointmentSection.tsx # Appointment request form
    ├── blog/
    │   └── BlogArchivePage.tsx # Blog archive listing
    ├── contact/
    │   ├── ContactPageSection.tsx   # Contact hero + message form
    │   └── DedicatedSupportSection.tsx # Email / phone / visit cards
    ├── team/
    │   ├── TeamHeroSection.tsx      # Team hero
    │   ├── AboutTeamBanner.tsx      # Team intro banner
    │   ├── TeamValuesSection.tsx    # Team values cards
    │   └── TeamDirectorySection.tsx # Team member directory
    ├── services/
    │   ├── ServicesHeroSection.tsx     # Services hero
    │   ├── OurFocusSection.tsx         # Focus area cards
    │   └── EverydayServicesSection.tsx # Everyday service grid
    └── home/
        ├── page.tsx            # Hero section (headline, CTAs, social proof)
        ├── WelcomeSection.tsx  # "Welcome" intro section
        ├── ServicesSection.tsx # Services grid (6 cards)
        ├── WhyChooseUsSection.tsx # "Why families choose us" pillars
        ├── ProcessSection.tsx     # Getting-started steps
        ├── ServiceAreaSection.tsx # Service area / coverage
        ├── ActionCardsSection.tsx # Rights & safety / referrals cards
        ├── TestimonialsSection.tsx # Testimonial carousel
        ├── TeamSection.tsx        # Team members grid
        ├── BlogSection.tsx        # Blog post cards
        ├── WellnessCtaBanner.tsx  # Full-width call-to-action banner
        └── EnquiryCtaSection.tsx  # Enquiry call-to-action
```

## Design System

Brand tokens are defined in `src/app/globals.css` via Tailwind's `@theme`.

| Token               | Value     | Usage                 |
| ------------------- | --------- | --------------------- |
| `brand-cream`       | `#f4f1ea` | Page background       |
| `brand-dark`        | `#1e5245` | Primary text/buttons  |
| `brand-darkHover`   | `#163f35` | Button hover state    |
| `brand-sage`        | `#9dbbae` | Accents and icons     |
| `brand-gold`        | `#b89f5d` | Eyebrow rule          |
| `brand-text`        | `#2a3632` | Body text             |
| `brand-muted`       | `#7d8a85` | Secondary text        |

**Fonts** (loaded with `next/font`):

- **Plus Jakarta Sans** — `font-sans`, used for UI and body copy.
- **Playfair Display** — `font-serif`, used for the wordmark.

## Hero Section

`src/components/home/page.tsx` contains the `HeroPage` component, which includes:

- A headline — *Support that makes life better* — with a supporting subheadline.
- Primary ("Explore our services") and secondary ("Make An Enquiry") buttons.
- Client-avatar social proof with a 5-star rating.
- A portrait image with a floating "Support built around you" card.

The top navigation — wordmark, Home / About Us / Services / Blog links and a "Contact Us"
call-to-action — is a separate `Navbar` component in `src/components/home/Navbar.tsx`.

## Services

The site is structured around the three core aged-care offerings:

1. **Home and Community Support** — home nursing, assistance and allied health.
2. **Retirement Living** — independent to low-care lifestyle communities.
3. **Residential Aged Care** — medium to high care with 24/7 nursing.

Specialised services include specialist dementia support, respite and palliative care, veterans
support, and digital independence tools.

## Reference

Content and visual direction are inspired by [Bolton Clarke](https://www.boltonclarke.com.au/).
