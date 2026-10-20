# Flowdesk local containers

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

The nine migrations build:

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

To run migrations from `backend`, use `npm run migration:up`. To reset the local
database schema, drop it and apply the migrations again:

```bash
docker compose exec postgres psql -U postgres -d flowdesk -c 'DROP SCHEMA flowdesk CASCADE;'
docker compose exec -e DATABASE_URL=postgres://postgres:postgres@postgres:5432/flowdesk backend npm run migration:up --workspace=backend
```

After launch, never edit an applied migration; add a new numbered file instead.
Demo and test data belongs in a seed script, not in migrations.

Stop the containers with `docker compose down`. PostgreSQL data is kept in the
`postgres_data` volume; remove it with `docker compose down -v` to reset the
local database.
