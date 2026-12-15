# Software Requirements Specification (SRS)
## CampusConnect — Student Employment & Business Network

### 1. Introduction
CampusConnect is a web-based platform connecting students with businesses that offer paid projects, part-time roles, internships and remote tasks. The platform provides role-based workflows for students, employers and administrators.

### 2. Problem statement
Students often lack a centralized way to discover practical work opportunities and track applications or deliverables. Small businesses may also find it difficult to reach student talent and manage short-term work. CampusConnect provides a shared platform for opportunity discovery, application review and work delivery.

### 3. Objectives
1. Provide free student registration and opportunity applications.
2. Allow approved employers to create business profiles and publish opportunities after verification.
3. Allow students to track applications and assigned work.
4. Provide employer workflows for reviewing applicants and submissions.
5. Provide administrator workflows for employer approval, business verification and opportunity moderation.
6. Enforce account roles and record ownership at the database layer.

### 4. Stakeholders
- Student: discovers opportunities, applies and submits work.
- Employer: creates business information, publishes opportunities and reviews student work.
- Administrator: approves employer access, verifies businesses and moderates listings.
- Project supervisor/evaluator: reviews requirements, design, implementation and test evidence.

### 5. Functional requirements
| ID | Requirement |
|---|---|
| FR-01 | A user can register and sign in using email and password. |
| FR-02 | A new account receives the Student role by default. |
| FR-03 | A user can request Employer access during registration. |
| FR-04 | An administrator can approve or reject employer access requests. |
| FR-05 | An approved Employer can submit a business profile for verification. |
| FR-06 | An administrator can verify, reject or suspend a business profile. |
| FR-07 | A verified Employer can create project, part-time, internship and remote-task listings. |
| FR-08 | An administrator can review and publish or reject opportunity listings. |
| FR-09 | A Student can browse published opportunities and apply. |
| FR-10 | A Student can view their own applications and assignments. |
| FR-11 | An Employer can review applications and accept or decline applicants. |
| FR-12 | An assigned Student can submit completed work for review. |
| FR-13 | An Employer can review submissions and provide feedback. |
| FR-14 | The system restricts records and operations according to roles and ownership. |

### 6. Non-functional requirements
- Security: Supabase authentication, database-enforced RLS and integrity triggers.
- Usability: responsive layout for desktop and mobile browsers.
- Maintainability: separated HTML, CSS, JavaScript and database configuration.
- Availability: dependent on GitHub Pages and Supabase service availability.
- Performance: indexed relational queries support common opportunity and application views.
- Reliability: database constraints validate roles, statuses, ownership and compensation values.

### 7. System architecture
The browser renders the interface and communicates with Supabase through its JavaScript client. Supabase Auth identifies the user. PostgreSQL stores profiles, employer profiles, opportunities, applications, assignments, submissions and invoice-ledger records. Row Level Security and database triggers enforce access and integrity rules.

### 8. Core data entities
- Profile: user identity, display name, account role and pending role request.
- Employer profile: business details and verification status.
- Employment job: opportunity details, compensation, work mode and publication status.
- Employment application: student application and review status.
- Employment assignment: accepted work, student, employer, agreed amount and due date.
- Employment submission: student deliverable and employer review feedback.
- Employer invoice: proposed platform-fee ledger entry.

### 9. Main workflows
**Employer onboarding:** Registration request → Admin role approval → Business profile submission → Admin business verification.

**Opportunity workflow:** Verified Employer creates listing → Admin review → Published listing → Student applications → Employer decision.

**Work delivery:** Application accepted → Assignment created → Student submits work → Employer reviews and provides feedback.

### 10. Scope limitations
The current application does not include an integrated payment gateway, automated employer-fee collection, escrow, or automated student payouts. The invoice table is a ledger placeholder. These functions require a payment provider, server-side payment verification, reconciliation and operational policies before release.

### 11. Acceptance criteria
The platform is ready for production only after Student, Employer and Admin browser tests pass, role boundaries are verified, password recovery is tested, and the deployment is confirmed on the production URL. No test result should be claimed until it has been performed.
