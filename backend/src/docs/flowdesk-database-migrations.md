# Database Migrations

## Overview

FlowDesk uses **`node-pg-migrate`** to manage PostgreSQL database schema changes.

Sequelize is used by the NestJS application to work with the database, while migrations are used to create and change the database schema.

```text
NestJS
  ↓
Sequelize
  ↓
PostgreSQL

Schema changes
  ↓
node-pg-migrate
  ↓
SQL migration files
  ↓
PostgreSQL
```

---

## Why We Use Migrations

Migrations provide a version-controlled history of database changes.

Instead of manually changing the database, every schema change is represented by a migration file and committed to Git.

Example:

```text
backend/
└── migrations/
  ├── 001_create_users_and_roles.sql
  ├── 002_create_auth_tokens.sql
  ├── 003_create_projects_and_members.sql
  ├── 004_create_issues.sql
  ├── 005_create_comments_and_mentions.sql
  ├── 006_create_activity_log.sql
  ├── 007_create_notifications_and_email_outbox.sql
  ├── 008_create_feature_settings.sql
  └── 009_seed_roles_and_permissions.sql
```

Each migration is executed in order and recorded by `node-pg-migrate`.

---

## Configuration

Migration commands are defined in `backend/package.json`:

```json
{
  "scripts": {
    "migration:up": "node-pg-migrate up --envPath .env --schema flowdesk --migrations-schema flowdesk --create-schema --create-migrations-schema",
    "migration:down": "node-pg-migrate down --envPath .env --schema flowdesk --migrations-schema flowdesk --create-schema --create-migrations-schema"
  }
}
```

### Options

| Option                         | Purpose                                           |
| ------------------------------ | ------------------------------------------------- |
| `--envPath .env`               | Loads environment variables from `backend/.env`   |
| `--schema flowdesk`            | Uses the `flowdesk` PostgreSQL schema             |
| `--migrations-schema flowdesk` | Stores the migration tracking table in `flowdesk` |
| `--create-schema`              | Creates `flowdesk` if it does not exist           |
| `--create-migrations-schema`   | Creates the migration-tracking schema if needed   |

Therefore the database structure is:

```text
flowdesk
├── users
├── pgmigrations
└── ...
```

---

## Database Connection

`node-pg-migrate` uses the `DATABASE_URL` environment variable.

Example:

```env
DATABASE_URL=postgres://<user>:<password>@localhost:5432/flowdesk
```

The `.env` file is located inside the backend:

```text
backend/.env
```

Database credentials must not be committed to Git.

---

## Creating a Migration

Migration files are created manually as plain SQL files.

Location:

```text
backend/migrations/
```

The initial baseline is split into these topic files:

```text
001_create_users_and_roles.sql
002_create_auth_tokens.sql
003_create_projects_and_members.sql
004_create_issues.sql
005_create_comments_and_mentions.sql
006_create_activity_log.sql
007_create_notifications_and_email_outbox.sql
008_create_feature_settings.sql
009_seed_roles_and_permissions.sql
```

After launch, never edit an applied migration; add a new numbered file instead.

---

## Running Migrations

From the `backend` directory:

```bash
npm run migration:up
```

`node-pg-migrate` checks the migration tracking table:

```text
flowdesk.pgmigrations
```

It compares the migrations that exist in the project with the migrations already recorded in the database.

Only pending migrations are executed.

If there are no pending migrations, nothing is changed.

---

## Migration Tracking

`node-pg-migrate` maintains:

```text
flowdesk.pgmigrations
```

Conceptually:

```text
name                  run_on
--------------------  -------------------
001_create_users_and_roles       2026-09-05 ...
002_create_auth_tokens           2026-09-05 ...
```

This table tells `node-pg-migrate` which migrations have already been executed.

---

## Important Rule: Do Not Edit Executed Migrations

Once a migration has successfully run, treat it as **immutable**.

The initial nine migrations are a pre-launch baseline. Once the application has
launched, preserve every applied file and add a new numbered SQL file for each
schema change. Demo and test data must come from a seed script, not migrations.

---

## Rollback

To roll back the latest migration:

```bash
npm run migration:down
```

Use rollback carefully, especially when migrations contain destructive operations such as dropping tables or columns.

---

## Sequelize Synchronization

Sequelize is configured with:

```ts
synchronize: false;
```

This is intentional.

Sequelize must not automatically modify the database schema.

Schema changes are controlled by migrations.

```text
Developer changes schema
        ↓
Create SQL migration
        ↓
npm run migration:up
        ↓
PostgreSQL schema updated
```

---

## Development Workflow

When a database change is required:

```text
1. Change the database design
          ↓
2. Create a new SQL migration
          ↓
3. Run npm run migration:up
          ↓
4. Verify the database
          ↓
5. Commit the migration file to Git
```

---

## Project Structure

Relevant backend structure:

```text
backend/
├── migrations/
│   ├── 001_create_users_and_roles.sql
│   └── ...
│
├── src/
│   ├── db_config/
│   │   └── database.config.ts
│   ├── models/
│   └── app.module.ts
│
├── .env
├── package.json
└── ...
```

---

## Quick Reference

### Apply pending migrations

```bash
npm run migration:up
```

### Roll back the latest migration

```bash
npm run migration:down
```

### Migration files

```text
backend/migrations/
```

### Migration tracking table

```text
flowdesk.pgmigrations
```

### Database schema

```text
flowdesk
```

### Migration format

```text
Plain SQL
```

### Sequelize schema synchronization

```text
synchronize: false
```

---

## Key Principle

> **Migrations are the history of the database. Once a migration has been executed, don't modify it. Create a new migration for every subsequent schema change.**
