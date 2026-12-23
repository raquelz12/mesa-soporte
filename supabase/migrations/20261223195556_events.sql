-- Historial: cada ticket registra en ticket_events su creación y cada cambio
-- de categoría o de estado, con quién lo hizo (auth.uid()).
-- Con la clave secreta (la clasificación) auth.uid() es nulo: «Sistema».

create function public.log_ticket_event()
returns trigger
language plpgsql
-- Se ejecuta con los permisos de su dueño, para poder escribir en ticket_events
-- aunque el usuario no tenga permiso de insert (y nunca lo tendrá).
-- auth.uid() sigue siendo el de quien hace la petición: sale de su token.
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- new_value guarda el origen: 'email' o 'manual'.
    insert into public.ticket_events (ticket_id, kind, new_value, actor_id)
    values (new.id, 'creado', new.source::text, auth.uid());
    return null;
  end if;

  -- Primero la categoría y después el estado: al corregir, el historial
  -- muestra la corrección y luego la vuelta a «nuevo» (trigger de asignación).
  if new.category_id is distinct from old.category_id then
    insert into public.ticket_events (ticket_id, kind, old_value, new_value, actor_id)
    values (new.id, 'categoria', old.category_id, new.category_id, auth.uid());
  end if;

  if new.status is distinct from old.status then
    insert into public.ticket_events (ticket_id, kind, old_value, new_value, actor_id)
    values (new.id, 'estado', old.status::text, new.status::text, auth.uid());
  end if;

  -- En un trigger AFTER el valor devuelto no se usa.
  return null;
end;
$$;

-- AFTER: ven la fila ya terminada, incluido lo que cambió tickets_20_assign.
create trigger tickets_events_insert
  after insert on public.tickets
  for each row execute function public.log_ticket_event();

create trigger tickets_events_update
  after update of category_id, status on public.tickets
  for each row execute function public.log_ticket_event();
