# CampusConnect
## Smart Campus Service Desk & Issue Management System

**Academic context:** B.Tech Computer Science & Engineering — Major Project-I (BCS20S711)  
**Institution:** Eklavya University  
**Project type:** Full-stack web application (static web client + hosted backend)

CampusConnect provides a centralized workflow for campus service requests. Students submit and track issues; staff review and update requests; administrators manage departments and user roles. The system demonstrates database design, authentication, authorization, API integration, workflow management, audit logging, analytics and deployment.

### Technology stack
- Frontend: HTML5, CSS3, JavaScript (ES6)
- Backend services: Supabase Auth and Postgres
- Security: PostgreSQL Row Level Security (RLS), role checks and audit trigger
- Hosting: GitHub Pages

### Repository structure
```text
CampusConnect/
├── index.html
├── styles.css
├── app.js
├── SETUP.md
├── supabase/
│   └── schema.sql
└── docs/
    ├── SRS.md
    └── activity-log-template.md
```

### Start here
Follow [`SETUP.md`](SETUP.md) to provision Supabase, configure the browser client and publish the website using GitHub Pages.

### Academic integrity
This repository is a working project base. Before submission, the student should configure and deploy it, run and record actual tests, capture genuine screenshots, add their own implementation observations and maintain the activity log. Do not claim unperformed testing, deployment or organizational interviews.
