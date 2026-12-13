# F17 Emergency Flag and F18 Duplicate Detection
1. Back up the database, then run `campusconnect_f17_f18_emergency_duplicates.sql`.
2. Student raises a ticket and checks Emergency only for genuine fire, water leak, security or immediate safety incidents.
3. Staff/Admin opens Emergency Queue and confirms the ticket appears; all staff/admin receive in-app notification.
4. Submit a second similarly titled/described open ticket as the same student. A similarity warning should show the existing ticket number and score.
5. Cancel the browser confirmation to avoid duplicate creation, or proceed if it is genuinely a separate incident.
6. Duplicate matching is scoped to the current student's own open tickets to avoid exposing other students' complaint details.
