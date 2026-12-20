# Integraciones de Rumbo: asistente gratuito + MCP

**Estado:** implementación preparada en la rama `feat/zero-cost-assistant-mcp`; no desplegada ni fusionada.
**PR:** https://github.com/ppovedar11-source/RUMBO/pull/1
**Objetivo:** mantener el coste recurrente en 0 €, sin OpenAI API ni Firebase Blaze.

## 1. Integración A: asistente dentro de Rumbo

Archivo: `docs/assistant.html`.

- Usa la sesión existente de Firebase Authentication en el mismo origen.
- Lee solo `users/{uid}/data/tasks` y `users/{uid}/data/goals`.
- No consulta diario, hábitos, rueda de vida ni sesiones de enfoque.
- Prepara propuestas locales para añadir una tarea, completar una tarea, consultar objetivos y priorizar tareas pendientes.
- No usa modelos generativos ni envía datos a proveedores externos.
- No guarda nada hasta que el usuario pulsa Confirmar.
- Usa una transacción Firestore para reducir el riesgo de sobrescribir cambios concurrentes.
- La escritura continúa sometida a las reglas de seguridad activas de Firestore.

**Modo local:** incluye reglas deterministas para proponer tareas, completar tareas y planificar el día.\n\n**Modo IA gratuito:** se ha añadido una API independiente en `workers/assistant-ai/` que utiliza Cloudflare Workers AI (`@cf/zai-org/glm-4.7-flash`) con una cuota gratuita de 10.000 Neurons al día. Solo envía tareas pendientes y objetivos activos mínimos. No escribe en Firestore. En Workers Free, al agotar la cuota las peticiones fallan; no se cobra uso adicional. No se debe cambiar a Workers Paid si se quiere mantener 0 €. La URL del Worker queda pendiente de configurar tras el despliegue.

Se ha añadido un acceso «Asistente» en la barra superior de la app, solo en esta rama.

## 2. Integración B: servidor MCP independiente

Directorio: `workers/mcp/`.

- Cloudflare Workers + Workers OAuth Provider (OAuth 2.1) + MCP SDK.
- El usuario inicia sesión con Firebase Authentication desde el navegador del flujo OAuth.
- Firebase ID token se verifica mediante las claves públicas de Secure Token.
- El servidor nunca confía en un UID recibido como argumento de una herramienta.
- El refresh token de Firebase se conserva en las propiedades cifradas del grant OAuth.
- El servidor renueva el ID token antes de llamar a Firestore REST.
- Firestore Security Rules siguen siendo la frontera de autorización de datos.
- Scopes separados: `mcp:read` y `mcp:write`.
- Herramientas incluidas: `list_tasks`, `get_goals`, `create_task`, `update_task_status`.
- No hay herramientas de borrado ni acceso a datos de otros usuarios.
- Las escrituras usan precondición `updateTime` de Firestore para rechazar una edición concurrente en vez de sobrescribir silenciosamente.

**Compatibilidad de ChatGPT:** la cuenta actual es Free. La documentación oficial de OpenAI limita la creación de conectores MCP personalizados a workspaces Business y Enterprise/Edu. El servidor puede probarse con MCP Inspector y otros clientes compatibles, pero no se puede añadir a esta cuenta ChatGPT Free.

## 3. Coste y cuotas gratuitas

No se configura OpenAI API; por tanto, el coste de tokens de IA es 0 €.

### Firebase Spark
Firebase documenta que Authentication (métodos comunes) es gratuito y Firestore incluye cuotas gratuitas. Para Firestore se publican 50.000 lecturas/día y 20.000 escrituras/día en Spark. Si se supera una cuota, el producto puede quedar suspendido hasta el siguiente ciclo; no se activa cobro automático sin cambiar el plan.

Fuente: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans

### Cloudflare Workers Free + KV
Las cuotas publicadas incluyen:
- Workers: 100.000 solicitudes/día y 10 ms de CPU por invocación.
- Workers KV: 100.000 lecturas/día, 1.000 escrituras/día, 1.000 borrados/día, 1.000 operaciones list/día y 1 GB de almacenamiento.

Si se superan las cuotas gratuitas, las operaciones fallan o se requiere cambiar de plan; no debe habilitarse Workers Paid para este proyecto.

Fuentes:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/kv/platform/limits/

**Importante:** no se ha podido comprobar desde las herramientas disponibles si ya existe una cuenta Cloudflare del propietario o si está en Free. Tampoco se ha podido comprobar el plan de facturación activo de Firebase. La arquitectura está diseñada para los niveles gratuitos, pero no se debe desplegar hasta confirmar esos dos puntos.

## 4. Archivos preparados

- `docs/assistant.html`: interfaz del asistente local.
- `docs/index.html`: enlace a la herramienta dentro de la app (rama de trabajo).
- `workers/mcp/src/index.ts`: OAuth + MCP + Firebase + Firestore REST.\n- `workers/assistant-ai/src/index.ts`: API de IA de la app, autenticación Firebase, CORS estricto y lectura mínima de tareas/objetivos.
- `workers/mcp/package.json`: dependencias.
- `workers/mcp/wrangler.toml`: configuración de Worker y KV con placeholders.
- `workers/mcp/tsconfig.json`: configuración TypeScript.
- `workers/mcp/README.md`: pasos de configuración y lista de comprobación.\n- `workers/assistant-ai/README.md`: configuración y cuota gratuita de Workers AI.
- `.github/workflows/mcp-validation.yml`: validación de TypeScript en PR; no despliega.

## 5. Requisitos pendientes antes de producción

1. Ejecutar `npm install`, `wrangler types` y `tsc --noEmit` en el Worker; resolver cualquier error de compilación.
2. Probar el flujo OAuth completo con MCP Inspector, incluyendo denegación, scopes y renovación de tokens.
3. Verificar reglas Firestore actuales y probar con dos cuentas distintas que no exista lectura/escritura cruzada.
4. Probar concurrencia, tokens caducados, revocación y cuenta eliminada.
5. Revisar dependencias y añadir límites de frecuencia/abuso.
6. Confirmar que Firebase está en Spark y Cloudflare en Workers Free.
7. Crear KV namespace y sustituir placeholders de Worker URL y namespace ID.
8. Desplegar primero a entorno de prueba, nunca directamente a producción.

## 6. No realizado deliberadamente

- No se ha habilitado Firebase Blaze.
- No se ha creado ni introducido ninguna clave de OpenAI.
- No se ha creado ningún servicio de pago.
- No se ha desplegado el Worker.
- No se ha modificado la web de producción.
- No se ha fusionado la PR.

El asistente de reglas puede funcionar sin servidor nuevo, pero su uso en producción queda pendiente de revisión y publicación de la rama. El MCP no se considera listo para producción hasta completar las pruebas de seguridad y OAuth.
