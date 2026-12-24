-- Orden de prioridad dentro de cada columna del kanban.
--   * board_position: posición del ticket en su columna (1, 2, 3…). Vacía si nadie
--     ha ordenado esa columna: el tablero pone primero los ordenados y debajo el
--     resto, del más antiguo al más reciente.
--   * El responsable reordena una columna entera con reorder_tickets(), con su sesión.
--   * Al cambiar de estado o de responsable, la posición se borra.
--   * Reordenar no queda en el historial: no es un cambio de estado.

alter table public.tickets
  add column board_position integer check (board_position > 0);

-- Segunda barrera, como en rls.sql: qué rol puede cambiarla lo decide la guarda.
grant update (board_position) on public.tickets to authenticated;

-- ---------------------------------------------------------------------------
-- Guarda: un responsable ya puede cambiar el estado y la posición.
-- El administrador, igual que antes: la posición no está entre sus columnas.
-- ---------------------------------------------------------------------------

create or replace function public.guard_ticket_update()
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
    if (to_jsonb(new) - 'status' - 'board_position')
       is distinct from (to_jsonb(old) - 'status' - 'board_position') then
      raise exception 'Un responsable solo puede cambiar el estado y el orden'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Borrar la posición al cambiar de columna o de responsable
-- ---------------------------------------------------------------------------

-- Una posición de otra columna, o del tablero de otro responsable, lo dejaría en
-- un sitio sin sentido. Va después de la asignación (tickets_20_assign), que es
-- quien cambia el responsable y devuelve a «nuevo» al corregir. "update of" mira
-- las columnas que pide el update, no las que cambian otros triggers: por eso
-- incluye category_id (la corrección del administrador) además de status.
create function public.reset_board_position()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.status is distinct from old.status
      or new.assignee_id is distinct from old.assignee_id)
     and new.board_position is not distinct from old.board_position then
    new.board_position := null;
  end if;
  return new;
end;
$$;

create trigger tickets_30_reset_position
  before update of status, category_id on public.tickets
  for each row execute function public.reset_board_position();

-- ---------------------------------------------------------------------------
-- reorder_tickets(estado, ids): guarda el orden de una columna entera
-- ---------------------------------------------------------------------------

-- security invoker (lo normal): se ejecuta con la sesión de quien llama, así que
-- pasan RLS y la guarda. Recibe la columna completa del responsable en el orden
-- nuevo; si sobra, falta o se repite algún ticket (no es suyo, ya cambió de
-- columna, otra pestaña lo movió…), falla y no cambia nada.
create function public.reorder_tickets(p_status public.ticket_status, p_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_column_size integer;
  v_updated integer;
begin
  if auth.uid() is null then
    raise exception 'Hace falta una sesión' using errcode = '42501';
  end if;

  if (select count(distinct id) from unnest(p_ids) as id) <> coalesce(cardinality(p_ids), 0) then
    raise exception 'La lista repite algún ticket' using errcode = '22023';
  end if;

  select count(*) into v_column_size
  from public.tickets
  where status = p_status and assignee_id = auth.uid();

  if v_column_size <> coalesce(cardinality(p_ids), 0) then
    raise exception 'La columna ha cambiado' using errcode = '40001';
  end if;

  update public.tickets t
  set board_position = o.position
  from unnest(p_ids) with ordinality as o(id, position)
  where t.id = o.id
    and t.status = p_status
    and t.assignee_id = auth.uid();

  get diagnostics v_updated = row_count;
  if v_updated <> v_column_size then
    raise exception 'La columna ha cambiado' using errcode = '40001';
  end if;

  return v_updated;
end;
$$;

-- Las funciones de public se publican como API (/rpc/reorder_tickets): sin sesión, no.
revoke execute on function public.reorder_tickets(public.ticket_status, uuid[]) from public, anon;
grant execute on function public.reorder_tickets(public.ticket_status, uuid[]) to authenticated;
