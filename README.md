# ELEVA.models

Directorio profesional para mayores de 18 años. Interfaz en español, temas carbón/dorado y blanco/dorado, contratación manual y verificación por Telegram. Los lives son salas de muestra.

## 1. Ver el diseño

Con Node.js 24 o posterior, abre una terminal en la carpeta del proyecto. Ejecuta `node server.mjs` y visita http://127.0.0.1:4174. En Windows también puedes abrir **Iniciar.cmd**. Para las fuentes empaquetadas y la conexión con Supabase instala las dependencias con `npm install`. La vista previa sin configuración muestra seis perfiles ficticios. Al conectar Supabase, el directorio muestra los anuncios activos. Mientras no haya anuncios públicos, conserva los seis portafolios de muestra.

**Prueba:** confirma la mayoría de edad, cambia el tema, recarga, abre historias, un portafolio y «Publicar anuncio». Prueba también una ventana estrecha y la preferencia de movimiento reducido.

## 2. Conectar Supabase local y crear los administradores

Necesitas Node.js 24+, Docker Desktop en ejecución con contenedores Linux y la CLI de Supabase disponible como `supabase` en tu terminal. [Instalación oficial](https://supabase.com/docs/guides/local-development/cli/getting-started).

1. Descarga o clona el repositorio. Abre la terminal en la carpeta que contiene `package.json`.
2. Ejecuta `npm install`.
3. Ejecuta `supabase start`. La primera ejecución descarga los contenedores. El archivo `supabase/config.toml` ya está incluido.
4. Ejecuta `supabase migration up --local` para aplicar las migraciones pendientes. El SQL completo está en `supabase/migrations/202611300001_eleva.sql`. Conserva el volumen para mantener las cuentas entre sesiones.
5. Ejecuta `npm run setup:local`. Este paso lee las claves de la instancia desde la CLI y prepara el archivo local `.env`. El servidor entrega al navegador únicamente la URL y la clave pública.
6. Ejecuta `npm run seed`. Crea **admin1@eleva.example** y **admin2@eleva.example**, cada uno con contraseña aleatoria. Los accesos generados quedan en `data/admin-1.local.json` y `data/admin-2.local.json`, excluidos de Git. Volver a ejecutar el seed conserva los accesos existentes. Para elegir correos y contraseñas de ejemplo propios, configura `ADMIN_1_EMAIL`, `ADMIN_2_EMAIL`, `ADMIN_1_PASSWORD` y `ADMIN_2_PASSWORD` en tu entorno **antes del primer seed**. Para cambiar la contraseña después usa el panel de cuenta administrativa en la web.
7. Inicia la web con `npm start` o `Iniciar.cmd` y abre http://127.0.0.1:4174. Reinicia el proceso de la web si estaba abierto antes de generar la configuración.
8. Para volver otro día, inicia Docker, ejecuta `supabase start` y `npm start`. Studio permite inspeccionar la base en http://127.0.0.1:54323.

**Prueba:** en ventanas independientes, registra un cliente y una creadora. En esta configuración local la confirmación por correo está deshabilitada. Entra con un administrador y comprueba que ambas cuentas aparecen con su rol. El formulario de registro solo ofrece cliente y creadora. El rol administrativo proviene de una fila protegida creada desde los metadatos privados de Auth. Las solicitudes de identidad se coordinan en https://t.me/sktr_wyst.

## 3. Probar paneles, anuncios, reportes y favoritos

1. Como creadora, edita nombre, ciudad, especialidad y Telegram, sube una foto y solicita la verificación. Coordina por Telegram.
2. Como administrador, abre **Mi panel → Gestionar → Verificación**. Aprueba la cuenta e indica el motivo. En **Plan y extras**, asigna un plan. Cuando el perfil ya está verificado y tiene foto, la asignación activa el anuncio. Si completaste los requisitos en otro orden, la creadora puede pulsar **Activar anuncio**.
3. Abre el directorio como cliente, guarda el perfil con el corazón y comprueba **Favoritos**. Una creadora puede guardar perfiles ajenos con el mismo mecanismo. Visita el perfil y abre su Telegram para comprobar que los contadores crecen.
4. Sube una historia MP4 o WebM de 15–30 segundos. La quinta historia del día debe rechazarse aunque se haya retirado una anterior. El día se calcula en Lima. El límite de fotos se valida en Postgres.
5. Envía un reporte desde un perfil. Con el panel administrativo abierto en otra sesión, prueba los filtros, revisa el reporte, modera un texto o archivo y comprueba el **Registro de moderación**. Cada acción exige un motivo.
6. Para ejecutar las comprobaciones de base de datos usa `supabase test db`. Verifican permisos, visibilidad, renovaciones, favoritos y auditoría con datos temporales.
7. Renueva antes del vencimiento para sumar siete días al plazo vigente. Quita el plan o suspende la cuenta y vuelve a abrir el directorio. La consulta pública comprueba el estado y el vencimiento al leer. Las fotos permanecen guardadas al pausar un perfil.

| Plan semanal | Precio | Fotos | Subidas del anuncio por día | Historia visible | Live de muestra |
|---|---:|---:|---:|---:|---:|
| Básico | S/ 35 | 8 | 6 | 3 h | 15 min |
| Estándar | S/ 55 | 12 | 12 | 7 h | 20 min |
| Premium | S/ 90 | 15 | 24 | 9 h | 35 min |

Máximo cuatro historias y un live previsto al día. Extras semanales: fotos HD hasta 3000 px +S/ 15, destacada +S/ 20 e historia TOP +S/ 10.

## Archivos principales

- `index.html`, `style.css`, `theme.js` y `app.js`: portada, navegación, temas y animaciones.
- `account.js`: autenticación, favoritos, edición, archivos y estadísticas.
- `admin.js`: Realtime, cuentas, planes, verificación, reportes y moderación.
- `supabase/migrations/`: tablas, RLS, publicación Realtime, políticas del bucket privado y funciones transaccionales.
- `scripts/`: conexión y seed local. La versión anterior en SQLite permanece en el historial Git. Esta versión usa una base nueva; no importa cuentas ni contraseñas anteriores.



## Ficha pública de modelo

Para actualizar una instalación existente, ejecuta `supabase migration up --local` y reinicia la web. Desde **Mi panel → Editar perfil** puedes guardar una URL de tu web y tu Telegram. En la galería usa **Usar como banner** para seleccionar la foto panorámica. Cuando la foto elegida se retira, se muestra la primera foto disponible.

El perfil incluye visitas, fecha de ingreso, seguidores y la lista de perfiles públicos que sigue. Los seguimientos son independientes de los favoritos. La denuncia incluye una categoría y una descripción opcional de hasta 200 caracteres. En el modo de muestra se simula el envío; las denuncias de cuentas reales llegan al panel administrativo.


## Interacciones en las fotos

Aplica las migraciones pendientes con `supabase migration up --local`. Las fotos existentes admiten likes, reposts y un comentario por cuenta activa. Las fotos reposteadas aparecen al final de la portada. Una restricción única de PostgreSQL protege el límite de comentarios incluso con solicitudes simultáneas.

Agrega `OPENAI_API_KEY` al archivo local `.env` que usa el servidor y reinicia con `npm start`. Opcionalmente configura `OPENAI_MODERATION_MODEL` (por defecto `gpt-4o-mini`). El servidor valida la sesión con Supabase, rechaza números y envía únicamente el texto del comentario a OpenAI para revisar números escritos u ocultos y datos personales. Si el clasificador no responde, el comentario queda sin publicar. Las claves privadas solo se usan en el servidor.

Los checks de membresía corresponden al plan vigente de los perfiles publicados. Los perfiles de muestra ilustran los tres colores. Las historias de muestra guardan su corazón en el navegador. El chat y las reacciones de «Probar en vivo» duran lo que dura la vista previa.

## Directorio, publicaciones y panel

Aplica la migración pendiente con `npx.cmd supabase db push --remote` desde una copia vinculada al proyecto. Para vincular una copia recién extraída, usa `npx.cmd supabase link`. Conserva el archivo privado `.env` de tu instalación. Los borradores son privados y la publicación vuelve a comprobar el cupo del plan.

Las fechas del calendario y del vencimiento se muestran en horario peruano. El aviso de vencimiento se importa al calendario personal como archivo ICS. Las estadísticas de aperturas y visitas que terminaron en contacto comienzan con esta versión. Las preferencias de estilos, la guía, los perfiles visitados y el estado de las historias se guardan por cuenta en el navegador. Los bloqueos y las interacciones con perfiles publicados se guardan en Supabase.

## Administración y estadísticas por periodo

Aplica la migración de operaciones con Actualizar-Supabase.cmd. Desde el editor SQL privado del proyecto reserva el puesto 1 o 2 con `select public.reserve_admin_seat(1::smallint, 'correo-del-administrador@example.org');`. Usa exclusivamente direcciones designadas por el propietario. El segundo puesto puede reservarse más adelante. El titular se registra o entra con su cuenta, abre Mi panel → Privacidad → Verificar acceso administrativo por correo y sigue el enlace. Configura la URL de la web como redirección permitida en Supabase Auth. El acceso se vincula al ID de usuario después de verificar el enlace. Las credenciales del servidor nunca se introducen en la página.

La caducidad de suspensiones se comprueba cada minuto con pg_cron. La reactivación permite acceder al panel y volver a publicar un anuncio que cumpla los requisitos. Los periodos estadísticos usan días de Perú. Las sesiones antiguas sin fecha se mantienen en los totales históricos.

## Avisos y soporte IA

Ejecuta `Actualizar-Supabase.cmd` para instalar `202612020002_follow_notices.sql` en el proyecto vinculado. Reinicia el servidor con `Iniciar.cmd`. Para probarlo con dos cuentas, sigue un perfil ya publicado desde una cuenta, abre Avisos y activa Sonido. Publica una foto o historia nueva desde la otra cuenta. La bandeja conserva avisos en Supabase y muestra los últimos 30 disponibles.

Soporte IA aparece a la derecha después de entrar al sitio. Las preguntas habituales se resuelven con el catálogo de ELEVA. Para interpretar otras formulaciones, configura `OPENAI_API_KEY` en el `.env` del servidor y reinícialo. Puedes elegir el modelo mediante `OPENAI_SUPPORT_MODEL`. Cuando la consulta queda fuera del catálogo o el servicio no está disponible, el chat ofrece el contacto de administración por Telegram.


## Información pública de modelos

Desde **Mi panel → Resumen → Editar perfil**, indica tu ciudad y distrito actuales en Perú, tu país de origen y, si deseas, tu género. Puedes marcar cualquier combinación de **Videollamadas**, **Pack de álbum** y **Servicio presencial**. Guarda los cambios para que aparezcan en tu perfil publicado. Los perfiles antiguos siguen disponibles en **Todos** hasta que indiquen su género.

En **Inicio** y **Explorar**, el filtro se aplica tanto a modelos como a publicaciones. El indicador de conexión se actualiza mientras ELEVA está abierta. Si se cierra el navegador sin cerrar sesión, la presencia caduca tras 90 segundos desde la última señal y se refleja en la próxima consulta. Los perfiles de muestra no anuncian conexión real.

En Windows, ejecuta **Actualizar-Supabase.cmd** para aplicar la migración `202612020003_model_directory.sql` al proyecto conectado. Después abre **Iniciar.cmd**. Para comprobar los cambios entre dos cuentas, abre la misma dirección local en ambos navegadores.
