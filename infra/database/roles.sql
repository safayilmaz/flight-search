-- Run this once as postgres, before the first migration. Set the passwords afterwards with \password.
\set ON_ERROR_STOP on

begin;

create role flights_migrator login;
create role flights_api login;
create role flights_generator login;

-- postgres can only make another role the owner of a schema when it is a member of that role.
grant flights_migrator to postgres;
create schema flight_search authorization flights_migrator;

commit;
