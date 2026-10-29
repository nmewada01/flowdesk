# Flowdesk

Live demo: <https://flowdesk-frontend.pages.dev/>

## Local containers

Build and start the frontend, backend, PostgreSQL, and Redis locally:

```bash
docker compose up --build
```

Open the frontend at <http://localhost:4200>. The backend API is at
<http://localhost:3001>, PostgreSQL listens on 5432, and Redis on 6379. The local
database credentials are `postgres` / `postgres` for the `flowdesk` database.

On a fresh database, apply the schema migrations after the containers start. The
migration command creates the `flowdesk` and migration-tracking schemas:

```bash
docker compose exec -e DATABASE_URL=postgres://postgres:postgres@postgres:5432/flowdesk backend npm run migration:up --workspace=backend
```

The eleven migrations build:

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

To run migrations from `backend`, use `npm run migration:up`. To reset the local
database schema, drop it and apply the migrations again:

```bash
docker compose exec postgres psql -U postgres -d flowdesk -c 'DROP SCHEMA flowdesk CASCADE;'
docker compose exec -e DATABASE_URL=postgres://postgres:postgres@postgres:5432/flowdesk backend npm run migration:up --workspace=backend
```

After launch, never edit an applied migration; add a new numbered file instead.
Demo and test data belongs in a seed script, not in migrations.

## AI issue drafting

Flowdesk can draft a clearer issue title and description from a rough note in the new issue drawer. The AI only sees the rough note and the project name, never emails, names, assignees, or other issue metadata, and it never creates or saves the issue itself.

Set the following values in the Render environment variables for the API service (not in frontend code): `AI_PROVIDER=gemini`, `AI_API_KEY=<Google AI Studio key>`, `AI_MODEL=<verified Gemini model ID>`, `AI_TIMEOUT_MS=10000`, `AI_MAX_OUTPUT_TOKENS=500`, `AI_THINKING_LEVEL=<model-supported minimum>`, `AI_RETRY_BACKOFF_MS=250`, `AI_TIMING_LOG=false`, and `AI_DAILY_LIMIT_PER_USER=30`. The measured lightweight choice was `gemini-3.5-flash-lite` with `AI_THINKING_LEVEL=MINIMAL`; verify `AI_MODEL` against Google's current model list before deployment. The feature is disabled when the provider is not Gemini, the API key or model is missing, or when the issue category's admin switch is off.

The default daily cap is 30 issue-draft requests per user in a rolling 24-hour period. The issue-drafting toggle lives in the admin settings for the Issues category and can be turned off without removing the feature entirely.

The AI draft is a suggestion only; the user must review and use it manually before saving. The API never stores the user's rough note or the model output in the database, and only the project name and rough text are sent to the AI provider.

To benchmark the provider directly, set `AI_API_KEY`, `AI_MODEL`, and the model-supported `AI_THINKING_LEVEL` in the backend runtime environment, then run `npm run ai:benchmark --workspace=backend -- --config=after`. Set optional `AI_BENCHMARK_ALTERNATIVE_MODEL` and `AI_BENCHMARK_THINKING_LEVEL` to a model ID and its supported thinking level before using `--config=alternative`; use `--config=before` to replay the original prompt/generation settings (the endpoint's new retry cap remains one). The benchmark pauses 4.5 seconds between calls by default to reduce provider 429s; tune this with `AI_BENCHMARK_PAUSE_MS`. Add `--assert` to fail unless all after-profile requests succeed and meet the median (3 seconds) and p95 (6 seconds) targets; the script prints timing/token aggregates only and does not print draft contents or environment values.
