# Database migrations

Run `npm run db:migrate` from the repository root with `DATABASE_URL` configured. The runner applies pending numbered SQL files in filename order and records their filenames in `schema_migrations`. Concurrent runs take turns using a transaction-level lock. A failure rolls back the pending batch. Add a new numbered SQL file when changing an existing schema.

The integration suite uses the same SQL files in isolated test schemas.
