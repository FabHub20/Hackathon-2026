# FiereLink: remaining work

Split between four people. Each person owns one area, end to end: API changes, organizer screens, public screens and tests. Priorities:

- **P0**: needed for the pitch scenario (prepare a fair, build the volunteer schedule, publish the programme). Do these first.
- **P1**: needed for a complete product.
- **P2**: bonus.

Already done (merged in `dev`): data model and migration, JWT auth and invitations, CRUD API for every module, account-free flows (registration, partnership, booking, personal links), anonymous survey, GDPR purge, admin CLI. On the front: public site, forms, personal-link pages, survey, login, invitation, and a first dashboard (organizations, fairs, registrations list and file).

## Rules for everyone

- One branch per feature from an up-to-date `dev`, then a pull request to `dev`. Run `npm run check` before every commit.
- After an API change, run `npm run api:types` in `front/fierelink/` and commit the regenerated `lib/api/schema.d.ts`.
- Reuse what exists: `components/ui/` (fields, buttons, notices, error summary), `components/forms/` (`useFormAction`, `ActionButton`, `UploadForm`), `components/facts.tsx`, `lib/session.ts` (`requireUser`, `expectData`), `lib/api/pages.ts` (`allPages`).
- Add every text to `fr.json` and `it.json`. Corsican falls back to French.
- Check accessibility after each screen: keyboard only, screen reader labels, 200% zoom, phone width.
- Never use the files in `doc/LISTING FOIRE/` in demos or tests: they contain personal data.

## Person 1: fair preparation, map and exhibitors

- [x] **P0** Dashboard shell, first because everyone builds on it. Navigation between the modules of a fair (tabs or menu), a page layout, and reusable list, detail and form patterns for CRUD screens.
- [x] **P0** Create and edit a fair: name, dates, edition, status, description, cover image, sites, pricing (`/fairs/{id}/pricing`).
- [x] **P0** Map editor: zones (stands, kitchen, bar, stage, kids, parking, first aid, toilets, reception, security) and numbered stands with length and electricity. Choose a simple geometry format for `map_geometry`, such as rectangles on a site plan image.
- [x] **P1** Stand suggestion algorithm in the back: size, electricity, last year's stand, activity grouping. The organizer confirms the suggestion; the exhibitor gets the number only after confirmation.
- [x] **P1** Exhibitor workflow:
  - validate or refuse documents;
  - mark a file "incomplete" and e-mail the exhibitor what is missing;
  - call-back list;
  - confirm and assign the stand.
- [x] **P1** Public interactive map on the fair page: stands, exhibitors, partners on display, services. The data is already in `/public/fairs/{slug}` (`zones`).
- [x] **P2** Import the existing Excel exhibitor lists. Merge duplicates by SIRET, then by normalised name. Run it locally only; the real files stay private.

## Person 2: volunteers and schedule

- [x] **P0** Members screen: list an organization's members, invite by e-mail or by a link to send as SMS, revoke an invitation.
- [x] **P0** Skills and availability:
  - each volunteer declares their own on a simple phone screen;
  - organizers can see and edit them.
- [x] **P0** Shifts:
  - create shifts per zone or programme event, with required skills and headcount;
  - suggest shifts from the programme and the expected attendance (back).
- [x] **P0** Assignment:
  - assign volunteers to shifts;
  - flag gaps (missing people or skills) and conflicts (same person twice at once);
  - add a printable schedule view.
- [x] **P1** "My shifts" page for a logged-in volunteer, with the times, place and the person to call.
- [x] **P1** Hours done per volunteer, to feed the volunteer valuation in the grant reports (Person 4).
- [x] **P1** Preparation tasks (canvass a partner, call an exhibitor, prepare a grant file): assignee, due date, status.
- [x] **P2** Reminders by e-mail the day before a shift.

## Person 3: programme, communication and partners

- [x] **P0** Programme editor: events by zone and time slot, category, translations. Publishing it shows it on the public fair page.
- [x] **P0** Announcements (news) and local offers (accommodation, restaurants, activities): create, translate, publish.
- [x] **P1** Sharing:
  - "Come and see my fair!" buttons for X, Instagram, Facebook and WhatsApp;
  - Open Graph image and text for the fair page.
- [x] **P1** Partners, organizer side:
  - partnership offers;
  - incoming requests;
  - send a quote;
  - track payment;
  - validate the logo and visual before display;
  - booklet list.
- [x] **P1** Visitor bookings, organizer side: list, mark as paid, cancel, export.
- [x] **P1** Survey results:
  - survey templates and surveys screens;
  - QR code to print;
  - aggregated statistics per fair and edition, with the "fewer than 5 answers" rule applied in the back.
- [ ] **P2** Newsletter consent for visitors who want next year's programme. The table is not in the schema yet: decide with the team first.
- [ ] **P2** Corsican texts: `co.json`, the API e-mails and the demo data, proofread by a native speaker. Written for all three; still to be proofread by a native speaker.

## Person 4: payments, logistics, grants and quality

- [x] **P1** Klarna:
  - payment session for bookings, then registrations and sponsorships;
  - webhook that records the payment;
  - "pay" buttons on the personal-link pages.

  No card data on our servers.
- [x] **P1** Suppliers and orders: supplier records, orders with lines, quote, delivery and return, order documents.
- [x] **P1** Grants:
  - funders, calls and applications;
  - administrative documents uploaded once;
  - budget, volunteer valuation and activity report generated from the other modules.
- [x] **P1** Platform admin screens: organizations, users (create, deactivate, assign), every fair.
- [x] **P1** End-to-end browser tests (Playwright) of the client flows not yet tested in a browser:
  - forms through server actions;
  - personal link from the e-mail;
  - document upload;
  - survey navigation;
  - invitation then login.
- [x] **P1** Production setup:
  - schedule `purge-personal-data` once a day;
  - reverse proxy that sets `X-Forwarded-For` (see README);
  - HTTPS;
  - environment variables.
- [x] **P2** Offline survey on the volunteer's tablet (PWA): store answers locally and send them when back online.
- [x] **P2** Logistics: parking capacity, public reception, security, shown on the map.
- [x] **P2** AI assistant, if its cost is acceptable to the client.

## Together, before the pitch

- [ ] Full accessibility pass on a phone, with a screen reader and keyboard only.
- [ ] Demo data covering the whole scenario. Run `seed-demo`, then add fictitious exhibitors, volunteers and shifts, never real ones.
- [ ] Pitch script:
  1. prepare the fair;
  2. build the volunteer schedule;
  3. publish the programme;
  4. a visitor books and answers the survey.
- [ ] Decide the open points listed in `CONTEXT.md` §9:
  - newsletter consent;
  - a supplier who is also a partner;
  - statistics on young volunteers;
  - the AI assistant.
