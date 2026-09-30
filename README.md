# Flowdesk local containers

Build and start the frontend, backend, PostgreSQL, and Redis locally:

```bash
docker compose up --build
```

Open the frontend at <http://localhost:4200>. The backend API is at
<http://localhost:3001>, PostgreSQL listens on 5432, and Redis on 6379. The local
database credentials are `postgres` / `postgres` for the `flowdesk` database.

On a fresh database, apply the schema migrations once after the containers start:

```bash
docker compose exec postgres psql -U postgres -d flowdesk -c 'CREATE SCHEMA IF NOT EXISTS flowdesk;'
docker compose exec -e DATABASE_URL=postgres://postgres:postgres@postgres:5432/flowdesk backend npm run migration:up --workspace=backend
```

Stop the containers with `docker compose down`. PostgreSQL data is kept in the
`postgres_data` volume; remove it with `docker compose down -v` to reset the
local database.
