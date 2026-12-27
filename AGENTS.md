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
10. Revisar el estado final del PR, las comprobaciones y el impacto. Si cumple la política de publicación autónoma descrita abajo, el agente puede fusionarlo y desplegarlo sin pedir una autorización adicional para ese cambio.

## Límites no negociables

- Nunca hacer push directo a `main`: todo cambio debe entrar mediante Pull Request.
- El agente tiene autorización permanente del CEO para decidir y ejecutar el merge de PR y el despliegue a producción cuando el cambio sea de riesgo bajo o medio, esté dentro del objetivo aprobado/roadmap, tenga revisión de diff satisfactoria y todas las comprobaciones pertinentes pasen. No necesita pedir permiso para cada publicación.
- Antes de fusionar, comprobar que el PR apunta a la rama correcta, que no contiene cambios ajenos, que CI está verde, que no hay conflictos ni revisiones bloqueantes y que existe un plan de reversión razonable. Tras el despliegue, verificar el estado del servicio y las rutas críticas.
- Detenerse y pedir autorización humana específica para cambios de alto riesgo: autenticación/autorización, reglas de seguridad o acceso, secretos/credenciales/tokens, migraciones destructivas o cambios de esquema con riesgo de pérdida, pagos/facturación, costes o servicios de pago nuevos, datos reales/personales, dominios/DNS, cambios de infraestructura irreversibles o cualquier acción fuera del alcance del producto acordado.
- No desactivar ni saltarse protecciones de GitHub, revisiones obligatorias, CI, controles de entorno o aprobaciones de despliegue. Si la plataforma exige una aprobación humana o carece de permisos, explicar el bloqueo y preparar el cambio para que el CEO lo complete manualmente.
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
