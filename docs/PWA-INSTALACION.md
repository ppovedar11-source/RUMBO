# Instalar Rumbo como aplicación (PWA)

Rumbo puede instalarse desde un navegador compatible sin pasar por una tienda de aplicaciones. La PWA utiliza la web existente y Firebase Hosting; no requiere contratar un servidor adicional.

## Android (Chrome y navegadores compatibles)
1. Abre https://rummbo.web.app en el navegador.
2. Pulsa **Instalar** cuando aparezca la invitación, o abre el menú del navegador y selecciona **Instalar aplicación** / **Añadir a pantalla de inicio**.
3. Confirma la instalación. Rumbo aparecerá como icono en el dispositivo.

La invitación automática depende de los criterios de instalación del navegador. Si no aparece, utiliza el menú del navegador.

## iPhone y iPad (Safari)
1. Abre https://rummbo.web.app directamente en Safari.
2. Pulsa el botón **Compartir**.
3. Selecciona **Añadir a pantalla de inicio**.
4. Confirma con **Añadir**.

La instalación manual de iOS no utiliza el evento `beforeinstallprompt` de Chromium.

## Escritorio
En Chrome, Edge y otros navegadores compatibles, utiliza el icono de instalación de la barra de direcciones o el menú del navegador.

## Qué funciona sin conexión
El Service Worker conserva una copia del shell básico y de los recursos estáticos que se hayan descargado. Las rutas que no estén en caché muestran una pantalla de desconexión.

**No se debe prometer funcionamiento completo offline.** El inicio de sesión, Firestore, sincronización entre dispositivos, llamadas a IA y otros servicios remotos necesitan conexión. La caché local no sustituye una base de datos offline ni garantiza que los cambios se sincronicen.

## Validación antes de publicar
- [ ] Manifest accesible y JSON válido.
- [ ] Icono normal y maskable reconocidos por Chromium.
- [ ] Instalación comprobada en Android/Chrome real.
- [ ] Añadir a pantalla de inicio comprobado en iPhone/Safari real.
- [ ] Instalación de escritorio comprobada.
- [ ] Service Worker: instalación, actualización, activación y limpieza de caché propia.
- [ ] Modo avión: shell básico, páginas no cacheadas y mensajes de desconexión.
- [ ] Firebase Auth/Firestore recuperan correctamente al volver la conexión.
- [ ] No se borran cachés ajenas a Rumbo.

## Limitaciones conocidas de esta iteración
- Los iconos del manifest son SVG. Para máxima compatibilidad con dispositivos y especialmente con la pantalla de inicio de iOS, conviene añadir PNG de 180×180, 192×192 y 512×512, y declarar el `apple-touch-icon` PNG.
- La compatibilidad real debe verificarse en dispositivos físicos; las comprobaciones estáticas de CI no sustituyen esa prueba.
- Esta entrega no es una app nativa publicada en Google Play o App Store.
