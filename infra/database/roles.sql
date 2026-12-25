-- Once as postgres, before the first migration. Then set the passwords with \password
\set ON_ERROR_STOP on

begin;

create role flights_migrator login;
create role flights_api login;
create role flights_generator login;

-- Only a member of a role can make that role the owner of a schema
grant flights_migrator to postgres;
create schema flight_search authorization flights_migrator;

commit;
