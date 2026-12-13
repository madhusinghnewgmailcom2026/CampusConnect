# CampusConnect
## Smart Campus Service Desk & Issue Management System

**Academic context:** B.Tech Computer Science & Engineering — Major Project-I  
**Institution:** Eklavya University  
**Project type:** Web-based application (static web client + hosted backend)

CampusConnect provides a centralized workflow for campus service requests. Students submit and track issues; staff review and update requests; administrators manage departments and user roles. The project demonstrates database design, authentication, authorization, API integration, workflow management, audit logging and web deployment.

### Technology stack
- Frontend: HTML5, CSS3 and JavaScript (ES6)
- Backend services: Supabase Auth and PostgreSQL
- Security: PostgreSQL Row Level Security (RLS), role checks and audit trigger
- Hosting: GitHub Pages

### Repository structure
```text
CampusConnect/
├── index.html
├── styles.css
├── app.js
├── enhancements.js
├── service-worker.js
├── database/       # SQL schema and migrations; not loaded by the website
├── docs/           # Feature setup and rollout guides
├── i18n/           # English and Hindi language packs
├── README.md
├── SETUP.md
└── SRS.md
```

### Setup
Follow [SETUP.md](SETUP.md) to configure Supabase, run the database schema, test the application and deploy the existing frontend with GitHub Pages.

### Project verification
Before academic submission, configure the backend, test each role using separate accounts, verify that students cannot access other users' tickets, capture genuine application screenshots and record actual test results. Do not report tests or institutional workflows that have not been performed.
