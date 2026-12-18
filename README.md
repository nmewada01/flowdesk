© 2026 Naresh Mewada. All rights reserved. This repository is public for portfolio and evaluation purposes only. Copying, redistribution, or reuse without permission is not permitted.

# FlowDesk

FlowDesk is a full-stack project and issue-management workspace built to demonstrate
production-oriented Angular and NestJS engineering. It combines role-based access,
real-time collaboration, notifications, and optional AI-assisted issue drafting.

**Live demo:** [Add your free deployment URL here]

## Live demo note

The demo backend and database run on free hosting, so the first request after
inactivity may take up to a minute. [Wake up the server](https://flowdesk-api-mfrf.onrender.com/health/warm).

## What recruiters can evaluate

- Clean separation between Angular, NestJS, shared contracts, and PostgreSQL schema
- JWT authentication with refresh-token rotation and reuse detection
- Google OAuth verification performed on the backend
- Role and permission guards across project and administrative actions
- Real-time board and notification updates over Socket.IO
- Comment mentions, email outbox delivery, and notification retry behavior
- Optional AI issue drafting with provider retries, timeouts, token usage, and limits
- PostgreSQL migrations, schema documentation, and focused unit tests

## Features

- Register, log in, refresh sessions, reset passwords, and sign in with Google
- Create projects, invite members, assign roles, and manage project access
- Create, update, assign, filter, and organize issues on a collaborative board
- Add comments, replies, mentions, and activity records
- Receive real-time board and notification updates
- Use an email outbox with retryable delivery status
- Enable or disable AI issue drafting through admin feature settings
- Review permissions, feature settings, and AI usage information

## Tech stack

### Frontend

- Angular
- TypeScript
- RxJS
- Angular Material-style component architecture
- Socket.IO client

### Backend

- NestJS
- TypeScript
- Sequelize with PostgreSQL
- JWT and Passport
- Google OAuth verification
- Socket.IO
- `@nestjs/config` with startup environment validation

### Data and tooling

- PostgreSQL
- `node-pg-migrate`
- Docker and Docker Compose
- Jest
- ESLint and Prettier
- Shared TypeScript contracts

## Architecture

The repository is organized as a small monorepo:

```text
flowdesk/
├── frontend/       Angular application
├── backend/        NestJS API and PostgreSQL migrations
├── shared/         Shared TypeScript contracts and enums
└── docker-compose.yml
```

The Angular app communicates with the NestJS API through typed HTTP and Socket.IO
clients. The backend uses feature modules for authentication, users, roles,
projects, issues, comments, notifications, settings, maintenance, and AI
drafting. Shared contracts keep frontend and backend DTO shapes aligned.

PostgreSQL is the source of truth. Sequelize models map to the schema created by
numbered migrations. Authentication uses short-lived access tokens and rotating
HTTP-only refresh tokens. Permission checks are enforced by NestJS guards.

## Screenshots

Screenshots are intentionally left as placeholders for the public portfolio
version:

- `screenshots/dashboard.png` — project dashboard
- `screenshots/board.png` — collaborative issue board
- `screenshots/admin.png` — feature settings and access management

## Local setup

The application requires your own environment variables and database. No real
credentials are included in this repository.

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and provide your own values. The required values are:

- `DB_SERVER`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, and `DB_NAME`
- A long random `JWT_SECRET`
- Your own `GOOGLE_CLIENT_ID`

Optional integrations include Sendliberty email delivery and Gemini AI issue
drafting. Leave their API keys blank when those integrations are not in use.

### 3. Start local PostgreSQL

Docker Compose starts PostgreSQL with dummy local credentials:

```bash
docker compose up -d postgres
```

The local database is `flowdesk`, with user `flowdesk_local` and password
`flowdesk_local_password`. These credentials are for local development only.

### 4. Apply migrations

```bash
npm run migration:up --workspace=backend
```

The migrations create the schema and seed only the built-in roles, permissions,
and feature-setting defaults needed by the application. Do not apply a database
dump or import real user data.

### 5. Run the applications

In separate terminals:

```bash
npm run start:dev --workspace=backend
npm run start --workspace=frontend
```

- Frontend: `http://localhost:4200`
- Backend: `http://localhost:3000`

For a full Docker Compose stack:

```bash
docker compose up --build
```

The frontend API base URL is configured in
`frontend/src/environments/environment.ts` and
`frontend/src/environments/environment.production.ts`. These files contain
non-secret values only.

## Validation

```bash
npm run build --workspace=backend
npm run build --workspace=frontend
npm test --workspace=backend -- --runInBand
```

## Public repository safety

The repository intentionally does not include `.env` files, private keys,
database dumps, real user data, or live credentials. The backend validates
required startup configuration with `@nestjs/config` and class-validator.

Before publishing a fork or deployment, review the repository with gitleaks,
rotate any key that may have been exposed, and clean Git history when needed.
