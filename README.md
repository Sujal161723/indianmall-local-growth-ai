# INDIANMALL AI — Local Growth Workspace

Founder-facing workspace for local market expansion, vendor discovery records, geographic coverage and reporting.

## Current implementation
- Responsive light-theme dashboard.
- Supabase Auth founder sign-in.
- Founder-only report endpoint: `indianmall-report-data`.
- City/category/date filters for reports.
- Vendor and CRM CSV exports, complete JSON export, browser Print / Save as PDF.
- Vendor map plots stored latitude/longitude only.
- Vendor CRM table with source links and verification status.
- Agent registry/status view.
- Founder AI chat with persistent Supabase conversation history.
- Secure Supabase Edge Function orchestrator: parses explicit city research requests with OpenAI and discovers source-backed Google Places listings.
- Discovery jobs and vendor source observations are persisted; only returned Google Places coordinates are mapped.

## Backend
- Supabase project: `indianmall-ai-company` (`ap-south-1`).
- Edge Function: `indianmall-report-data` (active; JWT verification enabled).
- Function checks the authenticated user and requires `profiles.role = founder`.
- Browser uses a publishable key only. Never put a Supabase secret/service-role key in this repository.

## Deploy
This is a static site. Import this repository into Vercel with the project root set to `/`. No build command is required; serve `index.html` from the repository root.

## Important limitations
- Vendor discovery and AI-agent execution are not connected yet.
- City launch is not an active research job until the discovery orchestration service is implemented.
- Vendor map pins appear only for saved records with real coordinates.
- Reports reflect saved database records, not sample or generated counts.
- WhatsApp outreach should open a user-reviewed draft; never auto-send without explicit authorization.

## Local preview
Open `index.html` using a static web server. Module imports require internet access for Supabase JS and Leaflet CDN resources.

## Deployment
Production deployments are triggered from the `main` branch through the connected Vercel Git integration.
