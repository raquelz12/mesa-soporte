-- Esquema de la mesa de soporte: tipos, tablas, índices, categorías y permisos base.
-- Las políticas de RLS llegan en una migración posterior: hasta entonces solo
-- la clave secreta (service_role) puede leer o escribir.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

-- "app_role" y no "role", para no confundirlo con los roles de Postgres.
create type public.app_role as enum ('admin', 'owner');
create type public.ticket_status as enum ('nuevo', 'en_curso', 'esperando_cliente', 'resuelto');
create type public.ticket_source as enum ('email', 'manual');
create type public.event_kind as enum ('creado', 'categoria', 'estado');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Un perfil por usuario de Supabase Auth: nombre y rol.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  role       public.app_role not null,
  created_at timestamptz not null default now()
);

-- Las cuatro categorías y su responsable. La relación categoría-responsable
-- vive aquí, nunca en el código.
create table public.categories (
  id          text primary key
              check (id in ('reservas', 'facturacion', 'incidencias', 'soporte')),
  name        text not null,
  description text not null,
  owner_id    uuid references public.profiles (id)
);

create table public.tickets (
  id             uuid primary key default gen_random_uuid(),

  -- Correo original
  email_id       text unique,              -- id de emails.json; vacío en las altas manuales
  source         public.ticket_source not null,
  from_name      text not null,
  from_email     text not null,
  subject        text not null,
  body           text not null,
  received_at    timestamptz not null,     -- recepción del correo o creación del alta

  -- Asignación y estado
  category_id    text references public.categories (id),   -- vacío = «Sin clasificar»
  assignee_id    uuid references public.profiles (id),
  status         public.ticket_status not null default 'nuevo',

  -- Propuesta del modelo: se conserva aunque el administrador corrija la categoría
  ai_category_id text references public.categories (id),
  ai_confidence  real check (ai_confidence between 0 and 1),
  ai_reason      text,
  classified_at  timestamptz,
  reviewed       boolean not null default false,

  created_at     timestamptz not null default now(),

  -- Un correo importado siempre tiene su id; un alta manual nunca.
  constraint tickets_source_email_id_check check (
    (source = 'email' and email_id is not null)
    or (source = 'manual' and email_id is null)
  )
);

-- Historial: cada cambio de estado o de categoría. actor_id vacío = «Sistema».
create table public.ticket_events (
  id         bigint generated always as identity primary key,
  ticket_id  uuid not null references public.tickets (id) on delete cascade,
  kind       public.event_kind not null,
  old_value  text,
  new_value  text,
  actor_id   uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Índices para las consultas habituales
-- ---------------------------------------------------------------------------

create index tickets_assignee_id_idx on public.tickets (assignee_id);
create index tickets_category_id_idx on public.tickets (category_id);
create index ticket_events_ticket_id_idx on public.ticket_events (ticket_id);

-- ---------------------------------------------------------------------------
-- Las cuatro categorías, con la definición del enunciado y sin responsable.
-- El responsable se asigna después de crear los usuarios (supabase/demo-users.sql).
-- ---------------------------------------------------------------------------

insert into public.categories (id, name, description) values
  ('reservas', 'Reservas y modificaciones',
   'Crear, modificar, cancelar o confirmar una reserva antes del viaje: fechas, nombres, ocupación, régimen, peticiones especiales, bonos, grupos.'),
  ('facturacion', 'Facturación y pagos',
   'Facturas, cargos, reembolsos, extractos, comisiones, crédito y forma de pago.'),
  ('incidencias', 'Incidencias en destino',
   'Fallos del servicio prestado por el proveedor, durante el viaje o después: el hotel no tiene la reserva, overbooking, habitación distinta a la contratada, traslado que no aparece, reclamaciones por la estancia.'),
  ('soporte', 'Acceso y soporte técnico',
   'Problemas con la plataforma: acceso al portal, usuarios y permisos, errores del portal o de la API, credenciales e integraciones.');

-- ---------------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------------

-- RLS activado y sin políticas: nadie con la clave pública lee ni escribe nada.
alter table public.profiles      enable row level security;
alter table public.categories    enable row level security;
alter table public.tickets       enable row level security;
alter table public.ticket_events enable row level security;

-- Permisos explícitos: anon y authenticated, ninguno (los suyos llegan con RLS);
-- service_role (la clave secreta, solo en servidor), todos.
revoke all on public.profiles, public.categories, public.tickets, public.ticket_events
  from anon, authenticated;

grant all on public.profiles, public.categories, public.tickets, public.ticket_events
  to service_role;
grant usage, select on sequence public.ticket_events_id_seq to service_role;
