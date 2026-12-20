# Rumbo

**Menos caos. Más dirección.**

Rumbo es una aplicación web progresiva para organizar tareas, agenda, hábitos, objetivos, diario, sesiones de enfoque y progreso personal.

- Aplicación: https://rummbo.web.app
- Repositorio: https://github.com/ppovedar11-source/RUMBO
- Público inicial: estudiantes y jóvenes adultos en España.
- Identidad visual: azul #257de0, blanco y gris azulado.

## Estructura

- docs/index.html: aplicación y landing pública.
- docs/manifest.webmanifest: configuración de la PWA.
- docs/sw.js: caché del shell y experiencia offline básica.
- docs/icon.svg: icono de Rumbo.
- marketing/plan-lanzamiento.md: estrategia y calendario de contenidos.
- firebase.json: Firebase Hosting publica la carpeta docs/.

## Desarrollo y despliegue

El proyecto es HTML, CSS y JavaScript sin paso de compilación. Los cambios en main activan el workflow de GitHub Actions que despliega Firebase Hosting.

Antes de publicar cambios:
1. Validar sintaxis JavaScript de los scripts inline.
2. Revisar la experiencia móvil y escritorio.
3. Probar registro, inicio/cierre de sesión, recuperación de contraseña y persistencia.
4. Probar sincronización con dos sesiones/dispositivos reales.
5. Comprobar actualización de caché PWA y funcionamiento offline.

## Firebase y seguridad

La configuración cliente de Firebase identifica el proyecto; no sustituye las reglas de seguridad. Las reglas activas de Firestore deben permitir que cada usuario lea y escriba exclusivamente en sus propias rutas users/{uid}/data/{document}. Comprobar las reglas en Firebase Console antes de promocionar la app.

No guardar secretos de servidor ni claves privadas en el frontend. Cualquier futuro estado Premium o pago debe validarse en backend, nunca mediante un indicador editable por el cliente.

## Lanzamiento

El plan de lanzamiento para España está en marketing/plan-lanzamiento.md. La primera fase es orgánica y sin inversión en anuncios: vídeos faceless, contenido educativo y captación de los primeros usuarios para validar activación y retención.

## Estado y límites conocidos

- La aplicación incluye autenticación Firebase y sincronización Firestore por cuenta, pero la sincronización entre dispositivos debe validarse en pruebas reales antes de anunciarla como garantizada.
- Los recordatorios del navegador requieren permiso y que Rumbo esté abierto; no son notificaciones push garantizadas en segundo plano.
- No hay pagos ni suscripción Premium activos.
- La política de privacidad, condiciones de uso y proceso de eliminación de cuenta deben revisarse y publicarse antes de una campaña amplia.