# DSwiftMovement Courier Services

Static courier booking and package-tracking website.

## Local preview

Serve this directory with any static HTTP server, then open the root URL.
The admin sign-in page is available at `/admin/`.

## Supabase setup

Configure the project URL and publishable key in `supabase-config.js`.
Database migrations are in `supabase/migrations/`.
The admin dashboard reads booking totals and recent bookings through the
admin-only `admin_dashboard` RPC. Apply its migration before using the dashboard.

## GitHub Pages

GitHub Pages is configured to publish the repository's `main` branch from the
root directory. Commits to `main` are published automatically.
