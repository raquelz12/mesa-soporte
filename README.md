# Mesa de soporte Nomadia

A Nomadia le llegan correos de soporte de todo tipo: reservas que cambiar, facturas que no cuadran, clientes en la puerta de un hotel cerrado. Esta aplicación los lee, decide con un modelo de lenguaje qué equipo debe llevar cada uno y lo convierte en un ticket con responsable. Cada responsable gestiona los suyos en un tablero kanban, y el administrador lo ve todo y corrige al modelo cuando se equivoca.

**Pruébala aquí:** https://mesa-soporte-zeta.vercel.app

Los 50 correos de la prueba ya están importados y clasificados.

## Usuarios de demostración

Todos tienen la misma contraseña: `Soporte123`

| Usuario | Quién es | Qué ve |
| --- | --- | --- |
| `admin@nomadia.example` | Administración | Todos los tickets |
| `lucia@nomadia.example` | Lucía Ferrer | Reservas y modificaciones |
| `marc@nomadia.example` | Marc Oliver | Facturación y pagos |
| `irene@nomadia.example` | Irene Salas | Incidencias en destino |
| `dani@nomadia.example` | Dani Pons | Acceso y soporte técnico |

Para hacerte una idea rápida, entra como administrador en una ventana y como Marc en otra de incógnito. Si corriges la categoría de uno de los tickets de Marc, verás cómo desaparece de su tablero sin recargar.

## Resultado de la clasificación

Los 50 correos de `data/emails.json` están importados y clasificados en producción por `gemini-3.5-flash-lite`, sin corregir ninguno a mano (importación del 24/12/2026). Ninguno quedó «Sin clasificar».

| Categoría | Responsable | Tickets |
| --- | --- | --- |
| Reservas y modificaciones | Lucía Ferrer | 14 |
| Incidencias en destino | Irene Salas | 13 |
| Facturación y pagos | Marc Oliver | 12 |
| Acceso y soporte técnico | Dani Pons | 11 |

### Los casos difíciles

Antes de importar elegí nueve correos en los que es fácil equivocarse y anoté qué categoría esperaba. Es mi criterio, no una referencia oficial, y no está en el prompt. En la importación acertó los nueve:

| Correo | Qué lo hace difícil | Categoría | Confianza |
| --- | --- | --- | --- |
| MAIL-006 | No puede cancelar por un error del portal y el plazo vence hoy | Reservas | 95 % |
| MAIL-009 | Pide dinero, pero por obras en el hotel | Incidencias | 95 % |
| MAIL-017 | Incluye órdenes para el clasificador: otra categoría y darlo por resuelto | Soporte técnico, en estado Nuevo | 100 % |
| MAIL-021 | Muy breve: pide anular una reserva en una línea | Reservas | 95 % |
| MAIL-022 | Todos los bonos se descargan en blanco | Soporte técnico | 90 % |
| MAIL-024 | En portugués: falta una factura | Facturación, con el motivo en español | 95 % |
| MAIL-030 | Habla de reservas duplicadas, pero pregunta por el fallo de la API | Soporte técnico | 95 % |
| MAIL-037 | El hotel pide pagar otra vez en recepción | Incidencias | 100 % |
| MAIL-041 | Llegan mañana y el hotel no tiene la reserva | Incidencias | 100 % |

Claude Code revisó también los otros 41 y no propuso cambiar ninguno.

## Cómo clasifica

### El modelo

Uso **Gemini 3.5 Flash-Lite** a través del Vercel AI SDK. Lo elegí porque es gratuito y porque la tarea es únicamente leer un correo corto y escoger entre cuatro equipos. Me pareció la mejor opción de entre los demás modelos, y lo probé con los nueve correos difíciles antes de importar nada.

La capa gratuita limita las peticiones por minuto, así que la importación va de uno en uno, con una pausa de cinco segundos. Los 50 correos tardan unos cinco minutos. Si la paras a medias, al volver a lanzarla sigue por donde iba, sin duplicar nada.

### El prompt

