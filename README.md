© 2026 Naresh Mewada. All rights reserved. This repository is public for portfolio and evaluation purposes only. Copying, redistribution, or reuse without permission is not permitted.

# FlowDesk

FlowDesk is a full-stack project and issue-management workspace built to demonstrate
production-oriented Angular and NestJS engineering. It combines role-based access,
real-time collaboration, notifications, and optional AI-assisted issue drafting.

## Live demo note

The demo backend and database run on free hosting, so the first request after
inactivity may take up to a minute. [Wake up the server](https://flowdesk-api-mfrf.onrender.com/health/warm).

## Screenshots

Here are some screenshots of the flowdesk project :

| Dashboard Dark Mode | Dashboard Light Mode |
| :---: | :---: |
| <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 49 12 PM" src="https://github.com/user-attachments/assets/fc93bc15-dd3f-4551-8094-9a7eeea952e9" /> | <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 17 20 PM" src="https://github.com/user-attachments/assets/488cac40-3224-4931-a15d-eb7eea9a6b7b" /> |


| Kanban Board |
| :---: |
| <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 08 22 PM" src="https://github.com/user-attachments/assets/4f2549b9-1a5e-4343-b764-a978533eba02" /> |


| AI Issue Drafting | Issue Detail Page |
| :---: | :---: |
| <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 18 29 PM" src="https://github.com/user-attachments/assets/86b6afc5-cd17-41b2-b918-b158b5e69613" /> | <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 16 54 PM" src="https://github.com/user-attachments/assets/ce515c63-1c74-43c9-8c59-6b7cd816e2da" /> |


| Permissions and Roles | All Notifications |
| :---: | :---: |
| <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 21 52 PM" src="https://github.com/user-attachments/assets/a5a17e65-ff59-4d9b-aca6-d009705bee6f" /> | <img width="1280" height="832" alt="Screenshot 2026-12-18 at 6 22 03 PM" src="https://github.com/user-attachments/assets/54d4d60b-5cc6-48c8-8062-7ca218886db1" /> |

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
