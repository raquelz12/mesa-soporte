-- Asignación: el responsable de un ticket sale siempre de categories.owner_id,
-- nunca del código.
--
-- Al cambiar la categoría:
--   * assignee_id pasa a ser el responsable de la nueva categoría;
--   * si es una corrección (el ticket ya tenía categoría), se marca como revisado
--     y, salvo que esté resuelto, vuelve a «nuevo»: el nuevo responsable empieza
--     de cero y no se reabre lo cerrado.
-- La propuesta del modelo (ai_category_id) no se toca.

create function public.assign_ticket()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Si la categoría no cambia de verdad (se escribe el mismo valor), no hace nada.
  if new.category_id is not distinct from old.category_id then
    return new;
  end if;

  -- Responsable de la nueva categoría. Sin categoría, queda vacío.
  select c.owner_id into new.assignee_id
  from public.categories c
  where c.id = new.category_id;

  -- Corrección: el ticket ya tenía categoría.
  if old.category_id is not null then
    new.reviewed := true;
    if old.status <> 'resuelto' then
      new.status := 'nuevo';
    end if;
  end if;

  return new;
end;
$$;

-- Postgres ejecuta los triggers BEFORE del mismo evento por orden alfabético.
-- El "20" hace que vaya después de la guarda de columnas (tickets_10_guard),
-- que así solo ve lo que pidió el usuario y no el paso a «nuevo» de aquí.
create trigger tickets_20_assign
  before update of category_id on public.tickets
  for each row execute function public.assign_ticket();
