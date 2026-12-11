# Software Requirements Specification (SRS)
## CampusConnect — Smart Campus Service Desk & Issue Management System

### 1. Introduction
CampusConnect is a web-based application intended to centralize reporting and resolution of non-emergency campus service issues. It provides role-based workspaces for students, service staff and administrators.

### 2. Problem statement
Campus service requests may be communicated through disconnected channels, making ownership, progress tracking and performance measurement difficult. A centralized ticket workflow can improve traceability, accountability and visibility.

### 3. Objectives
1. Provide a single digital channel for campus issue submission.
2. Track each request through a defined lifecycle.
3. Restrict records and operations according to user roles.
4. Maintain an auditable history of ticket changes.
5. Present operational summaries to authorized staff.
6. Provide a searchable knowledge base for recurring issues.

### 4. Stakeholders
- Student/requester: creates and tracks own tickets.
- Staff/department operator: reviews and updates tickets.
- Administrator: manages departments and user roles.
- Project supervisor/evaluator: reviews design, implementation, testing and learning evidence.

### 5. Functional requirements
| ID | Requirement |
|---|---|
| FR-01 | A user can register and sign in using email and password. |
| FR-02 | New accounts receive the student role by default. |
| FR-03 | A student can submit a ticket with title, category, description, urgency and location. |
| FR-04 | A student can view only tickets created by their account. |
| FR-05 | Staff and administrators can view the service-wide ticket queue. |
| FR-06 | Authorized staff can update status, priority and department. |
| FR-07 | The system generates a unique ticket reference. |
| FR-08 | Ticket changes create audit records. |
| FR-09 | Administrators can create departments and assign user roles. |
| FR-10 | The dashboard displays ticket counts and status distribution. |
| FR-11 | Users can search and filter tickets. |
| FR-12 | Users can browse knowledge-base guidance. |

### 6. Non-functional requirements
- Security: authenticated access and database-enforced row-level authorization.
- Usability: responsive layout for desktop and mobile browsers.
- Maintainability: separated HTML, CSS, JavaScript and SQL.
- Availability: dependent on selected hosting/backend service tiers.
- Performance: indexed ticket fields support common queue queries.
- Reliability: database constraints validate status, role and priority values.

### 7. System architecture
The browser renders the user interface and communicates with Supabase through its JavaScript client. Supabase Auth identifies the user. PostgreSQL stores profiles, departments, tickets, comments and audit records. Row Level Security enforces access at the database boundary.

### 8. Core data entities
- Profile: user identity, display name and role.
- Department: organizational service unit.
- Ticket: issue details, lifecycle state, priority, requester and assignment.
- Ticket comment: discussion associated with a ticket.
- Audit log: actor, action and before/after ticket data.

### 9. Ticket lifecycle
Open → Assigned → In Progress → Resolved → Closed. Authorized staff may update status according to operational requirements. Reopening rules should be finalized with the supervising organization before institutional deployment.

### 10. Scope limitations
The current release does not include file attachments, email/SMS notifications, SLA escalation, advanced machine-learning classification or integration with university ERP systems. These are candidates for subsequent development after requirements validation.

### 11. Acceptance criteria
The system is acceptable for demonstration when role-based registration/login works, a student can submit and track their own ticket, staff can update a ticket, unauthorized users cannot read other students' tickets, administrative operations are restricted, and the deployed URL is accessible.
