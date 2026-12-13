# F33 Audit Log, F34 Error Logging, F35 Rate Limiting
1. Back up database, then run `campusconnect_f33_f34_f35_security_ops.sql`.
2. Admin opens Data tools to view latest 100 audit events and client-side errors.
3. Cause a harmless test error in a signed-in browser session; verify it appears in error_logs for Admin.
4. Student may create up to 10 tickets per calendar day. The 11th is blocked by a database trigger; Staff/Admin and admin imports are exempt.
5. Verify with:
```sql
select action,table_name,created_at from public.audit_log order by created_at desc limit 20;
select error,url,created_at from public.error_logs order by created_at desc limit 20;
```
