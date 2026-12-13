# F31 Data Export and F32 CSV Import
1. Back up database before importing.
2. Run `campusconnect_f31_f32_data_tools.sql`.
3. Admin opens Data tools → Export all data (JSON) for a multi-table backup or Export tickets (CSV) for ticket-only spreadsheet export.
4. For import, upload a CSV with required headers title, description, category. Optional headers: student_email, priority, status, location, department_id.
5. If student_email is supplied it must match a registered profile; otherwise imported ticket owner is the importing Admin.
6. Import is capped at 1000 rows per batch. Invalid rows reject the whole batch; fix the CSV and retry.
