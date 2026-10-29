# Flowdesk Deployment Guide

This guide deploys Flowdesk using three providers:

- Cloudflare Pages: Angular frontend
- Render: NestJS API
- Neon: PostgreSQL database

Redis is not currently used by the backend, so it is not part of the hosted setup.
The free tiers are suitable for a demo, not a production availability guarantee.

## Architecture

```text
Browser -> Cloudflare Pages -> Render API -> Neon PostgreSQL
```

The browser downloads the Angular app from Pages. The app sends `/api` requests
to the Render API. The API connects to Neon. The database is independent of the
API service, so API redeploys do not erase database rows.

## Terms

- **Repository (repo):** your source-code project in GitHub.
- **Branch:** a named line of work. This workspace currently uses `master`;
  select the same production branch in the hosting dashboards unless you change it.
- **Build:** compile source code into files or a runnable app.
- **Artifact:** the output produced by a build. For Angular, it is static browser files.
- **Deploy:** publish a build so users can reach it over the internet.
- **Redeploy:** build and publish again after code or configuration changes.
- **CI/CD:** automation that builds and deploys after a GitHub push.
- **Environment variable:** configuration supplied to a running/building service,
  such as a database host. Values marked secret must not be committed to Git.
- **Origin:** scheme + host + port, such as `https://flowdesk.pages.dev`.
- **CORS:** browser security rules that let the API accept requests from the frontend origin.
- **TLS/SSL:** encrypted connections. Neon requires TLS for database traffic.
- **Migration:** a versioned SQL change that creates or updates database structure.
- **Cold start:** delay while a sleeping free API service starts after inactivity.

## 1. Prepare GitHub

1. Commit the deployment changes and push the production branch to GitHub.
   The current branch is `master`, and this workspace already has staged changes;
   review them before committing.
2. Confirm `.env` files, database URLs, OAuth secrets, and JWT secrets are not in Git.
   `.dockerignore` is not the same as `.gitignore`.
3. Do not paste secret values into GitHub source files or chat.

Example after reviewing the staged files:

```bash
git diff --cached
git commit -m "Prepare Flowdesk deployment"
git push origin master
```

## 2. Create the Neon database

1. Create a Neon project and database. Choose a region close to the API region.
2. In the connection details, note the host, port, database name, username,
   password, and connection string. Keep these private.
