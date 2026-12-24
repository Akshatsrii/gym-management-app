# Gym backend

The backend uses PostgreSQL. On startup it creates the required tables and indexes if they do not already exist.

## Configure PostgreSQL

Set `DATABASE_URL` to a PostgreSQL connection string before starting the server. If it is unset, the backend connects to `postgresql://postgres:postgres@localhost:5432/gym_management`. Create that database first. Set `PGSSL=true` when the database requires TLS.

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/gym_management"
npm start
```

## Import existing MongoDB data

Back up both databases first. The importer keeps existing MongoDB `_id` values so document references remain valid. It copies the `admins`, `plans`, `users`, and `payments` collections and requires an empty PostgreSQL target; it does not delete or modify MongoDB data.

Set `MONGO_URI`, `MONGO_DB`, and `DATABASE_URL`, then run:

```powershell
$env:MONGO_URI = "mongodb://localhost:27017"
$env:MONGO_DB = "Gym_backend"
$env:DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/gym_management"
npm run migrate:mongodb
```

After verifying the imported records, remove MongoDB-only migration settings from the environment and start the backend with `npm start`.
