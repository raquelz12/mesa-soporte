-- El administrador cambia el responsable de una categoría.
--   * Los tickets abiertos de esa categoría pasan al nuevo responsable con su
--     estado: el trabajo es el mismo, solo cambia de manos.
--   * Los resueltos se quedan con quien los tenía.
--   * Una persona puede llevar varias categorías, o ninguna; una categoría no
--     puede quedarse sin responsable.
--   * No genera eventos: el historial solo registra creación, categoría y estado.

-- ---------------------------------------------------------------------------
-- Permisos: solo owner_id, y solo el administrador
-- ---------------------------------------------------------------------------

grant update (owner_id) on public.categories to authenticated;

-- Un responsable no cumple using: el update afecta a 0 filas, sin error.
create policy "El administrador cambia el responsable"
  on public.categories for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- El elegido tiene que ser un responsable (no el administrador, ni nadie)
-- ---------------------------------------------------------------------------

create function public.check_category_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = new.owner_id and role = 'owner'
  ) then
    raise exception 'La categoría necesita un responsable válido' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger categories_10_check_owner
  before update of owner_id on public.categories
  for each row execute function public.check_category_owner();

-- ---------------------------------------------------------------------------
-- Reasignar los tickets abiertos, en la misma transacción
-- ---------------------------------------------------------------------------

create function public.reassign_open_tickets()
returns trigger
language plpgsql
-- Con los permisos de su dueño: nadie tiene permiso para escribir assignee_id.
security definer
set search_path = ''
as $$
begin
  -- La posición era del tablero del responsable anterior. Se borra aquí porque
  -- tickets_30_reset_position solo salta al pedir status o category_id.
  update public.tickets
  set assignee_id = new.owner_id,
      board_position = null
  where category_id = new.id
    and status <> 'resuelto'
    and assignee_id is distinct from new.owner_id;

  -- En un trigger AFTER el valor devuelto no se usa.
  return null;
end;
$$;

create trigger categories_20_reassign
  after update of owner_id on public.categories
  for each row
  when (new.owner_id is distinct from old.owner_id)
  execute function public.reassign_open_tickets();

-- ---------------------------------------------------------------------------
-- Guarda: deja pasar lo que cambia otro trigger
-- ---------------------------------------------------------------------------

-- auth.uid() sigue siendo el administrador dentro de reassign_open_tickets, así
-- que la guarda lo bloquearía. pg_trigger_depth() vale 1 cuando el update de
-- tickets lo pide el usuario, y más de 1 cuando viene de otro trigger: cambiar
-- assignee_id a mano sigue prohibido. El resto de la función no cambia.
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

  -- Reasignación por cambio de responsable de la categoría.
  if pg_trigger_depth() > 1 then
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
