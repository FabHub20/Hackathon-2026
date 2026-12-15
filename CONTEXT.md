# FiereLink: project context

Single entry point to understand what FiereLink is, who uses it, and why. Details live in the linked documents.

## 1. The challenge

Hackathon challenge **« FiereLink » – a digital assistant to organise Corsican fairs** (Corsica Patrimonia, PETRA). Sources: [doc/02-challenges-fierelink.md](doc/02-challenges-fierelink.md), [doc/04-fierelink-problem-statement.md](doc/04-fierelink-problem-statement.md).

- **Context**: Corsican fairs showcase the island's cultural and food heritage and bring visitors in and out of season.
- **Problem**: they rely on volunteers who are often elderly and not at ease with digital tools. Few young people join, team management is complex, and the local economy around the fair (accommodation, restaurants, activities) is under-exploited.
- **Goal**: a simple, mobile-first prototype that helps organisers prepare and run a fair and helps new, especially young, volunteers get involved.
- **Priority modules**:
  1. Programme and locations: programme, stand and zone map (kitchen, bar, concerts), schedule, needs.
  2. Volunteers: needs and skills based on the programme and expected attendance, schedule, task allocation.
  3. Communication: invitations, programme publication, promotion of the local offer.
- **Bonus**: purchasing and goods flows (food, bar); logistics (public reception, security, parking).
- **Key constraint**: very simple ergonomics for people uncomfortable with digital tools.

### Evaluation and deliverables

Jury criteria ([doc/01-evaluation-criteria.md](doc/01-evaluation-criteria.md)): fit with the theme; creativity and innovation; features and finish (completeness, operability, relevance); technical difficulty (variety of APIs, code quality and concision, several languages); scale of the service and growth potential.

Deliverables ([doc/03-keywords-expected-deliverables.md](doc/03-keywords-expected-deliverables.md)): a working, demonstrable prototype and a short pitch that walks through a full scenario: **prepare a fair, build the volunteer schedule, publish the programme**.

## 2. The client and the reference fair

- **Association**: A Leva, member of the FFRAAC (label Fiera di Corsica).
- **Fair**: Festa di u Legnu e di a Furesta, **30th edition, 10–11 July 2027**, on two sites: Vezzani and the Padula forest (Noceta).
- **Current tools**: Word forms, a Google Form, Excel follow-up sheets with free-text statuses, cheques. Data has duplicates, invalid SIRET numbers, malformed e-mails and missing stand numbers (see [doc/README.md](doc/README.md)).
- **Source files**: [doc/LISTING FOIRE/](doc/LISTING%20FOIRE/). They contain personal data: never publish them or use them in public demos.

### What the client told us (interview notes)

From [doc/notes.md](doc/notes.md):

- **European solution: yes**, collaborate with Italy. The app must handle several associations and countries.
- **Several languages**: French, Italian, Corsican.
- **Accessibility and visibility** to restart after the post-Covid slump and attract more volunteers.
- **Visitors pay a 3 € entry**; the train is free.
- **AI assistant**: welcome, but depends on its cost.
- **No GDPR knowledge** in the association: the app must handle it for them. Be strict on last name, first name, e-mail, phone and the artisans' SIRET.
- **Volunteers should log in** to the app.
- **Simplify grant applications**: a recurring, time-consuming task.

## 3. Actors

Six profiles. Only admins and fair organizers have an account; everyone else goes through public pages, forms and an expiring personal link sent by e-mail.

| Actor | Who | Account | Pays |
|---|---|---|---|
| Admin | Platform managers | Yes | Nothing |
| Fair organizer | Association volunteers | Yes | Nothing |
| Exhibitor | Corsican artisans and producers renting a stand | No | Their stand |
| Partner | Companies, towns, institutions | No | Their visibility |
| Supplier | Tent, drinks, toilet rental companies… | No, never visits the site | Nothing, the association pays them |
| Visitor | General public | No | 3 € entry |

### Admin

**Purpose**: keep the whole platform running across all associations.

- Manage associations, users (create, deactivate, assign to an association) and fairs.
- Manage partners and suppliers on any fair.
- Validate content before it is shown to the public (partner logos and visuals).
- Flag in the data model: `users.is_platform_admin`.

### Fair organizer (volunteer)

**Purpose**: prepare and run their association's fair from a phone. Volunteers are organizers: they log in and are given shifts.