3. Neon free compute scales to zero after inactivity. Its current free allowance
   and storage cap can change; check [Neon pricing](https://neon.com/pricing).
4. Local Docker data is not copied to Neon automatically. If you need local rows,
   export/import them separately; otherwise this deployment starts with a fresh DB.

The API reads these discrete connection variables:

```text
DB_SERVER=<Neon host>
DB_PORT=<Neon port, usually 5432>
DB_USERNAME=<Neon username>
DB_PASSWORD=<Neon password>
DB_NAME=<Neon database name>
DB_SSL=true
```

`DATABASE_URL` is used by `node-pg-migrate`. Use the Neon-provided connection
string with TLS enabled (`sslmode=require`); keep it private and do not commit it.

## 3. Initialize the database

Run migrations once against Neon before the API serves real traffic. The
migration commands create the `flowdesk` schema and its migration-tracking schema.
From the repository root, export the Neon connection string in your local shell,
then run the command from `backend`:

```bash
cd backend
npm run migration:up
```

The eleven migrations create:

| File                                            | Builds                                           |
| ----------------------------------------------- | ------------------------------------------------ |
| `001_create_users_and_roles.sql`                | Users, roles, permissions, and their link tables |
| `002_create_auth_tokens.sql`                    | Refresh and password-reset tokens                |
| `003_create_projects_and_members.sql`           | Projects and project members                     |
| `004_create_issues.sql`                         | Issues                                           |
| `005_create_comments_and_mentions.sql`          | Comments, replies, and mentions                  |
| `006_create_activity_log.sql`                   | Project activity log                             |
| `007_create_notifications_and_email_outbox.sql` | Notifications and email outbox                   |
| `008_create_feature_settings.sql`               | Feature settings and four defaults               |
| `009_seed_roles_and_permissions.sql`            | Built-in roles, permissions, and grants          |
| `010_add_ai_toggle_to_feature_settings.sql`     | AI enable/disable toggle for feature settings     |
| `011_create_ai_usage_log.sql`                   | AI usage status, token, and latency records       |

To reset the database, drop the schema and apply the migrations again. This
deletes all data in `flowdesk`:

```bash
psql "$DATABASE_URL" -c 'DROP SCHEMA flowdesk CASCADE;'
cd backend
npm run migration:up
```

After launch, never edit an applied migration; add a new numbered file instead.
Demo and test data belongs in a seed script, not in migrations. The migrations
only seed the built-in roles, permissions, grants, and default feature settings.

## 4. Deploy the API to Render

Create a **Web Service** from the GitHub repository:

- Runtime: Node
- Branch: `master` (or your chosen production branch)
- Root directory: repository root
- Build command:

```bash
npm ci && npm run build --workspace=shared && npm run build --workspace=backend
```

- Start command:

```bash
npm run start:prod --workspace=backend
```

Add these Render environment variables. Use Neon values from step 2:

```text
NODE_ENV=production
JWT_SECRET=<a unique random secret>
DB_SERVER=<Neon host>
DB_PORT=<Neon port>
DB_USERNAME=<Neon username>
DB_PASSWORD=<Neon password>
DB_NAME=<Neon database name>
DB_SSL=true
DATABASE_URL=<Neon connection string>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
CORS_ORIGINS=<Cloudflare Pages origin, added in step 5>
```

Render supplies `PORT`; the Nest app listens on it. Generate a strong JWT secret
locally (for example, `openssl rand -base64 48`) and enter it directly in Render.
Never reuse the local Docker value `local-dev-secret`.

Render gives the API a URL similar to `https://your-api.onrender.com`. Save that
URL; it is public configuration, not a secret. Free Render APIs sleep while idle
and may take about a minute to wake. Review the current
[Render free-tier limits](https://render.com/docs/free).

### AI issue drafting

Flowdesk can suggest a cleaner issue title, description, and priority from a rough note entered in the create-issue drawer. This is only a draft: the user reviews it and clicks a button to fill the form; the AI never saves or updates an issue.

Set these environment variables in Render only (never in frontend code or committed files): `AI_PROVIDER=gemini`, `AI_API_KEY=<Google AI Studio key>`, `AI_MODEL=<verified Gemini model ID>`, `AI_TIMEOUT_MS=10000`, `AI_MAX_OUTPUT_TOKENS=500`, `AI_THINKING_LEVEL=<model-supported minimum>`, `AI_RETRY_BACKOFF_MS=250`, `AI_TIMING_LOG=false`, and `AI_DAILY_LIMIT_PER_USER=30`. The measured lightweight choice was `gemini-3.5-flash-lite` with `AI_THINKING_LEVEL=MINIMAL`; verify `AI_MODEL` against Google's current `models.list` response before deployment. Keep the model ID in `AI_MODEL`, not in the frontend. The admin kill switch lives under the Issues category in the admin settings, and the feature automatically turns off if the provider is not Gemini or the API key or model is not configured. The daily limit is a rolling 24-hour cap per user, defaulting to 30 requests.

Privacy note: the rough note and the project name are transmitted to the AI provider, and nothing else. Emails, member names, assignees, and other record data are not sent. The AI response is not stored in the issue record or any user-visible log, and the model output is only used to populate the draft preview.

## 5. Deploy Angular to Cloudflare Pages

Create a Pages project connected to the same GitHub repo:

- Production branch: `master` (or your chosen production branch)
- Root directory: repository root
- Build command:

```bash
npm ci && npm run build --workspace=shared && npm run build --workspace=frontend
```

- Build output directory: `frontend/dist/frontend/browser`
- Build environment variable: `NODE_VERSION=22`

The production Angular environment is in
`frontend/src/environments/environment.production.ts`. Replace
`https://REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` with the actual Render
API URL from step 4, then commit and push. The API URL is included in the public
frontend bundle, so it must never contain a credential.

After Pages finishes, it gives you a URL similar to
`https://your-site.pages.dev`. Copy the origin (no trailing slash) into Render's
`CORS_ORIGINS` variable and redeploy the API.

Pages is connected to GitHub, so later pushes to the production branch trigger
frontend deployments automatically. Pages build limits are listed in the
[Cloudflare Pages docs](https://developers.cloudflare.com/pages/platform/limits/).

## 6. Configure Google sign-in

In Google Cloud Console, open the OAuth client used by Flowdesk and add the Pages
origin, such as `https://your-site.pages.dev`, to **Authorized JavaScript origins**.
Keep the same client ID in the Angular environment and Render variable. Put the
client secret only in Render. Save changes in Google Cloud and test sign-in from
the deployed site.

The frontend and API have different provider domains. The API refresh cookie is
therefore configured as `Secure` and `SameSite=None` in production; browsers still
may restrict third-party cookies. For a polished deployment, use custom domains
under the same registered domain, such as `app.example.com` and
`api.example.com`, and allow the app origin in `CORS_ORIGINS`.

## 7. Verify the deployment

1. Open the Pages URL and confirm the app loads over HTTPS.
2. Register or sign in with Google. Check browser DevTools → Network if sign-in fails.
3. Confirm API requests reach the Render URL and are not blocked by CORS.
4. Create a project, add another user, and create/assign an issue to test database
   writes and notification delivery.
5. Check Render logs and Neon tables if an API request fails.

## Redeploys and data safety

With both GitHub integrations enabled, commit and push to the configured production
branch to redeploy. A frontend-only change normally rebuilds Pages; an API change
rebuilds Render. Database migrations must be run when a schema change is added.
Redeploying either app does not reset Neon, but destructive migrations and provider
account/database deletion can remove data. Keep backups for anything important.

## Interview explanation

“I separated the app into a static Angular frontend, a NestJS API, and a managed
PostgreSQL database. Cloudflare Pages serves the compiled frontend, Render runs the
API, and Neon persists the data. GitHub-based CI/CD redeploys each service after a
push. I keep secrets in provider environment variables, configure CORS for the
frontend origin, use TLS for database connections, and apply schema changes with
versioned migrations. The free API can cold-start after inactivity, so this setup
is for a demo rather than a strict-uptime production workload.”
