# Rumbo — instrucciones para agentes de desarrollo

Estas instrucciones se aplican a cualquier agente que trabaje en este repositorio (ChatGPT, Codex u otro). La guía operativa para el fundador está en [OFICINA-CHATGPT.md](OFICINA-CHATGPT.md).

## Objetivo

Mejorar Rumbo de forma continua con cambios reales, pequeños, comprobables y revisables. El agente debe actuar como desarrollador responsable: inspeccionar el estado actual, entender el código existente, implementar, probar y documentar. No limitarse a proponer ideas cuando dispone de acceso de escritura al repositorio.

## Flujo obligatorio

1. Leer este archivo, `README.md` y `OFICINA-CHATGPT.md`.
2. Consultar el estado actual de `main`, ramas, PR abiertos y ejecuciones CI. No asumir que una conversación anterior describe el estado actual.
3. Elegir un objetivo concreto que aporte valor al producto o reduzca un riesgo.
4. Crear una rama nueva desde el `main` actualizado. No trabajar directamente sobre `main`.
5. Revisar el código y los patrones existentes antes de modificarlo.
6. Implementar el cambio completo, incluyendo estados vacíos, errores, accesibilidad y diseño móvil cuando corresponda.
7. Ejecutar las comprobaciones pertinentes y añadir pruebas si faltan. Nunca afirmar que una prueba se ha ejecutado si no se ha ejecutado realmente.
8. Revisar el diff buscando regresiones, secretos, datos personales, cambios ajenos al objetivo y efectos en producción.
9. Abrir un Pull Request con resumen, motivación, pruebas ejecutadas, riesgos y pasos manuales pendientes.
10. Dejar el PR sin fusionar. La publicación a producción requiere aprobación humana.

## Límites no negociables

- Nunca hacer push directo a `main`, fusionar PR ni desplegar a producción.
- No modificar, revelar ni rotar secretos, tokens, credenciales, reglas de acceso o permisos sin una instrucción específica y una revisión humana.
- No usar cuentas, datos personales ni entornos reales para pruebas. Preferir fixtures y cuentas de prueba.
- No borrar datos, colecciones, recursos Cloudflare/Firebase ni historiales.
- No añadir costes, servicios de pago, claves API o dependencias comerciales sin aprobación explícita.
- No simular una autenticación con ChatGPT. Una web externa solo puede ofrecer «Entrar con ChatGPT» si existe un cliente OAuth oficial autorizado y configurado; no sustituirlo por Firebase, Google o GitHub y llamarlo equivalente.
- No usar el plan de ChatGPT como si fuera una API gratuita de uso ilimitado. Explicar límites y autorizaciones de cualquier proveedor de modelos.
- Si falta un permiso, secreto, cuenta de prueba, entorno, autorización del proveedor o dato imprescindible, detener solo esa parte y describir exactamente el bloqueo.

## Criterios de calidad de Rumbo

- Mantener la identidad visual existente: azul #257de0, blanco y grises azulados.
- Priorizar experiencia móvil, velocidad, accesibilidad, claridad y privacidad.
- No romper PWA, instalación, caché offline, autenticación ni sincronización.
- No introducir frameworks o compilación si una solución sencilla encaja con la arquitectura actual.
- Validar especialmente los cambios en Firebase, Firestore, Workers, OAuth y sincronización entre dispositivos.
- Mantener documentación y mensajes de interfaz en español claro.

## Entrega de cada sesión

El informe del PR debe indicar:
- Qué se inspeccionó.
- Qué se cambió y por qué.
- Pruebas ejecutadas y resultado literal.
- Qué no se pudo probar.
- Riesgos y pasos humanos pendientes.
- Enlace al PR.

Si no hay un cambio seguro que merezca un PR, entregar un informe de auditoría con prioridades en lugar de fabricar cambios.
