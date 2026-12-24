-- Shows what each user can do in our schema. Fails when a right is missing or not planned.
\set ON_ERROR_STOP on

create temporary view rights as
with objects as (
    select '(schema)' as name, null::oid as table_id, array['USAGE', 'CREATE'] as privileges
    union all
    select relname, oid, array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN']
    from pg_class
    where relnamespace = 'flight_search'::regnamespace and relkind = 'r'
)
select
    users.rolname as user_name,
    objects.name as object_name,
    coalesce(string_agg(privilege, ', ' order by position) filter (where
        case when table_id is null
            then has_schema_privilege(users.oid, 'flight_search', privilege)
            else has_table_privilege(users.oid, table_id, privilege)
        end), 'none') as rights
from pg_roles as users
cross join objects
cross join unnest(privileges) with ordinality as list (privilege, position)
-- anon, authenticated and service_role are the users of the Supabase Data API.
where users.rolname in ('flights_api', 'flights_generator', 'anon', 'authenticated', 'service_role')
group by users.rolname, objects.name;

select * from rights order by user_name, object_name;

do $$
begin
    if (select count(*) from rights
        where user_name in ('flights_api', 'flights_generator') and object_name in ('airports', 'flights')) <> 4
    then
        raise exception 'A user or a table is missing.';
    end if;

    if exists (
        select from rights
        where rights <> case user_name || ' ' || object_name
            when 'flights_api (schema)' then 'USAGE'
            when 'flights_api airports' then 'SELECT'
            when 'flights_api flights' then 'SELECT'
            when 'flights_generator (schema)' then 'USAGE'
            when 'flights_generator airports' then 'SELECT'
            when 'flights_generator flights' then 'SELECT, INSERT, UPDATE, DELETE'
            else 'none'
        end)
    then
        raise exception 'The rights in the table above are not the planned ones.';
    end if;
end $$;

\echo All rights are as planned.
