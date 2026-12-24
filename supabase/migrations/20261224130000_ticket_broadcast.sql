-- Tiempo real: cuando cambia un ticket, un aviso vacío a quien lo tiene en pantalla.
--   * Canal «tickets:<id del responsable>», uno por responsable, y «tickets:admin».
--   * El aviso no lleva datos: la página vuelve a pedir los tickets y decide RLS.
--   * Se avisa también al responsable anterior. Por eso Broadcast y no Postgres
--     Changes, que solo avisa a quien puede leer la fila: el ticket que ya no es
--     suyo se le quedaría en el tablero.

-- ---------------------------------------------------------------------------
-- Quién escucha cada canal (son privados: sin política, nadie)
-- ---------------------------------------------------------------------------

-- Solo select: escuchar. Sin política de insert, nadie envía desde el navegador.
create policy "Cada uno escucha su canal de tickets"
  on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and (
      (select realtime.topic()) = 'tickets:' || (select auth.uid())::text
      or ((select realtime.topic()) = 'tickets:admin' and (select public.is_admin()))
    )
  );

-- ---------------------------------------------------------------------------
-- El aviso
-- ---------------------------------------------------------------------------

create function public.broadcast_ticket_change()
returns trigger
language plpgsql
-- Con los permisos de su dueño: los usuarios no pueden escribir en realtime.messages.
security definer
set search_path = ''
as $$
declare
  v_topic text;
begin
  for v_topic in
    -- distinct: si el responsable no cambia, un solo aviso. En un alta old es
    -- nulo y en un borrado lo es new.
    select distinct 'tickets:' || a.id::text
    from (values (old.assignee_id), (new.assignee_id)) as a(id)
    where a.id is not null
    union all
    -- El orden de la columna solo le importa a su responsable.
    select 'tickets:admin'
    where tg_op <> 'UPDATE'
       or (to_jsonb(new) - 'board_position') is distinct from (to_jsonb(old) - 'board_position')
  loop
    perform realtime.send('{}'::jsonb, 'cambio', v_topic, true);
  end loop;
  return null;
exception when others then
  -- Un fallo del aviso nunca impide guardar el ticket: se verá al recargar.
  raise warning 'No se pudo avisar del cambio de ticket: %', sqlerrm;
  return null;
end;
$$;

create trigger tickets_90_broadcast
  after insert or update or delete on public.tickets
  for each row execute function public.broadcast_ticket_change();
