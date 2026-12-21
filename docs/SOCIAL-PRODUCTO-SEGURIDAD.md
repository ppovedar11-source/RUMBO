# Social de Rumbo · propuesta de producto y seguridad

> Estado: especificación inicial. No hay ranking real ni datos sociales activos en esta fase.

## Visión

Social debe convertir la constancia en una experiencia compartida: añadir amistades, animarse, celebrar hitos y participar en retos semanales. La competición es opcional; el apoyo mutuo es el valor principal.

## Experiencia

### 1. Perfil social
- Desactivado por defecto.
- Alias público obligatorio; nombre real y correo nunca se publican.
- Avatar opcional.
- Selector de visibilidad: solo yo / amistades aceptadas.
- Interruptores separados para compartir porcentaje semanal de hábitos y objetivos completados.
- Vista previa de lo que verán las amistades antes de activar el perfil.
- Desactivar Social o retirar permisos en cualquier momento.

### 2. Amistades
- Añadir por código de invitación aleatorio y revocable, no por búsqueda abierta de correos.
- Solicitud explícita y aceptación por la otra persona.
- Bloquear y eliminar amistad.
- Límites de solicitudes por cuenta y por periodo.
- No revelar si un correo o UID existe.

### 3. Ranking semanal
- Solo entre amistades aceptadas que hayan activado la participación.
- Métricas agregadas y opt-in: porcentaje de hábitos completados y objetivos terminados durante la semana.
- Explicar fórmula, ventana temporal y zona horaria.
- Mostrar "sin datos compartidos" cuando alguien no participa; nunca inferir cero rendimiento.
- Empates permitidos; no usar rachas históricas ni actividad privada.
- El usuario puede ocultarse del ranking sin perder amistades.

### 4. Retos y celebración
- Retos opcionales con duración definida y objetivo compartido.
- Reacciones positivas predefinidas y celebraciones de hitos.
- Sin mensajes directos en el MVP para reducir spam, moderación y exposición.

## Modelo de datos propuesto

Separar estrictamente el espacio privado actual (`users/{uid}/data/*`) del espacio social público mínimo.

- `socialProfiles/{uid}`: alias, avatar opcional, flags de visibilidad, preferencias de métricas y fecha de actualización.
- `friendInvites/{inviteHash}`: hash de código, UID emisor, expiración, uso máximo y estado.
- `friendRequests/{requestId}`: emisor, receptor, estado, timestamps.
- `friendships/{pairId}`: UIDs ordenados, estado y timestamps.
- `weeklyStats/{uid}_{weekId}`: agregados consentidos, semana ISO, zona horaria y versión de fórmula.
- `weeklyChallenges/{challengeId}`: definición, participantes y estado mínimo.

No guardar en documentos públicos nombres de hábitos, tareas, diario, notas, hitos privados ni el contenido de objetivos.

## Seguridad y arquitectura

- No relajar las reglas actuales que aíslan `users/{uid}/data/*`.
- El cliente no debe poder escribir sus propios resultados semanales sin validación: sería trivial manipular el ranking.
- Resolver creación de agregados y solicitudes con un servicio confiable que valide Firebase ID token, consentimiento, límites y pertenencia a la amistad.
- Evaluar Cloudflare Worker gratuito como API; usar Firestore con reglas explícitas para cada colección social o mantener las operaciones sensibles detrás del Worker.
- Evitar consultas públicas que permitan enumerar UID, perfiles o invitaciones.
- No registrar tokens, contenido privado ni datos personales en logs.
- Rate limit por UID y por invitación; caducidad de códigos.
- Retirar o invalidar los agregados cuando el usuario desactive la publicación, con un mecanismo de eliminación verificable.
- Revisar abuso, suplantación, solicitudes masivas, usuarios menores y reportes antes de abrirlo públicamente.

## Cálculo de métricas

- Porcentaje semanal = completados / oportunidades programadas de hábitos durante la semana, no número bruto de checks.
- No contar días futuros ni hábitos creados después del inicio de la ventana.
- Objetivos terminados = objetivos marcados como completados durante esa semana, no todos los objetivos históricos.
- Publicar la definición exacta junto al ranking.
- La zona horaria debe quedar fijada por el perfil para evitar cambios inesperados de semana.

## Fases de entrega

1. Prototipo visual con estados vacíos y ejemplos etiquetados como demostración.
2. Threat model, reglas y revisión de costes (objetivo 0 €).
3. Perfiles opt-in, invitaciones y solicitudes.
4. Agregados semanales validados y ranking entre amistades.
5. QA con dos cuentas de prueba, pruebas negativas de aislamiento, retirada de consentimiento y abuso.

## Fuera del MVP

- Buscar usuarios por email/teléfono.
- Chat privado.
- Ranking global de todos los usuarios.
- Publicar hábitos, tareas, diarios o nombres de objetivos.
- Ranking público por defecto.

## Criterios de aceptación

- Privacidad desactivada por defecto y consentimiento granular.
- Solo amistades aceptadas pueden consultar métricas agregadas permitidas.
- No se puede consultar el contenido privado de otra cuenta.
- No se puede manipular el ranking escribiendo agregados desde el cliente.
- Revocar Social retira la visibilidad y los agregados publicados.
- Pruebas con dos cuentas y tests de reglas/API superados.
- Sin activar Firebase Blaze ni contratar servicios de pago.
