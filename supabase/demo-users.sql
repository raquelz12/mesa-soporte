-- Usuarios de demostración: nombre, rol y responsable de cada categoría.
--
-- No es una migración: depende de cinco usuarios creados antes a mano en
-- Authentication > Users (con "Auto Confirm User"):
--   admin@nomadia.example, lucia@nomadia.example, marc@nomadia.example,
--   irene@nomadia.example, dani@nomadia.example
--
-- Se ejecuta en el SQL Editor de Supabase. Puede ejecutarse varias veces.

-- 1. Perfiles: nombre y rol de cada usuario, buscado por su correo.
insert into public.profiles (id, full_name, role)
select u.id, v.full_name, v.role::public.app_role
from (values
  ('admin@nomadia.example', 'Administración Nomadia', 'admin'),
  ('lucia@nomadia.example', 'Lucía Ferrer',           'owner'),
  ('marc@nomadia.example',  'Marc Oliver',            'owner'),
  ('irene@nomadia.example', 'Irene Salas',            'owner'),
  ('dani@nomadia.example',  'Dani Pons',              'owner')
) as v(email, full_name, role)
join auth.users u on u.email = v.email
on conflict (id) do update
  set full_name = excluded.full_name,
      role      = excluded.role;

-- 2. Responsable de cada categoría.
update public.categories c
set owner_id = u.id
from (values
  ('reservas',    'lucia@nomadia.example'),
  ('facturacion', 'marc@nomadia.example'),
  ('incidencias', 'irene@nomadia.example'),
  ('soporte',     'dani@nomadia.example')
) as v(category_id, email)
join auth.users u on u.email = v.email
where c.id = v.category_id;

-- 3. Comprobación: cada categoría con su responsable.
--    Si alguna sale sin responsable, falta crear ese usuario.
select c.name as categoria, p.full_name as responsable
from public.categories c
left join public.profiles p on p.id = c.owner_id
order by c.name;
