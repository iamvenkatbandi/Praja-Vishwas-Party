# Praja Vishwas Party: website and admin control room

Public website in Telugu and English, plus a private control room for the party team.
Built with Vite, React 19, React Router, Tailwind CSS 4 and TypeScript, the same way as Scripta House:
a single-page app in the browser, with one small server function (`/api`) for the database, sign-in, OTP and the team room.

> The party is **not yet registered** with the Election Commission of India. The site says registration is
> pending, never says or implies that the party is registered, and takes **no money of any kind**.

## What is inside

**Public website** (`/te/...` and `/en/...`, Telugu is the default)

- Home, About, Our ideas, News, Fact check, Events, Transparency, Contact
- Join (free membership), Volunteer
- Report a problem: public grievance form with a ticket number and a status check
- Privacy notice and Terms (drafts, to be checked by a lawyer)
- Every sign-up checks the mobile number with a one-time SMS code

**Admin control room** (`/admin`)

| Screen | What it does |
| --- | --- |
| Dashboard | Members today and this week, growth chart, by state and district, work waiting, founding-member progress |
| Members | Search and filter everyone; open a member to add notes, change status and track a founding member's affidavit |
| Referrals | Every member has a personal link (/join/CODE). Shows who brought in whom, how many of them are verified, and lets staff copy a member's link. Members get their own link and count at /invite with their member number and mobile |
| Verification desk | Four checks for each new member (mobile confirmed, details right, voter ID on the ECI roll, not registered twice), each with who did it and when. Then verify, ask the member for information, or reject with a reason, and tell the member on WhatsApp. "Verify" works only when every check has passed. Decisions can be reopened; the full history stays on the member page. The founder can make a voter ID compulsory |
| Member photos | Optional. Members add a photo while joining, or later at /photo with their member number and mobile; staff can also add one on the member page. A photo sent from the website is used only after someone accepts it (Verification desk > New photos). Never shown on the public website |
| Messages | Contact form inbox |
| Team and roles | Add staff with a role and an area (state or district) |
| Audit log | Every sign-in and change, who and when |
| Export | CSV download, founder only, watermarked with who exported it |
| Team room | Chat rooms that follow the committees (whole team, leadership, each state, each district) with voice and video calls |
| Organisation | State → district → constituency → mandal/ward → village → booth, with an in-charge for each unit and booth coverage |
| IT Team | Opened from its box in the Party Chart (Departments). The main party's social media accounts, and the teams that run them |
| Social Media Wing | The wing's daily work, in the left menu for the founder and the people with a social media login. Today (posts to approve, post, change or take down; quiet accounts; which places posted), Calendar (many posts can be pasted from a sheet), Posts (words for each app, pictures, checks, approval, links, result) and Accounts (who runs each account; never a password). The IT Team makes and approves the main party's posts and chooses which states and constituencies get them; each state's team makes its own. A constituency lead opens a post on the phone, saves the pictures, adds a line about their own place (two places cannot use the same line, because apps limit identical posts), posts it and pastes the link. Nothing is posted by the website itself. The rules are in `src/lib/social.ts`. Needs `009_pvp_social.sql`; until then only the Team map works |
| Social Media Wing, more tabs | Local news (a constituency sends photos and a few lines; the state team makes a post from it, which still needs checks and approval, or tells the sender why not), Replies (hard questions: the team writes the answer, a lead approves it, the place posts it; false news goes to the Fact check desk and fake accounts or threats to the Legal Wing, which see them on their own page; somebody's own problem is not written down but sent to the public problem page), Ready answers in Telugu and English (first drafts in `src/content/social-answers.ts`; nobody can use one before a lead approves it) and Weekly report for the leads (followers and views are typed once a week under Accounts; the rest is counted). The rules are in `src/lib/social-more.ts`. Needs `010_pvp_social_more.sql` |
| Social Media Wing, Mandals and villages | Trained supporters post on Instagram and X from a phone page without a login (`/local#code`, Telugu and English, words in `src/content/social-local.ts`). A constituency lead adds each mandal or village and sends its secret link; a new person or a new link stops the old one. The page shows only approved posts of the last week that were sent to the villages, and tells them when a post must come down. Rules in `src/lib/social-local.ts`. Needs `011_pvp_social_local.sql` |
| Social Media Wing, Election time | The founder or a state lead switches it on with the voting day and area. For the last 48 hours before voting ends, places there get no words and can save nothing, and every new post must say whether it is a paid advertisement. The rules and their sources are in `src/content/social-election.ts`: a lawyer must confirm them before each election |
| Social Media Wing, Team map | The last tab, also opened from its box in the Party Chart. The organisation map, from the state to the village: accounts, people and jobs at each level (`src/lib/social-map.ts`). At each level staff add teams and appoint people to their jobs (a constituency, mandal or village not in the party chart yet is added to it). The IT Team's and the wing's own teams are the Founder's; coordinators add teams in their own area. An area's team starts with the jobs of its level. The first teams are in `src/lib/org-plan.ts` (`socialTeams`) and are added to the live chart once |
| Legal Wing | The wing's daily work, in the left menu. Today (emergencies with their response times, dates of the next 7 days, late work), Help calls, Cases (diary, next date, proof, lawyer and stand-in) and Notices and filings. Only for party members, on party matters. A case is open only to its lawyer, stand-in and helpers, the legal heads of its area and the founder; the helpline sees the call, stage and dates; coordinators see only numbers. A lawyer must first say that they have no link with the other side. Each opening is in the audit log, by case number. The rules are in `src/lib/legal.ts`; the data is in its own tables (`006_pvp_legal.sql`), never in `pvp.store` |
| Legal Wing, more tabs | Costs (asked in a case, approved and marked as paid by the Legal Fund in-charge, who sees only case numbers; nobody but the founder decides on their own; it is only a record), Ready papers (letters, replies and guides in Telugu and English; lawyers see one only after the name of the senior lawyer who read it is written, and a changed paper is a draft again; first drafts in `src/content/legal-papers.ts`), Lawyers (Bar Council check, police stations covered, open cases, training) and Weekly report (numbers only, made from the cases). Lawyers and Ready papers need `007_pvp_legal_more.sql` |
| Legal Wing, Elections | Candidates' nomination papers: a legal head adds the candidate and names two lawyers, and a paper is ready only when both have marked it correct; a correction clears both checks. The first checklist for each kind of election, with its sources, is in `src/content/legal-elections.ts`; a person types the last day to file. Polling day calls: the helpline or a legal head writes down a booth problem and gives it to a lawyer, who writes what was done. The rules are in `src/lib/legal-elections.ts`. Needs `008_pvp_legal_elections.sql` |
| Legal Wing, Team map | The last tab, also opened from its box in the Party Chart. For party leaders and members, on party matters only. The wing's committee, Advisers' Panel, six teams (`legalTeams` in `src/lib/org-plan.ts`), the zones with their districts (`legalZones` in `src/lib/legal-map.ts`), then the posts in each state, district, constituency and mandal (`src/lib/legal-map.ts`). Teams are added and people appointed as on the Social Media Wing page |
| IT Wing | Opened from its box in the Party Chart. Volunteers for tools, member data, cyber safety, phone help and training; not the IT Team, which is the department. The wing's committee, Advisers' Panel, seven teams (`itWingTeams` in `src/lib/org-plan.ts`), a head for each of the Legal Wing's zones, then the posts from state to village (`src/lib/it-map.ts`). Teams are added and people appointed as on the Social Media Wing page |
| Professionals Wing | The wing's daily work, in the left menu. Today, Questions (one question, one expert, one answer in 7 days; red when no expert is found in 2 days; the person is called once more a month after closing), Service Days (one free day in a mandal: experts who said yes, then only how many came and got help), Experts (professionals who agreed to give time; serving government staff are never written down, and only people whose job and degree were checked get questions; a ready list for floods, asked again after 90 days), Council voters (only numbers), Teams (town circles, Expert Teams, village and ward contacts in green, yellow or red) and Monthly report (the wing's 5 numbers by district, without names). Election time stops taking names for loans and schemes, and a Service Day then needs a yes from the Legal Wing. The Grievance desk can pass a complaint on. Rules in `src/lib/professionals.ts`. Needs `013_pvp_wings_more.sql` |
| Between the wings | On an open problem of the Farmers, Students, Youth, Professionals and Women's Wings: pass it to the wing it belongs to (it moves with its number, diary and files, and the first wing keeps only the number and where it went), or ask the Professionals Wing for an expert (the person's name and number stay in the first wing, and the answer comes into its diary). Closed records are never passed on. `src/lib/wing-pass.ts`, `server/wing-pass.ts` |
| Professionals Wing, Team map | The last tab, also opened from its box in the Party Chart. For doctors, teachers, engineers, IT staff, lawyers, accountants and farm experts; serving government staff cannot join. The wing's committee, Advisers' Panel, eleven teams (`professionalsTeams` in `src/lib/org-plan.ts`), a head, Expert Link, trainer and Council Elections in-charge for each of the Legal Wing's zones, then the posts from state to village and the professional circles of towns (`src/lib/professionals-map.ts`). A circle is kept under the constituency it is in. Expert Teams and Ward Contacts have no team here: add a seat to the mandal's or constituency's team. Teams are added and people appointed as on the Social Media Wing page |
| Women's Wing | The wing's daily work, in the left menu. Today, Help calls (savings groups, health, small business, legal rights; one record for all women with the same problem, answered in 7 days), Private help (violence at home, harassment, dowry, online abuse: first whether she is safe now, then five steps with a call after 2 days and after 1 month; lists show only the number, each opening is written down, no files, no printing, never passed on), Meetings (only how many came), Women leaders (training of women who want to contest, 3 ready in each constituency), Teams (village, ward and booth, in green, yellow or red; a held meeting counts) and Monthly report (never counts private help). Private help takes a name only where a Safety in-charge has a login; nothing is written about a girl below 18. `src/lib/women.ts`, `server/women.ts` |
| Women's Wing, Team map | The last tab, also opened from its box in the Party Chart. Every post is held by a woman. The wing's committee, Advisers' Panel, twelve teams (`womensTeams` in `src/lib/org-plan.ts`), a head, trainer, counsellor, Candidates' Guide and woman lawyer for each of the Legal Wing's zones, then the posts from state to village and town ward (`src/lib/women-map.ts`). A ward's team is kept under the constituency it is in. Booth women are recorded in the booth's own committee. The head of each area's team is the same woman as the Women's Wing seat on that area's committee. Private problems are kept only in Private help. Teams are added and women appointed as on the Social Media Wing page |
| Workers' Wing | Opened from its box in the Party Chart. For building, transport, gig, market, factory, shop, home and cleaning workers. It is not a trade union. The wing's committee, Advisers' Panel, eight teams for kinds of work and six that help every worker (`workersTeams` in `src/lib/org-plan.ts`), a head, trainer, labour lawyer, safety guide and woman leader for each of the Legal Wing's zones, then the posts from state to village and the work groups of towns (`src/lib/workers-map.ts`). A work group is kept under the constituency it is in. Ward Workers' Leaders have no team here: add a seat to the constituency's team. Workers in booth teams are recorded in the booth's own committee. Private problems are not kept here. Teams are added and people appointed as on the Social Media Wing page |
| Traders and Small Business Wing | Opened from its box in the Party Chart. For every shop, street vendor, small hotel, service and small factory that is already running. It never collects money from shops. The wing's committee, Advisers' Panel, eight teams for kinds of business and seven that help every business (`tradersTeams` in `src/lib/org-plan.ts`), a head, trainer, tax guide, loan guide and woman leader for each of the Legal Wing's zones, then the posts from state to village and the market groups of towns (`src/lib/traders-map.ts`). A market group is kept under the constituency it is in. Ward Traders' Leaders have no team here: add a seat to the constituency's team. Traders in booth teams are recorded in the booth's own committee. Private problems are not kept here. Teams are added and people appointed as on the Social Media Wing page |
| Farmers Wing | The wing's daily work, in the left menu, for every land owner, tenant farmer and farm worker. Today, Help calls (an answer in 7 days), Crop damage (one record for each field: visit in 24 hours, an insured farmer's report in 72 hours, survey, answer, photos), Family support (closed records, only for the Family support in-charges, the Wing President and the founder), Buying centres, Village meetings, Teams (local leaders without a login, and which are quiet) and Monthly report (the wing's 5 numbers by district, without names). The person must agree and be 18 or older; Aadhaar and bank account numbers are refused; a person's details can be removed for good; opening a record is in the audit log by its number (FW-00001). Election time stops taking names for loans and tenant papers. The Grievance desk can pass a complaint on, and the person keeps the ticket. Rules in `src/lib/farmers.ts`, parts for the other community wings in `src/lib/wing-work.ts` and `server/wing-work.ts`. Needs `012_pvp_wings.sql` |
| Farmers Wing, Team map | The last tab, also opened from its box in the Party Chart. For land owners, tenant farmers and farm workers, on everything about farming. The wing's committee, Advisers' Panel, eight teams (`farmersTeams` in `src/lib/org-plan.ts`), a head and three Lead Crop Farmers for each of the Legal Wing's zones, then the posts from state to village (`src/lib/farmers-map.ts`). Hyderabad district is all city, so the plan does not count it. Teams are added and people appointed as on the Social Media Wing page |
| Students Wing | The wing's daily work, in the left menu, for every student. Today, Help calls (fees, scholarships, hostels, buses, exams, admissions; an answer in 7 days; students of one college with the same problem share one record), Private help (ragging, harassment, stress: closed records, only for the safety and care in-charges, the Wing President and the founder; lists show only the number; official helplines first), Dates (last dates with the official page, who looked it up and when, and a ready message in Telugu and English), Colleges (the college's own rule comes first, then its leader, stand-in and the year they pass out), New voters (only numbers) and Monthly report (the wing's 5 numbers by district, without names). For a student below 18 only the parent's name and number are kept. Exam time, February to April unless the state head sets it, hides Colleges and New voters. Election time stops taking names for fee money and scholarships. The Grievance desk can pass a complaint on. Rules in `src/lib/students.ts`; what the wings share is in `src/lib/wing-work.ts`, `server/wing-cases.ts` and `src/pages/admin/wingParts.tsx`. Uses the tables of `012_pvp_wings.sql` |
| Students Wing, Team map | The last tab, also opened from its box in the Party Chart. For students aged 18 and above. The wing's committee, Advisers' Panel, eight teams (`studentsTeams` in `src/lib/org-plan.ts`), a head, University Coordinator and three Course Leads for each of the Legal Wing's zones, then the posts from state to constituency, the college teams, and the mandal and village (`src/lib/students-map.ts`). A college's team is kept under the constituency it is in. Teams are added and people appointed as on the Social Media Wing page |
| Youth Wing | The wing's daily work, in the left menu, for everybody of 18 to 35 who is not studying. Today, Help calls (unpaid wages, job agents, blood, loans, courses; an answer in 7 days; trouble with drugs or betting is a closed record, only for the private help in-charges, the Wing President and the founder, and lists show only its number), Jobs (news can be shared only after somebody checked it, again every 14 days, and for a job abroad only while the agent is on the government list; job fairs in numbers), Job agents (on the government list or not, looked up again after 30 days, and warnings), Blood and relief (adults who agreed to give blood or to help in floods; a donor is not called again for 90 days, a woman for 120), Teams (village, ward and booth teams: green, yellow after a missed month, red after three in a row) and Monthly report (the wing's 5 numbers by district, without names). Election time stops taking names for jobs, loans and courses. The Grievance desk can pass a complaint on. Rules in `src/lib/youth.ts`. Uses the tables of `012_pvp_wings.sql` |
| Youth Wing, Team map | The last tab, also opened from its box in the Party Chart. For people aged 18 to 35 who are not studying. The wing's committee, Advisers' Panel, nine teams (`youthTeams` in `src/lib/org-plan.ts`), a head, Employer Link, trainer and woman leader for each of the Legal Wing's zones, then the posts from state to village and the ward teams of towns (`src/lib/youth-map.ts`). A ward's team is kept under the constituency it is in. Booth volunteers are part of the booth team, so they have no team here. Teams are added and people appointed as on the Social Media Wing page |
| Activity | How actively each person works for the party. People in posts are compared with what their own post is expected to do; members see no target. Counts days with confirmed work: reports members send at /my-work (a coordinator confirms them), work and attendance recorded by the team, finished tasks, verified referrals and control-room days. The rules are in `src/lib/duties.ts` and `server/activity.ts` |
| Events | Create events in Telugu and English, publish them on the website, staff them with volunteers |
| Volunteers | Filter volunteers by skill and district, give tasks, track them to done |
| Skills directory | Answers to the skills and experience form (/skills) that leaders, members and karyakartas fill in: search by skill, interest, ability, experience and area, link a form to the member record, download it as a PDF |
| Grievance desk | Public complaints with ticket numbers; status, public updates the person can see, internal notes |
| Membership card | Preview the card design and any member's own card, with a QR code that opens the website's membership check (/verify/MEMBER-NO); shows the member's checked photo, or their initials; download a PNG for WhatsApp or a print PDF once the member is verified |
| Letterheads | Write a letter, or an appointment order with an adjustable table of people and positions, on the party letterhead with a live A4 preview, save it with a reference number (PVP/2026/0001), download the PDF; every saved letter is kept and can be downloaded again |
| Video studio | Founder only. Type a Telugu script, get a Telugu voice (or record your own), and make a captioned video with the masked presenter, the studio man or your own footage. The video is put together in the browser, so it costs nothing; see "Video studio" below |
| Fact check desk | Write a checked claim, an answer to false or misleading news, or plain information, in Telugu and English, with its proof. A fact checker sends it for approval; the founder or a state coordinator publishes it on /fact-check. Makes ready-to-share pictures (upright and wide), one design each for a newspaper clipping, forwarded message, video, audio, press meet and photograph (backgrounds in public/factcheck, made in Blender), and, once the original clipping, photo, video or audio is uploaded, the same with the original in the frame (`docs/evidence.ts`); a video or audio comes out as an MP4 that plays it (`docs/original.ts`, all in the browser, at most 5 minutes; the original is never sent or stored), and a press release on the Fact Check Wing letterhead. Drafts carry a DRAFT mark |
| Research | The Research Team's findings, one by one, each with its source and a tick that the source was opened. A researcher sends the work for approval; the founder or a state coordinator approves it. Script writers see only approved research, and can ask for more |
| Scripts | Scripts for press meets, speeches, meetings, debates and interviews, from templates (`src/content/script-templates.json`). Approved findings are added at the cursor with their source; if the research changes later, every script that uses it is marked. Blanks in [square brackets] must be filled before approval. Download as a PDF on the letterhead, marked DRAFT until approved |
| Presentation Maker | 303 slides for press meets, evidence, policy, meetings, training, party wings, campaigns and events. The founder or a state coordinator can delete a slide for the whole team (its id goes to `settings.deletedSlides`; the slide stays in the code, so that saved presentations keep working). Staff pick an occasion or single slides, write on them in the page (texts, pictures, tables, chart numbers, order), and download them as PowerPoint (editable) or PDF in Telugu, English or both. Everything is made in the browser; the work is kept there too (IndexedDB), not on the server. The slides are HTML in `scripts/slides/source`, their English in `scripts/slides/english.json`; after a change run `node scripts/slides/build.mjs` |
| Birthday wishes | Greeting pictures for leaders: name, post, photo and wishes in Telugu or English, in three designs (Balloons 1, Balloons 2, Gold frame) and three sizes (post, status, wide), downloaded as PNG. Drawn in the browser (`docs/birthdayCard.ts`); nothing is stored. The background of the photo is removed in the browser too (`docs/cutout.ts`), with [MODNet](https://github.com/ZHKKKe/MODNet) (Apache 2.0, `public/birthday/modnet.onnx`, 13 MB, loaded with the first photo). The backgrounds are made with `scripts/birthday/backgrounds.py` (Blender) |
| News | Write, preview, publish, change and delete news posts, with headings, bold, lists and links |
| Website content | Change the notice bar and the message on the home page without a developer |

Roles: Founder, State coordinator, District coordinator, Verification officer, Recruitment panel, Fact checker (only the fact check desk and the team room), Researcher (only Research and the team room), Script writer (only Scripts, approved research and the team room), Legal head (cases of the whole wing or of one state, zone or district), Lawyer (only the cases given to them), Legal helpline (help calls and dates in their area). The three legal roles see only the Legal Wing's work and the team room. Legal Fund in-charge: only the Legal Wing's costs and the team room. Social media: state lead (approves the state's posts), state team member, district coordinator and constituency lead; for the main party's posts, IT Team lead (approves) and member. They see only the Social Media Wing's work and the team room. Farmers' Wing: President (both states), State Farmers Head, Farmer helpline in-charge, District Farmers Head, Farmers Coordinator (one constituency) and Family support in-charge. They see only the Farmers Wing's work and the team room; the party's state and district coordinators see only its numbers. Students Wing: President, State Students Head, Student helpline in-charge, District Students Head, Students Coordinator (one constituency) and Student safety and care in-charge, with the same limits. Youth Wing: President, State Youth Head, Youth helpline in-charge, District Youth Head, Youth Coordinator (one constituency) and Youth private help in-charge, with the same limits. Professionals' Wing: President, State Professionals Head, Expert help desk in-charge, District Professionals Head and Professionals Coordinator (one constituency), with the same limits. Women's Wing: President, State Women's Wing Head, Women's helpline in-charge, District Women's Head, Women's Coordinator (one constituency) and Safety in-charge (only private help); private help opens only for the Safety in-charges of the area, the Wing President and the Founder.
Each person only sees their own state or district. Verification officers see masked phone and voter ID numbers.

## Run it on your computer

```bash
npm install
cp .env.example .env.local     # then fill in the values
npm run dev                    # http://localhost:3000 (site + /api together)
```

For a quick local test without SMS, leave `MSG91_AUTH_KEY` empty: the code shows on screen.
For admin login on plain `http://localhost` in production mode, set `PVP_INSECURE_COOKIES=1`.

```bash
npm run build && npm start     # production mode on http://localhost:3000
npm run lint
npm run typecheck
```

## Data

- **With `DATABASE_URL` set** (production, e.g. Vercel): data lives in Supabase Postgres in Mumbai,
  table `pvp.store` from `supabase/migrations/001_pvp_store.sql` (team chat in `pvp.chat`, `002_pvp_chat.sql`; members' photos in `pvp.member_photos`, `004_pvp_member_photos.sql`, and the site offers photos only once that table exists; saved presentations and their pictures in `pvp.presentations` and `pvp.presentation_pictures`, `005_pvp_presentations.sql`, and the Presentation Maker offers to save for the team only once they exist; the Social Media Wing's posts, places, links and pictures in `pvp.social_records`, `pvp.social_shares` and `pvp.social_files`, `009_pvp_social.sql`, with local news, replies and weekly numbers after `010_pvp_social_more.sql` and mandals, villages and elections after `011_pvp_social_local.sql`; the Legal Wing's cases and proof in `pvp.legal_records` and `pvp.legal_files`, `006_pvp_legal.sql`, with lawyers' details and ready papers after `007_pvp_legal_more.sql` and candidates' papers and polling day calls after `008_pvp_legal_elections.sql`; the Farmers', Students and Youth Wings' records and photos in `pvp.wing_records` and `pvp.wing_files`, `012_pvp_wings.sql`, with the Professionals' Wing after `013_pvp_wings_more.sql`). Writes run in locked database
  transactions, so many servers can write at once safely. The public API keys cannot read it.
- **Without it** (your own computer): one local file, `.data/db.json` (never commit it).

This launch-phase design suits tens of thousands of records. When membership grows beyond that,
move to the normalised tables in `supabase/future-normalised-schema.sql`.

## Video studio

Everything is made in the browser of the person using it; the server only keeps the scripts and a record of each video made.

- **Voice:** each line goes from the browser to the free Hugging Face Space `maya-research/maya2-native-studio` (Maya 2 Native, Apache 2.0). A recording or an audio file works too.
- **Studio man's lips:** the voice and his picture go to the Space `hugging-apps/leaptalk-talking-head` (LeapTalk, Apache 2.0).
- Both Spaces belong to others and have a small free allowance per internet connection per day. A free Hugging Face key with no permissions, pasted on the page and kept in that browser, gives more. The services can change or stop. Recording your own voice over the masked man needs neither.
- **Masked man:** ready-made AI clips in `public/studio/`; his mouth is covered, so they fit any words.
- **Label:** every video has a band over the top 10% of the picture saying it is AI-generated, as the Election Commission's October 2025 advisory asks. It cannot be switched off; only real footage with a real voice goes without it.
- Voices and own footage are kept in that browser only (IndexedDB), so a script opened on another computer needs its voice made again.

## Before going live (checklist)

- [ ] Domain bought and pointed to the host
- [ ] `SESSION_SECRET`, `OTP_PEPPER`, strong `ADMIN_PASSWORD` set
- [ ] MSG91 account with a DLT-registered SMS template (demo mode off)
- [ ] Supabase (Mumbai) set up with `supabase/migrations/001_pvp_store.sql` and `DATABASE_URL` set
- [ ] Telugu text checked by a native editor
- [ ] Privacy notice and Terms checked by a lawyer (DPDP Act 2023)
- [ ] Founder photo, founder message and real office address added
- [ ] Founder approval to publish

## How it fits together

```
Browser (Vite build, dist/client)            Server (one Vercel function, Mumbai)
  src/main.tsx      routes                     server/app.ts       /api router
  src/pages/site    public pages      --->     /api/view/:name     page data (server/views)
  src/pages/admin   control room      --->     /api/rpc/:name      form actions (server/actions)
  src/actions.ts    calls server actions       /api/admin/...      CSV export, team room chat, files, call tokens
```

- Page data comes from `/api/view/<name>`. Each view checks the staff role and area and masks phone numbers
  before anything leaves the server, so the browser only ever gets what the page shows.
- Forms call `/api/rpc/<name>`. These are the same server actions as before; `src/actions.ts` lists them.
- The admin session is an HttpOnly cookie limited to `/api`.
- Public page data may be cached by Vercel for up to a minute, so website text changes show within a minute.

## Deploying (Vercel)

`vercel.json` runs `npm run build`. The build writes `.vercel/output` (Vercel's Build Output API):
the static site, plus one Node function for `/api/*` in `bom1` (Mumbai). Every other path serves `index.html`.
Environment variables are the same as before. Nothing else needs to change in the Vercel project.

## Folder map

```
src/pages/site/        public pages
src/pages/admin/       control room (loaded only when /admin is opened)
src/components/        header, footer, forms
src/content/           all words on the site: en.ts, te.ts, legal.ts
src/lib/               shared: languages, places, validation, roles, record types, API client
server/                API: data store, auth, OTP, team room, page data (views), form actions
scripts/build-server.mjs  bundles server/ and writes the Vercel output
supabase/migrations/   production database
```

To change any wording, edit `src/content/en.ts` and `src/content/te.ts`.
