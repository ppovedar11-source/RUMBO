# Social · arquitectura segura y plan de implementación

Estado: diseño técnico previo al MVP. No hay backend Social activo ni datos sociales reales. Este documento no autoriza despliegue.

## Hallazgos comprobados en el repositorio

- `viewSocial()` es una vista informativa: muestra tarjetas y un aviso de privacidad; no implementa amistades, invitaciones ni ranking.
- La especificación inicial `docs/SOCIAL-PRODUCTO-SEGURIDAD.md` define consentimiento opt-in y separación de datos privados.
- No se ha encontrado un archivo de reglas Firestore versionado en el repositorio. Las reglas desplegadas deben exportarse/revisarse y añadirse a control de versiones antes de diseñar reglas Social. No se debe inferir que el código del cliente es una barrera de seguridad.
- El Worker MCP declara varias dependencias como `latest` y no se ha localizado un lockfile en el árbol revisado. Esto es una brecha de reproducibilidad que pertenece al trabajo de MCP, no debe mezclarse con el MVP Social.

## Decisiones de producto que se mantienen

1. Social desactivado por defecto.
2. Perfil con alias, nunca email ni nombre real por defecto.
3. Invitaciones mediante código aleatorio, con caducidad, revocación y uso limitado.
4. Amistad solo tras aceptación explícita de ambas partes.
5. Métricas compartidas por separado y revocables; nunca se comparten títulos ni detalles de hábitos, tareas, diario u objetivos.
6. No habrá chat privado ni ranking global en el MVP.
7. Si una persona no comparte métricas, debe aparecer como “no participa / sin datos”, nunca como cero.

## Modelo lógico propuesto

- Perfil: UID interno, alias normalizado, avatar opcional, estado opt-in, preferencias por métrica, fecha de consentimiento y versión del texto aceptado.
- Invitación: hash del secreto (no el código en claro), propietario, expiración, límite de usos, revocación y contador.
- Solicitud: emisor, receptor, estado, fechas y clave de idempotencia.
- Amistad: par de UID ordenado, estado y fechas; una sola relación por pareja.
- Agregado semanal: UID, semana ISO, zona horaria fijada, versión de fórmula, denominador y numerador de cada métrica compartida, consentimiento aplicable y fecha de cálculo.
- Reto: definición pública no sensible, participantes opt-in, periodo y estado mínimo.

No guardar datos privados copiados en documentos sociales. Los documentos sociales deben ser mínimos y no permitir búsquedas masivas por UID.

## Amenazas y controles obligatorios

| Riesgo | Control antes de producción |
|---|---|
| Enumeración de perfiles o códigos | No ofrecer directorio abierto; códigos de alta entropía almacenados como hash; respuestas indistinguibles para códigos inválidos/expirados. |
| Solicitudes masivas y spam | Límites por UID y código, caducidad, idempotencia y límites de frecuencia del lado servidor. |
| Manipulación del ranking | El cliente nunca escribe agregados semanales; cálculo autoritativo en backend a partir de datos fuente autorizados. |
| Lectura cruzada de datos privados | Mantener intacta la regla `users/{uid}/data/*`; pruebas negativas con dos cuentas. |
| Revocación incompleta | Desactivar visibilidad inmediatamente, invalidar invitaciones y eliminar/retirar agregados publicados dentro de un plazo documentado. |
| Reutilización de invitaciones | Un solo uso o límite explícito, expiración y actualización transaccional/condicional. |
| Duplicados y carreras | Operaciones idempotentes y escrituras con precondiciones/transactions donde estén disponibles. |
| Filtración por logs | No registrar tokens, códigos, emails, UID completos ni payloads privados. |
| Cambio de zona horaria | Fijar zona horaria de cálculo por usuario y documentar semana ISO. |

## Decisión de arquitectura pendiente

No se implementará la escritura de métricas desde el navegador. Antes hay que elegir y probar un backend que pueda calcular agregados de forma autoritativa sin abrir permisos de lectura/escritura entre usuarios.

Opciones que requieren una prueba técnica y revisión de permisos/coste:
- Worker que valide Firebase ID token y lea únicamente documentos del propio usuario, con una credencial de servidor de alcance mínimo para publicar agregados; revisar IAM, gestión de secretos y riesgo de acceso privilegiado.
- Alternativa de eventos/agregados con reglas estrictas y un flujo verificable que impida que el cliente fabrique resultados. No asumir que pasar el mismo ID token a través del Worker distingue al Worker del navegador: Firestore seguirá viendo la identidad del usuario.

No usar Firebase Admin con permisos amplios ni desplegar credenciales de servicio hasta documentar el alcance IAM, rotación y respuesta ante compromiso. No activar Blaze ni contratar servicios.

## Secuencia de entrega

### Fase 0 · precondiciones
- Obtener y versionar las reglas Firestore reales (sin secretos).
- Añadir pruebas de reglas para aislamiento actual.
- Documentar el esquema real de hábitos, completados y objetivos en Rumbo.
- Definir fórmula semanal, zona horaria, redondeo y tratamiento de datos incompletos.

### Fase 1 · backend de invitaciones y perfiles
- Prototipo local de endpoints y contratos.
- Validación de ID token, límites, códigos hasheados, caducidad, revocación e idempotencia.
- Tests con dos cuentas y tests negativos.
- Perfil privado por defecto; no indexar perfiles públicamente.

### Fase 2 · consentimiento y agregados
- Registro de consentimiento granular y versionado.
- Cálculo servidor de métricas, sin aceptar valores del cliente.
- Revocación verificable y retirada de agregados.
- Tests de manipulación, concurrencia, zona horaria y cuentas nuevas.

### Fase 3 · interfaz funcional
- Sustituir la vista de presentación por estados reales: activar Social, crear código, solicitudes, amistades, preferencias y ranking.
- No mostrar datos de demostración como reales.
- Añadir bloqueo, eliminar amistad y salir del ranking.
- QA responsive y accesibilidad.

## Criterios de salida a producción

- Reglas Firestore versionadas y tests de reglas superados.
- Ninguna ruta de cliente puede escribir métricas autoritativas.
- Dos cuentas de prueba no pueden leer datos privados ajenos.
- Invitaciones caducadas/revocadas/reutilizadas son rechazadas.
- Consentimiento revocable y borrado/retirada de agregados comprobados.
- Rate limiting y controles de abuso verificados.
- Revisión de privacidad y coste 0 € completada.
- CI verde, revisión QA y despliegue controlado.

Hasta cumplir todo lo anterior, Social permanece como vista previa.
