# Sowistry roadmap

## Plant-care follow-up
- [ ] Add a quick fertilizing action that saves the care date and closes its due task

## Expand the plant library
- [x] Add 60 core vegetables, herbs, fruits, houseplants and flowers with stable IDs
- [x] Keep all new care and image records explicitly unverified until sourced
- [x] Preserve the original 12 records and every user's plants and personal schedules
- [x] Verify catalog counts, public browsing, search and add-to-garden behavior

## Persistent plant catalog
- [x] Add taxonomy, care, image attribution, sources and verification records; seed the existing 12 stable IDs
- [x] Add nullable catalog links without changing personal plants or schedules
- [x] Verify public published-only reads and admin-only writes; test storage round trips

## Public site + private dashboard
- [x] Public homepage at / (hero, tools, featured guides, seasonal advice, newsletter, footer)
- [x] Public, indexable Plant Library and Plant Guides (guide detail pages, sitemap, robots, canonical tags)
- [x] Dashboard moved to /dashboard; garden, calendar, tools, planner, settings behind sign-in
- [x] Sign-in page (email & password, Google, Apple) + password reset page
- [x] Per-user garden, inventory, tasks, planner and profile; real user name/email instead of sample profile
- [x] Empty state for new users (with optional sample garden)
- [x] Connect the user's own Supabase project
- [x] Create tables + security rules, switch sign-in and data to Supabase, store newsletter sign-ups
- [ ] Turn on Google and Apple sign-in — BLOCKED: user must add provider keys in their Supabase dashboard
- [ ] Add /auth and /reset-password to Supabase redirect URLs — BLOCKED: user's Supabase dashboard
