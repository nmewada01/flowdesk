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
    ├── 001_create_user.sql
    ├── 002_add_user_role.sql
    └── 003_create_projects.sql
```

Each migration is executed in order and recorded by `node-pg-migrate`.

---

## Configuration

Migration commands are defined in `backend/package.json`:

```json
{
  "scripts": {
    "migration:up": "node-pg-migrate up --envPath .env --schema flowdesk --migrations-schema flowdesk",
    "migration:down": "node-pg-migrate down --envPath .env --schema flowdesk --migrations-schema flowdesk"
  }
}
```

### Options

| Option | Purpose |
|---|---|
| `--envPath .env` | Loads environment variables from `backend/.env` |
| `--schema flowdesk` | Uses the `flowdesk` PostgreSQL schema |
| `--migrations-schema flowdesk` | Stores the migration tracking table in `flowdesk` |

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

Use sequential and descriptive names:

```text
001_create_user.sql
002_add_user_role.sql
003_create_projects.sql
```

Example:

```sql
CREATE TABLE flowdesk.projects (
    id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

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
001_create_user       2026-09-05 ...
002_add_user_role     2026-09-05 ...
```

This table tells `node-pg-migrate` which migrations have already been executed.

---

## Important Rule: Do Not Edit Executed Migrations

Once a migration has successfully run, treat it as **immutable**.

### Wrong

```text
001_create_user.sql
        ↓
already executed
        ↓
modify the SQL
```

### Correct

```text
001_create_user.sql       ← keep unchanged
002_add_user_role.sql     ← create a new migration
```

For example, if `001_create_user.sql` already created the `users` table and later we need a `role` column, create:

```text
002_add_user_role.sql
```

```sql
ALTER TABLE flowdesk.users
ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'user';
```

Then run:

```bash
npm run migration:up
```

Only the new migration will be executed.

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
synchronize: false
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

Example:

```text
migrations/
├── 001_create_user.sql
├── 002_add_user_role.sql
└── 003_create_projects.sql
```

---

## Project Structure

Relevant backend structure:

```text
backend/
├── migrations/
│   ├── 001_create_user.sql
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
