-- Permisos por rol.
--   * El administrador lee todo; solo cambia category_id (para corregir) y reviewed.
--   * Un responsable lee y mueve solo sus tickets; solo cambia status.
--   * Todos los usuarios con sesión leen profiles y categories.
--   * Nadie crea ni borra desde el navegador; sin sesión no se lee nada.
--   * La clave secreta (clasificación e importación) no tiene límite.

-- ---------------------------------------------------------------------------
-- is_admin()
-- ---------------------------------------------------------------------------

-- security definer: lee profiles sin pasar por RLS, así no hay recursión ni se
-- repite la consulta con las políticas aplicadas.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Las funciones de public se publican como API (/rpc/is_admin): sin sesión, no.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Permisos de tabla: sin ellos, RLS ni siquiera se evalúa.
-- ---------------------------------------------------------------------------

grant select on public.profiles, public.categories, public.tickets, public.ticket_events
  to authenticated;

-- update solo en las tres columnas que algún rol puede cambiar: segunda barrera
-- por si la guarda fallara. Qué columna puede cambiar cada rol lo decide la guarda.
grant update (category_id, reviewed, status) on public.tickets to authenticated;

-- Sin insert ni delete para nadie. anon sigue sin ningún permiso.

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

-- (select …) hace que auth.uid() e is_admin() se calculen una vez por consulta
-- y no una vez por fila (recomendación de rendimiento de Supabase).

create policy "Usuarios con sesión leen los perfiles"
  on public.profiles for select to authenticated
  using (true);

create policy "Usuarios con sesión leen las categorías"
  on public.categories for select to authenticated
  using (true);

create policy "El administrador lee todo; cada responsable, lo suyo"
  on public.tickets for select to authenticated
  using ((select public.is_admin()) or assignee_id = (select auth.uid()));

-- Un ticket ajeno no cumple using: el update afecta a 0 filas, sin error.
create policy "El administrador o el responsable actualizan"
  on public.tickets for update to authenticated
  using ((select public.is_admin()) or assignee_id = (select auth.uid()))
  with check ((select public.is_admin()) or assignee_id = (select auth.uid()));

-- La subconsulta sobre tickets ya pasa por RLS: se ven los eventos de los
-- tickets que se pueden ver.
create policy "Eventos de los tickets que se pueden ver"
  on public.ticket_events for select to authenticated
  using (exists (select 1 from public.tickets t where t.id = ticket_id));

-- ---------------------------------------------------------------------------
-- Guarda de columnas (RLS limita filas, no columnas)
-- ---------------------------------------------------------------------------

create function public.guard_ticket_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Clave secreta (clasificación e importación): sin límite.
  if auth.uid() is null then
    return new;
  end if;

  -- Se compara la fila entera menos las columnas permitidas: así quedan
  -- protegidas también las columnas que se añadan en el futuro.
  if public.is_admin() then
    if (to_jsonb(new) - 'category_id' - 'reviewed')
       is distinct from (to_jsonb(old) - 'category_id' - 'reviewed') then
      raise exception 'El administrador solo puede cambiar la categoría y «revisado»'
        using errcode = '42501';
    end if;

    -- Solo corrige: ni clasifica un ticket sin categoría ni se la quita.
    if new.category_id is distinct from old.category_id
       and (old.category_id is null or new.category_id is null) then
      raise exception 'Solo la clasificación pone o quita la categoría'
        using errcode = '42501';
    end if;
  else
    if (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
      raise exception 'Un responsable solo puede cambiar el estado'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- Postgres ejecuta los triggers BEFORE por orden alfabético: tickets_10_guard va
-- antes que tickets_20_assign. La guarda solo ve lo que pidió el usuario; el paso
-- a «nuevo» que hace la asignación al corregir llega después y no se bloquea.
create trigger tickets_10_guard
  before update on public.tickets
  for each row execute function public.guard_ticket_update();
