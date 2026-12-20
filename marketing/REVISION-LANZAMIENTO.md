# Revisión de preparación para lanzamiento — Rumbo

Fecha de revisión: 20 de diciembre de 2026

Este documento recoge únicamente comprobaciones realizadas sobre el repositorio público. No sustituye una auditoría de seguridad ni una revisión jurídica.

## Resumen ejecutivo

Rumbo ya tiene una base funcional y una identidad visual reconocible. Antes de ampliar la captación conviene cerrar tres frentes: confianza legal, seguridad verificable de los datos y presentación al compartir la web.

## Comprobaciones realizadas

### Web y SEO
- Firebase Hosting publica la carpeta `docs/`.
- La página principal incluye título, descripción, canonical, Open Graph, Twitter Cards y datos estructurados `SoftwareApplication`.
- Existen `docs/robots.txt` y `docs/sitemap.xml`.
- La imagen social Open Graph/Twitter apunta actualmente a `https://rummbo.web.app/icon.svg`. Es el icono de la app, no una creatividad social horizontal; conviene sustituirla por una imagen de 1200 × 630 cuando exista un recurso público final.
- Twitter usa `summary`; cuando se publique una imagen social adecuada, cambiar a `summary_large_image`.

### Confianza y cumplimiento
- En la carpeta publicada `docs/` no aparecen páginas de privacidad, aviso legal ni condiciones de uso.
- No se deben publicar textos legales definitivos sin confirmar quién es el responsable, los datos de contacto, la base jurídica, los proveedores y los plazos de conservación.
- Antes de captar usuarios de forma amplia, publicar información de privacidad y condiciones, explicar cómo solicitar la eliminación de la cuenta y habilitar un canal de contacto.
- No añadir contactos a campañas de marketing sin una base válida y consentimiento cuando sea necesario. Mantener una baja sencilla en cada correo comercial.

### Firebase y datos
- El frontend usa Firebase Authentication y Firestore.
- El repositorio no contiene un archivo de reglas de Firestore; por tanto, desde esta revisión no se pueden verificar las reglas activas del proyecto.
- Bloqueo prioritario: comprobar en Firebase Console que cada usuario solo puede leer y escribir en `users/{uid}/data/{document}` cuando `request.auth.uid == uid`, y que no existe acceso público accidental.
- No anunciar la sincronización entre dispositivos como garantizada hasta probar dos sesiones reales con la misma cuenta y cuentas distintas.
- La configuración cliente de Firebase visible en el frontend identifica el proyecto; no es una clave privada. La seguridad depende de las reglas y de la configuración del proyecto.

### Producto y expectativas
- Los recordatorios de tareas dependen del permiso del navegador y de que la app esté abierta; no deben presentarse como notificaciones push garantizadas en segundo plano.
- El README indica que no hay pagos ni suscripción Premium activos. No anunciar funciones de pago hasta implementar y validar su control en servidor.

## Orden recomendado de trabajo

1. **Seguridad de datos:** revisar y probar las reglas de Firestore en Firebase Console. No desplegar reglas nuevas sin conocer el esquema y validar los flujos existentes.
2. **Privacidad y condiciones:** recopilar los datos reales del responsable y documentar tratamientos, proveedores, conservación, derechos y eliminación de cuenta; después redactar y publicar las páginas.
3. **Imagen al compartir:** crear una creatividad social oficial de 1200 × 630 y actualizar Open Graph/Twitter para usarla.
4. **Pruebas de producto:** verificar registro, inicio/cierre de sesión, recuperación de contraseña, sincronización multi-dispositivo, modo offline y actualización del service worker.
5. **Captación gradual:** mantener el piloto pequeño, medir activación y retención, y aumentar el alcance solo cuando la experiencia y el soporte estén preparados.

## Criterio de publicación

No considerar Rumbo listo para una campaña amplia hasta cerrar los puntos 1 y 2, y verificar los flujos principales del punto 4. Los puntos 3 y 5 mejoran la presentación y el crecimiento, pero no sustituyen esos requisitos.