- **Create a fair**: name, dates, edition, sites with location, description and cover image, pricing.
- **Map and stands**: draw zones (stands, kitchen, bar, stage, kids, parking, first aid, toilets, reception, security) and numbered stands with length and electricity.
- **Programme**: concerts, demonstrations, kids' activities, meals, ceremonies, by zone and time slot.
- **Exhibitors**: review applications, request missing documents, call back, validate, assign stands. The system suggests a stand (size, electricity, last year's stand, activity grouping) and the organizer confirms; the exhibitor gets their number only after confirmation.
- **Partners**: answer "Become a partner" requests, send quotes, track payment, validate visuals, place partners on the map and in the booklet.
- **Suppliers and logistics**: create supplier records, place and track orders (quote, delivery, return), parking capacity, public reception, security.
- **Volunteers**: declare skills and availability, create shifts with required skills and headcount, assign and track hours; preparation tasks (canvass a partner, call an exhibitor, prepare a grant file).
- **Communication**: announcements, local offers (accommodation, restaurants, activities), invite new organizers, share buttons ("Come and see my fair!") to X, Instagram, etc.
- **Grants**: upload administrative documents once, track calls and applications; budget, volunteer valuation and activity report are generated from the other modules.

### Exhibitor

**Purpose**: register for the fair and get a stand with as little paperwork as possible.

- Fill in the public registration form: company, legal ID (SIRET, partita IVA…), activity, products, linear metres, gazebo, electricity, demonstrations.
- Receive a personal link to complete an incomplete file, upload documents (Kbis, professional liability insurance, FFRAAC sworn declaration) and pay.
- Receive the stand number once the organizer confirms it; appear on the visitors' interactive map.
- Can edit the registration only while it is in `draft` or `incomplete`.

### Partner

**Purpose**: pay to be visible (booklet, website, map), without creating an account.

- Single "Become a partner" page: offers with their benefits, contact form, logo and image upload.
- Receive a quote, accept it and pay from the personal link.
- Once paid and the visual validated, displayed according to the offer: booklet, website, interactive map.

### Supplier

**Purpose**: deliver goods and equipment to the fair. Does not use the site; organizers manage their records and orders.

### Visitor

**Purpose**: discover fairs and come.

- See current and upcoming fairs, programme, interactive map (stands, exhibitors, displayed partners, services), local offers.
- Book their entry (3 €) without logging in and receive a personal link by e-mail.
- Answer an anonymous survey (QR code, link, or a volunteer's tablet at the entrance): age bracket, origin, how they heard of the fair, satisfaction. Organizers get aggregated statistics per fair and edition to target communication.
- Share the fair.

## 4. Main flows

| Flow | Steps |
|---|---|
| Exhibitor registration | Public form → personal link → documents → payment → validation by organizer → stand suggested → stand confirmed → number sent |
| Partnership | "Become a partner" page → request → quote → accepted → paid → visual validated → displayed |
| Visitor booking | Fair page → booking form → Klarna payment → confirmation link |
| Volunteer schedule | Skills and availability → shifts from programme and expected attendance → assignment → hours done |
| Grant application | Documents uploaded once → call and deadline → generated budget and report → submission → report due |
| Sharing | Organizer shares the public fair URL (`fairs.slug`) with cover image |

## 5. Business rules (2027 edition)

- **Exhibitor fee**: 50 € for 3 linear metres over two days, **electricity included**; 10 € per extra metre. Cheque cashed on 13 July 2027. Formula: `base_fee + max(0, linear_metres − base_metres) × extra_metre_fee + electricity_fee`.
- **Admission rules** (internal regulations): production in Corsica; artisans use local raw materials and add creation or transformation; simple assembly and standard resale are excluded. No parasols, ballasted gazebos, no vehicles on site, presence required during opening hours, prices displayed.
- **Booklet ads**: ¼ page 50 €, ½ page 100 €, full page 200 €, inside back cover 250 €, back cover 300 €.
- **Visitor entry**: 3 €.
- All prices and required documents are configurable per association and per fair: nothing is hard-coded for France.

## 6. Cross-cutting constraints

- **Accessibility first**: elderly users and users with disabilities. Large touch targets, readable contrast, simple wording, one task per screen, keyboard and screen-reader support. Check accessibility after every UI change.
- **Mobile-first PWA**, usable offline where it matters.
- **Multilingual**: public texts stored as JSONB `{"fr", "it", "co"}`.
- **Multi-association, multi-country**: data isolated by `organization_id`; legal IDs, documents and prices configurable per country.
- **GDPR**: timestamped consent, minimal personal data, soft delete then anonymisation, cookie compliance. Personal data limited to `users`, `exhibitors`, `sponsors`, `suppliers`, `visitor_bookings`.
- **Account-free access security**: hashed, expiring personal tokens; anti-spam on public forms (honeypot, per-IP rate limit); admin or organizer validation before any public display; uploaded files checked and renamed; payment on Klarna's hosted page, no card data on our servers.
- **Colour palette**:

  | Token | Value | Use |
  |---|---|---|
  | `--color-primary` | `#5A3378` | Main purple |
  | `--color-secondary` | `#D5B57B` | Gold / sand |
  | `--color-bg-main` | `#FFFFFF` | Page background |
  | `--color-text-dark` | `#000000` | Headings and borders |
  | `--color-text-body` | `#333333` | Body text |
  | `--color-text-light` | `#FFFFFF` | Text on purple (active) |

## 7. Technical stack and current state

Stack: Next.js (React, TypeScript, Tailwind, PWA), FastAPI (Python 3.13, uv), PostgreSQL 18, SQLAlchemy, Alembic, JWT auth, Pytest, Docker Compose, Klarna payments, CI without CD. Setup and commands: [README.md](README.md).

Implemented so far:

- Back: the whole data model of [doc/05-database-schema.md](doc/05-database-schema.md) with its initial migration; JWT auth with invitations (e-mail or phone link); tenant isolation by organization; CRUD API for the ten modules with reference checks across organizations and fairs; business rules (registration fee, stand assignment, booking amount, quote dates, survey template copy); file uploads checked by content; account-free flows (exhibitor registration, partnership request, visitor booking) with hashed expiring links sent by e-mail; programme publication date per fair (the public page shows the programme once published); quotes e-mailed to partners; payments received by cheque, transfer or cash recorded for partnerships and bookings; CSV export of bookings; survey results and statistics per fair and edition, with the "fewer than 5 answers" rule; QR code of a survey's public link; anonymous visitor survey; GDPR erasure and retention purge; admin CLI; tests against a real database and Mailpit.
- Front: Next.js PWA in French, Italian and Corsican (missing texts fall back to French), large text and controls, keyboard and screen-reader friendly. Public pages: fair list and fair page (places, programme, partners, local offers, share links and Open Graph image); exhibitor registration, partnership request and entry booking forms; personal-link pages to follow a file (edit and submit a registration, upload documents, accept a quote, send a logo or visual, see a booking) or ask for a new link; anonymous visitor survey, one question per screen, with a volunteer-tablet mode. Organizers: login, invitation acceptance, and a first dashboard (organizations and fairs, exhibitor registrations, a registration's file with its documents, status and notes); programme editor with publication; news and local offers; partnership offers, requests, quotes, payments, logo and visual validation, printable booklet list; visitor bookings (mark as paid, cancel, CSV export); survey templates and surveys, questions and answers, printable QR code, results and edition comparison.
- CI: lint, types, migrations check, tests with PostgreSQL and Mailpit, builds.

Choices made while implementing:

- The electricity fee is added only when the exhibitor needs electricity (0 € in 2027, included in the flat rate).
- Survey responses and answers have no timestamps, only `submitted_on`, to keep them anonymous.
- Public forms answer the same way whether or not a record exists, and only reuse an existing exhibitor or partner when the e-mail on file matches, so a link never reaches someone else.
- Survey results hide the detail of any question, or any edition in the statistics, with fewer than 5 answers; written answers are listed in alphabetical order, never in arrival order.
- Share buttons are plain links: no social network script is loaded on the site.
- CSV exports start every cell that could be read as a formula with an apostrophe, so spreadsheets do not run it.

## 8. Team workflow

From [AGENTS.md](AGENTS.md):

- Before a feature: `git fetch` / `git pull`, then create a branch. When done, open a pull request to `dev`.
- Commit only after `npm run check` passes. Never commit `.env` or secrets.
- Modular, reusable code; split any file over 500 lines. Do not over-simplify.
- Read the docs when needed; ask questions when unclear.

## 9. Open points

- **Newsletter consent**: the visitor survey section refers to a `consents` / newsletter table for visitors who want next year's programme; that table is not defined in the schema yet.
- **Suppliers and partners** are kept separate; a supplier who is also a partner would need a link later.
- **Young volunteer statistics** were dropped with `users.birth_year`; to restore if the grant reports need them.
- **AI assistant**: built and off by default. It drafts texts from the fair's public facts only, through any OpenAI-compatible server; the free option is Ollama with a small model on the server itself (no text leaves it, about 4 GB of RAM). The client decides whether to turn it on.
- **Proofreading by native speakers**: Italian and Corsican texts of the interface, the e-mails and the demo data.

## 10. Document index

| Document | Content |
|---|---|
| [doc/01-evaluation-criteria.md](doc/01-evaluation-criteria.md) | Jury criteria |
| [doc/02-challenges-fierelink.md](doc/02-challenges-fierelink.md) | Challenge summary |
| [doc/03-keywords-expected-deliverables.md](doc/03-keywords-expected-deliverables.md) | Keywords and deliverables |
| [doc/04-fierelink-problem-statement.md](doc/04-fierelink-problem-statement.md) | Full problem statement |
| [doc/05-database-schema.md](doc/05-database-schema.md) | Data model proposal |
| [doc/notes.md](doc/notes.md) | Client interview notes |
| [doc/README.md](doc/README.md) | Client files and known data issues |
| [README.md](README.md) | Architecture, setup, checks, migrations |
| [AGENTS.md](AGENTS.md) | Team rules and stack |
