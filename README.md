# Mesa de soporte Nomadia

Web interna que lee los correos de soporte, decide con un LLM qué equipo debe llevarlos y los convierte en tickets con responsable y estado, que cada responsable gestiona en su tablero kanban.

**Producción:** https://mesa-soporte-zeta.vercel.app

> En construcción. Este README se completará al final con el arranque en local, las credenciales de demostración, el modelo elegido, el diseño del prompt y las decisiones tomadas.

## Stack

Next.js 16 con TypeScript estricto, Supabase, Vercel AI SDK y Vercel. Node.js 24.

## Despliegue

Hay dos proyectos de Supabase: uno de desarrollo, para trabajar en local y pasar los tests, y otro de producción, que es el que usa Vercel. Para cada uno se siguen los pasos 1 y 2; el 3 solo para producción.

### 1. Proyecto de Supabase

1. En supabase.com, crea un proyecto nuevo.
2. En *Authentication → Sign In / Providers*, desactiva *Allow new users to sign up*. La aplicación no tiene registro, y la clave pública es pública de verdad.
3. Aplica las migraciones de `supabase/migrations/` con el CLI (incluido como dependencia de desarrollo):

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref del proyecto>
   npx supabase db push --remote --dry-run   # revisa qué se va a aplicar
   npx supabase db push --remote
   ```

   El *ref* es el identificador que aparece en la URL del panel. El CLI v3 necesita `--remote`: sin él apunta a un Supabase local.

4. Tras añadir una migración, regenera los tipos de TypeScript de la base de datos (`lib/database.types.ts`):

   ```bash
   npx supabase gen types typescript --remote --schema public > lib/database.types.ts
   ```

### 2. Usuarios de demostración

1. En *Authentication → Users → Add user → Create new user*, crea los cinco usuarios con *Auto Confirm User* marcado y la misma contraseña: `admin@nomadia.example`, `lucia@nomadia.example`, `marc@nomadia.example`, `irene@nomadia.example` y `dani@nomadia.example`.
2. En el *SQL Editor*, ejecuta `supabase/demo-users.sql`. Les da nombre y rol y asigna a cada responsable su categoría. La consulta final muestra cada categoría con su responsable.

### 3. Vercel

1. Importa el repositorio en Vercel (*Add New → Project*). Detecta Next.js sin más configuración.
2. En *Settings → Environment Variables*, añade estas cuatro en *Production* y *Preview*, con los valores del proyecto de Supabase de producción (*Project Settings → API Keys*):

   | Variable | Tipo |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Variable normal (pública por diseño) |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Variable normal (pública por diseño; los datos los protege RLS) |
   | `SUPABASE_SECRET_KEY` | Privada. Solo servidor |
   | `GOOGLE_GENERATIVE_AI_API_KEY` | Privada. Solo servidor |

   Las dos `NEXT_PUBLIC_` tienen que ser **variables de entorno normales**. Vercel avisa de que el prefijo las expone al navegador y ofrece *Change to Config*: no hay que aceptarlo, porque una variable de tipo *Config* no le llega a la aplicación y todas las páginas fallan con *«Your project's URL and Key are required to create a Supabase client!»*.

3. Vuelve a desplegar (*Deployments → ⋯ → Redeploy*). Las variables `NEXT_PUBLIC_` se incluyen al compilar, así que un despliegue anterior no las tiene.