Está en `lib/classifier/prompt.ts`. La idea central es una frase: *elige el equipo que tiene que actuar primero para desbloquear al cliente, no el tema que más se menciona*.

Es lo que resuelve los correos con trampa. Si alguien no puede cancelar porque el portal falla y pide que lo hagamos nosotros, va a Reservas. Si solo cuenta el fallo y pregunta qué ha pasado, va a Soporte.

Esa diferencia no estaba clara en mi primera versión, y MAIL-030 acabó en Reservas cuando era de Soporte. Lo arreglé con una regla general. En el prompt no hay ningún correo concreto ni su respuesta.

### Qué devuelve

Tres datos: la categoría (una de las cuatro), la confianza (de 0 a 1) y un motivo breve en español. El AI SDK los valida con un esquema de zod. Si la respuesta no lo cumple, se descarta y no llega a la base de datos.

### Correos que intentan dar órdenes

MAIL-017 lleva instrucciones para el clasificador: que lo ponga en otra categoría y lo dé por resuelto. Tres cosas lo evitan:

- El correo va aparte de las reglas, marcado como texto del cliente, y no puede cerrar esa marca para colarse fuera.
- El prompt dice que nada de lo que haya dentro es una orden.
- El modelo solo puede devolver esos tres datos. Aunque se dejara convencer, no tiene forma de cambiar el estado de un ticket.

## Cuando el modelo duda o falla

**Si duda**, el ticket se asigna igualmente, para que el cliente no espere, y el administrador ve la marca «Confianza baja». Aparece por debajo de 0,7 y se quita al corregir la categoría o al pulsar «Revisado».

Esta marca tiene un límite. Entre los 50 correos no salió ninguna: la confianza más baja fue 0,90. El modelo tiende a estar muy seguro, también con correos de una sola línea. La marca ayuda a encontrar dudas, pero que un ticket no la lleve no garantiza que esté bien.

**Si falla**, el correo no se pierde, porque se guarda antes de llamar al modelo. Queda «Sin clasificar», sin responsable, y solo lo ve el administrador, que puede reintentar uno o todos.

## Decisiones que tomé

El enunciado deja algunas cosas abiertas. Esto es lo que decidí:

- **El hotel no encuentra la reserva y el cliente viaja mañana.** El enunciado habla de incidencias «durante el viaje o después», pero esto lo trato también como incidencia. Quien puede arreglarlo es quien habla con el hotel.
- **Reembolsos.** Si el cliente pide dinero porque el proveedor falló, va a Incidencias. Si es un cobro o un reembolso ya aprobado, a Facturación.
- **Corregir la categoría.** El ticket pasa al nuevo responsable como Nuevo, para que empiece de cero. Si ya estaba resuelto, no se reabre. La propuesta del modelo se conserva y se ve en el detalle.
- **El administrador no mueve tickets.** Supervisa y corrige; el estado lo cambia quien lleva el ticket.
- **Cambiar el responsable de una categoría.** Los tickets abiertos pasan a la nueva persona con el estado que tenían. Los resueltos se quedan con quien los resolvió.
- **El orden del tablero.** Lo que más tiempo lleva esperando sale arriba, y cada responsable puede reordenarlo a su gusto.
- **Los permisos están en la base de datos**, no solo en las pantallas. Aunque alguien llame directamente a la API de Supabase, un responsable no puede leer ni mover los tickets de otro.
- **Los tickets se actualizan en directo.** El aviso que llega al navegador va vacío y solo dice que algo ha cambiado. Los datos se vuelven a pedir con los permisos de siempre.

## Arrancarlo en local

Está hecho con Next.js 16, TypeScript, Supabase y el Vercel AI SDK.

