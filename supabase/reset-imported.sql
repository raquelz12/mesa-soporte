-- Borra los tickets importados de emails.json para volver a importarlos, por
-- ejemplo después de ajustar el prompt. Se ejecuta a mano en el SQL Editor.
--
-- OJO: no se puede deshacer. Se pierden también las correcciones, los estados y
-- el historial de esos tickets (ticket_events se borra en cascada).
-- Las altas manuales no se tocan.
--
-- Después: «Importar correos» en /admin.

delete from public.tickets where source = 'email';

-- Comprobación: «importados» tiene que ser 0.
select
  count(*) filter (where source = 'email')  as importados,
  count(*) filter (where source = 'manual') as altas_manuales
from public.tickets;
