# CampusConnect — 45 Feature Rollout Guide

This guide tracks the 45-feature roadmap and the database migrations required after the existing CampusConnect setup.

## Important deployment distinction
All recent code changes listed below were merged into GitHub `main`. That does not prove that GitHub Pages has finished publishing the latest commit. The browser UI and Supabase runtime still need role-based testing after migrations.

## Existing migrations already run by the project owner
The earlier project setup was confirmed by the owner:
- `schema.sql`
- `student_rating_feedback.sql` (F4)
- `campusconnect_combined_upgrade.sql` (includes earlier SLA, notifications, internal notes, canned responses, reopen, announcements, etc.)
- `campusconnect_final_completion.sql` (Lost & Found photo storage and scheduled escalation attempt)

## New SQL migrations — run in this order
Before running them, confirm a current Supabase backup/export. Run one file at a time in SQL Editor and wait for Success before the next.

1. F1 — `campusconnect_f1_ticket_categories.sql`
2. F2 — `campusconnect_f2_ticket_locations.sql`
3. F3 — `campusconnect_f3_ticket_activity.sql`
4. F6 — `campusconnect_f6_ticket_assignment.sql`
5. F11 — `campusconnect_f11_bulk_actions.sql` (permission grant; idempotent)
6. F13 — `campusconnect_f13_saved_filters.sql`
7. F14 — `campusconnect_f14_staff_availability.sql`
8. F15 — `campusconnect_f15_staff_schedule.sql`
9. F17/F18 — `campusconnect_f17_f18_emergency_duplicates.sql`
10. F19 — `campusconnect_f19_ticket_templates.sql`
11. F26/F27 — `campusconnect_f26_f27_recurring_merge.sql`
12. F29/F30 — `campusconnect_f29_f30_notice_status.sql`
13. F31/F32 — `campusconnect_f31_f32_data_tools.sql`
14. F33/F34/F35 — `campusconnect_f33_f34_f35_security_ops.sql`
15. F45 — `campusconnect_f45_detailed_csat.sql`

Features F20, F22, F23, F38–F44 do not need SQL. F4/F5/F7/F8/F12/F16/F21/F24/F25/F28/F36/F37 reuse earlier project migrations or implementation.

## Roadmap status

| Feature | Status / notes |
|---|---|
| F1 Categories & subcategories | Implemented; SQL above |
| F2 Structured ticket location | Implemented; SQL above |
| F3 Ticket activity timeline | Implemented; SQL above |
| F4 Student rating & feedback | Existing implementation and SQL already run |
| F5 SLA timer & overdue | Existing implementation and combined SQL already run |
| F6 Auto/manual assignment | Implemented; SQL above |
| F7 In-app notifications | Existing implementation and combined SQL already run |
| F8 Internal notes | Existing implementation and combined SQL already run |
| F9 Staff performance | Existing dashboard; based on loaded ticket records |
| F10 Advanced search/filters | Existing search and filter controls |
| F11 Bulk ticket actions | Implemented; SQL above |
| F12 Canned responses | Existing implementation and combined SQL already run |
| F13 Saved filters | Implemented; SQL above |
| F14 Staff availability | Implemented; SQL above |
| F15 Staff working hours | Implemented; schedule-aware SLA start; SQL above |
| F16 Ticket reopen | Existing implementation and combined SQL already run |
| F17 Emergency flag/queue | Implemented; SQL above |
| F18 Duplicate detection | Implemented; checks the current student's own open tickets for privacy |
| F19 Student ticket templates | Implemented; SQL above |
| F20 FAQ auto-suggest | Implemented from the existing Knowledge Base |
| F21 Multi-attachment support | Existing upload implementation and storage setup |
| F22 Hindi/English voice input | Implemented with browser Web Speech API; browser support/microphone permission required |
| F23 Location autocomplete | Implemented using F2 location records |
| F24 Admin analytics | Existing analytics and CSV export; some calculations use loaded ticket records |
| F25 Auto escalation | Existing RPC/cron attempt; verify pg_cron job separately in Supabase |
| F26 Recurring issue detection | Implemented; SQL above |
| F27 Ticket merging | Implemented; source ticket is retained and linked, not deleted |
| F28 Announcement/Notice Board | Existing implementation and combined SQL already run |
| F29 Announcement read tracking | Implemented; SQL above |
| F30 Public service status | Implemented; SQL above |
| F31 Data export | Implemented: JSON bundle and ticket CSV |
| F32 CSV ticket import | Implemented; max 1000 rows per batch |
| F33 Audit log | Implemented; SQL above |
| F34 Error logging | Implemented; SQL above |
| F35 Daily ticket rate limit | Implemented: 10 tickets/day per Student; Staff/Admin exempt |
| F36 Dark mode | Existing implementation |
| F37 PWA/offline shell | Existing implementation; Supabase live data still requires connectivity |
| F38 Hindi/English UI | Language packs and toggle added; current translation coverage focuses on navigation and key workspace labels, not every sentence yet |
| F39 Loading skeletons/toasts | Skeletons added to reload states; existing toast system reused |
| F40 Onboarding tour | Shepherd.js guided tour added |
| F41 Accessibility | Skip link, focus visibility, reduced motion and label improvements; continue testing with screen readers |
| F42 Print ticket slip | Implemented |
| F43 QR ticket | Implemented using QR code library |
| F44 Internal share link | Implemented; sign-in and existing RLS permissions remain required |
| F45 Detailed CSAT | Implemented; SQL above |

## Role-based test pass after migrations
- Student: register/login, create ticket with category/subcategory/location, template, FAQ suggestions, voice input, attachments, emergency flag, duplicate warning, reply, reopen, rating and CSAT.
- Staff: availability, ticket queue, assignment notifications, status/priority changes, bulk actions, saved filters, internal notes, SLA and timeline.
- Admin: categories/locations, staff department mapping, schedules, emergency queue, recurring issue alerts, merge, notices/read counts, service status, import/export, audit/error logs and CSAT analytics.

## Read-only verification
After migrations, run the verification queries included in the individual setup guides. Do not rerun the original base schema on production merely to apply these feature additions.
