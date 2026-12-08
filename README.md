# DSwiftMovement Courier Services

Static courier booking and package-tracking website.

## Local preview

Serve this directory with any static HTTP server, then open the root URL.
The admin sign-in page is available at `/admin/`.

## Supabase setup

Configure the project URL and publishable key in `supabase-config.js`.
Database migrations are in `supabase/migrations/`.

## GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` deploys the site from
the `main` branch. Enable GitHub Pages with GitHub Actions as the build source
in the repository settings.
