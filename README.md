# Praja Vishwas Party (proposed) : website and admin control room

Public website in Telugu and English, plus a private control room for the party team.
Built with Next.js 16, React 19, Tailwind CSS 4 and TypeScript.

> The party is **proposed** until the Election Commission of India registers it.
> The site says so everywhere and takes **no money of any kind**.

## What is inside

**Public website** (`/te/...` and `/en/...`, Telugu is the default)

- Home, About, Our ideas, News, Events, Transparency, Contact
- Join (free membership), Founding members (the first 100 needed for ECI registration), Volunteer
- Core team: 11 roles, each with its own page and application form
- Report a problem: public grievance form with a ticket number and a status check
- Privacy notice and Terms (drafts, to be checked by a lawyer)
- Every sign-up checks the mobile number with a one-time SMS code

**Admin control room** (`/admin`)

| Screen | What it does |
| --- | --- |
| Dashboard | Members today and this week, growth chart, by state and district, work waiting, founding-member progress |
| Members | Search and filter everyone; open a member to add notes and change status |
| Verification desk | Check each voter ID on the ECI electoral search, then verify, ask for info or reject |
| Founding members | Board that tracks each founder from sign-up to notarised affidavit |
| Core team hiring | Board by stage, scorecards (1 to 5) from each panel member, notes; only the founder makes final decisions |
| Messages | Contact form inbox |
| Team and roles | Add staff with a role and an area (state or district) |
| Audit log | Every sign-in and change, who and when |
| Export | CSV download, founder only, watermarked with who exported it |
| Team room | Chat rooms that follow the committees (whole team, leadership, each state, each district) with voice and video calls |
| Organisation | State → district → constituency → mandal/ward → village → booth, with an in-charge for each unit and booth coverage |
| Events | Create events in Telugu and English, publish them on the website, staff them with volunteers |
| Volunteers | Filter volunteers by skill and district, give tasks, track them to done |
| Grievance desk | Public complaints with ticket numbers; status, public updates the person can see, internal notes |
| News and content | Write news posts and change the notice bar and founder's message without a developer |

Roles: Founder, State coordinator, District coordinator, Verification officer, Recruitment panel.
Each person only sees their own state or district. Verification officers see masked phone and voter ID numbers.

## Run it on your computer

```bash
npm install
cp .env.example .env.local     # then fill in the values
npm run dev                    # http://localhost:3000
```

For a quick local test without SMS, leave `MSG91_AUTH_KEY` empty: the code shows on screen.
For admin login on plain `http://localhost` in production mode, set `PVP_INSECURE_COOKIES=1`.

```bash
npm run build && npm start     # production mode
npm run lint
```

## Data

- **With `DATABASE_URL` set** (production, e.g. Vercel): data lives in Supabase Postgres in Mumbai,
  table `pvp.store` from `supabase/migrations/001_pvp_store.sql` (team chat in `pvp.chat`, `002_pvp_chat.sql`). Writes run in locked database
  transactions, so many servers can write at once safely. The public API keys cannot read it.
- **Without it** (your own computer): one local file, `.data/db.json` (never commit it).

This launch-phase design suits tens of thousands of records. When membership grows beyond that,
move to the normalised tables in `supabase/future-normalised-schema.sql`.

## Before going live (checklist)

- [ ] Domain bought and pointed to the host
- [ ] `SESSION_SECRET`, `OTP_PEPPER`, strong `ADMIN_PASSWORD` set
- [ ] MSG91 account with a DLT-registered SMS template (demo mode off)
- [ ] Supabase (Mumbai) set up with `supabase/migrations/001_pvp_store.sql` and `DATABASE_URL` set
- [ ] Telugu text checked by a native editor
- [ ] Privacy notice and Terms checked by a lawyer (DPDP Act 2023)
- [ ] Founder photo, founder message and real office address added
- [ ] Founder approval to publish

## Folder map

```
src/app/[lang]/        public pages
src/app/admin/         control room
src/app/actions.ts     form handlers (server)
src/components/        header, footer, forms
src/content/           all words on the site: en.ts, te.ts, legal.ts
src/lib/               data, OTP, validation, admin auth and roles
supabase/schema.sql    production database
```

To change any wording, edit `src/content/en.ts` and `src/content/te.ts`.