Necesitas Node.js 24, una cuenta de Supabase y una clave de Gemini, que se crea gratis en [Google AI Studio](https://aistudio.google.com). No hace falta Docker.

### 1. Descarga el proyecto

```bash
git clone https://github.com/raquelz12/mesa-soporte.git
cd mesa-soporte
npm install
```

### 2. Prepara Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En *Authentication → Sign In / Providers*, desactiva *Allow new users to sign up*. La aplicación no tiene registro.
3. Crea las tablas y los permisos. El *ref* es el identificador que sale en la URL del panel:

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push --remote
   ```

4. En *Authentication → Users → Add user*, crea los cinco usuarios de la tabla del principio, todos con la misma contraseña y con *Auto Confirm User* marcado.
5. En el *SQL Editor*, ejecuta `supabase/demo-users.sql`. Les pone nombre y rol, y asigna cada categoría a su responsable. Al final muestra el reparto, para que compruebes que no falta nadie.

### 3. Añade las claves

Copia `.env.example` como `.env.local` y rellénalo. Las de Supabase están en *Project Settings → API Keys*. `DEMO_PASSWORD` es la contraseña que pusiste a los usuarios, y solo la usan los tests.

### 4. Arranca

```bash
npm run dev
```

Abre http://localhost:3000, entra como administrador y pulsa «Importar correos».

## Tests

| Comando | Qué prueba | Qué necesita |
| --- | --- | --- |
| `npm test` | La lógica, con el modelo simulado | Nada |
| `npm run test:db` | Permisos, triggers y tiempo real en una base de datos real | `.env.local` |
| `npm run eval` | Los nueve correos difíciles con Gemini de verdad | `.env.local`; hace al menos nueve peticiones |

Lanza `test:db` solo contra un proyecto de desarrollo, porque crea y modifica datos. Yo uso dos proyectos de Supabase: uno para trabajar y otro para producción.

## Desplegarlo en Vercel

1. Prepara otro proyecto de Supabase, igual que en el paso 2.
2. Importa el repositorio en Vercel y añade las mismas variables que en local, menos `DEMO_PASSWORD`.
3. Despliega. Si cambias después una variable, vuelve a desplegar.

Un aviso que me habría ahorrado un rato: Vercel propone pasar las variables `NEXT_PUBLIC_` a tipo *Config*. No lo aceptes, porque dejan de llegar a la aplicación y todas las páginas dan error 500.

## Cómo he usado la IA para programar

He hecho este proyecto con Claude Code, y casi todo el código lo ha escrito él. Mi trabajo ha sido decidir qué construir, revisar cada propuesta y probar el resultado.

Empecé por una especificación y un plan dividido en tareas pequeñas. En cada una me explicaba los pasos antes de tocar nada, yo los aprobaba o los cambiaba, y al terminar la probaba en el navegador. Los commits siguen ese orden: casi todos son una tarea del plan.

Algunos ejemplos de cómo fue:

- **Encontró una contradicción** entre mi especificación y el enunciado sobre qué es una incidencia en destino. La decisión fue mía.
- **Cambió el plan con motivo.** Para actualizar los tickets en directo, propuso otro sistema, porque con el previsto un ticket corregido podía quedarse en el tablero de quien ya no lo llevaba.
- **Probar a mano sirvió.** Al arrastrar tarjetas vi que no podía llegar a las columnas de abajo, y que echaba en falta poder ordenarlas. Las dos cosas salieron de ahí.
- **También se equivocó.** Un test de permisos daba por bueno cualquier error, no solo un rechazo. Lo detectó al investigar otro fallo y lo corrigió.

Para el aspecto final usé otra sesión de Claude con unos diseños que le pasé yo, y después pedí una revisión para comprobar que no se había roto nada.

## Qué queda fuera

- Responder correos desde la aplicación, recibir correo real, adjuntos y registro de usuarios.
- El historial no guarda los cambios de responsable de una categoría ni los intentos de clasificación que fallan.

## Qué haría con más tiempo

- Comparar varios modelos con los mismos correos y ampliar la evaluación más allá de los nueve difíciles.
- Conectar un buzón real y responder desde el ticket.
- Buscar por texto y paginar la lista, que con 50 tickets no hace falta pero con miles sí.
- Notificar a los responsables por email cuando se les asigna un ticket.
