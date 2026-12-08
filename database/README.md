# Database backup and restore

`medicare_dump.sql` is the required single-file PostgreSQL schema-and-data export from the configured database. The configured source in `backend/.env` is Neon database `medicare_db`.

- `schema.sql` is the DDL-only copy of the backend migration.
- `seed-workspace.js` is a copy of the demo workspace seed used by the backend.

## Restore check

Restore into a disposable database named `medicare_restore` so the configured Neon database is preserved:

```sh
dropdb --if-exists --username="$PGUSER" medicare_restore
createdb --username="$PGUSER" medicare_restore
psql --set ON_ERROR_STOP=on --username="$PGUSER" --dbname=medicare_restore --file=database/medicare_dump.sql
```

Point the backend at the restored database, restart it, then sign in with a demo account:

```sh
DATABASE_URL="postgresql://$PGUSER:$PGPASSWORD@localhost:5432/medicare_restore" npm --prefix backend run start
```

Demo password: `CareLoop123!`. Do not point the destructive `dropdb` command at the hosted source database.
