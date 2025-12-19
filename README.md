Online-PO-Logistics_16_10

## Manual Configuration Required

The following security settings must be configured manually in the Supabase Dashboard:

### 1. Auth DB Connection Strategy
Navigate to: **Dashboard > Settings > Database > Connection pooling**
- Change from fixed connection limit (10) to percentage-based allocation
- This allows the Auth server to scale properly with instance size increases

### 2. Leaked Password Protection
Navigate to: **Dashboard > Authentication > Settings**
- Enable "Enable database password protection"
- This prevents users from using compromised passwords by checking against HaveIBeenPwned.org

These settings cannot be configured via SQL migrations and require dashboard access.
