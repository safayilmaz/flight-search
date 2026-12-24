# 3. Database access

## Context

The API, the migrations and the flight generator use the same live database, but they need different rights. The API is public, so a mistake there must not change any data.

## Decision

- There are three database users. `flights_migrator` owns the tables. `flights_api` can only read. `flights_generator` can change flights and read airports.
- A script in `infra/database/` creates the users once. The migrations give them their rights table by table.
- GitHub Actions runs the migrations before it updates the API. If a migration fails, the API stays as it is.
- The API reads its connection string from AWS Parameter Store when it starts, but only on Lambda. In a normal environment variable, the password would be readable in the Lambda console.
- The connection strings of the other two users are in GitHub Secrets.
- The Supabase Data API is off, and its users have no rights on our tables.

## Consequences

- A new table is closed to the API until a migration gives it the right to read.
- The old API runs for a short time on the new tables, so a migration must not break it.
- The API reads the password only when it starts. After a password change, Lambda has to start it again.
- Locally there is only one user. CI creates all three and checks their rights.
