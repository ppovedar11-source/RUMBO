# Integraciones de Rumbo: asistente gratuito + MCP

**Estado:** interfaz del asistente publicada en Firebase Hosting; API de IA desplegada y reforzada en Cloudflare; MCP en código fuente, aún sin desplegar.
**Pull request:** https://github.com/ppovedar11-source/RUMBO/pull/1
**Objetivo:** mantener el coste en 0 €, sin OpenAI API ni Firebase Blaze.

## 1. Asistente dentro de Rumbo

Interfaz: `docs/assistant.html`.

- Usa la sesión existente de Firebase Authentication.
- El modo local prepara propuestas para añadir tareas, completar tareas, consultar objetivos y priorizar el día.
- Las escrituras locales requieren confirmación y usan transacciones Firestore.
- El modo IA llama a una API independiente en `workers/assistant-ai/`.
- La API de IA verifica el Firebase ID token y lee solo los documentos `tasks` y `goals` del usuario autenticado.
- Solo envía al modelo un resumen mínimo de tareas pendientes y objetivos activos.
- No consulta diario, hábitos, rueda de vida ni sesiones de enfoque.
- La API de IA es de solo lectura: no guarda ni modifica datos.
- La interfaz muestra la respuesta como texto, sin interpretar HTML del modelo.

## 2. API de IA gratuita

Worker: `workers/assistant-ai/`.

- Cloudflare Workers + Workers AI.
- Modelo: `@cf/zai-org/glm-4.7-flash`, multilingüe y adecuado para conversación en español.
- Firebase ID token verificado con las claves públicas de Secure Token.
- CORS limitado a `https://rummbo.web.app`.
- Tamaño de petición y longitud de mensaje limitados.
- Sin claves OpenAI ni claves privadas en el navegador.
- No tiene permisos de escritura en Firestore.

Cloudflare Workers AI ofrece 10.000 Neurons al día sin coste. En Workers Free, al agotar la cuota, las inferencias se detienen hasta el reinicio diario; no se factura el exceso. En Workers Paid, el uso por encima de la cuota gratuita sí se factura. Para mantener 0 €, no se debe cambiar a Workers Paid.

Fuente: https://developers.cloudflare.com/workers-ai/platform/pricing/

URL desplegada: `https://rumbo-assistant-ai.rummbo-app.workers.dev/api/assistant`. El endpoint está configurado en `docs/assistant.html`, ya publicada en Firebase Hosting. El Worker desplegado aplica un límite de 8 KB en streaming y acepta únicamente peticiones JSON.

## 3. Conector MCP independiente

Worker: `workers/mcp/`.

- Cloudflare Workers OAuth Provider (OAuth 2.1) + MCP SDK.
- El usuario inicia sesión mediante Firebase Authentication en el navegador del flujo OAuth.
- El servidor verifica el Firebase ID token y comprueba que el refresh token pertenece a la misma cuenta.
- El refresh token se conserva dentro de las propiedades cifradas del grant OAuth.
- El UID procede del token verificado; ninguna herramienta permite elegir un UID arbitrario.
- Firestore Security Rules siguen siendo la frontera de autorización.
- Scopes separados: `mcp:read` y `mcp:write`.
- Herramientas: `list_tasks`, `get_goals`, `create_task`, `update_task_status`.
- No hay herramientas de borrado ni acceso al diario.
- Las escrituras usan la precondición `updateTime` para rechazar modificaciones concurrentes.
- La pantalla OAuth muestra el cliente y el destino del redirect, conserva el handle/cookie anti-CSRF y advierte sobre destinos loopback.

**Compatibilidad de ChatGPT:** la cuenta actual es Free. La documentación oficial de OpenAI ofrece conexiones MCP personalizadas en workspaces Business y Enterprise/Edu; Free no aparece entre los planes compatibles. El servidor puede probarse con MCP Inspector y otros clientes compatibles, pero no se puede añadir a esta cuenta ChatGPT Free.

Fuente: https://help.openai.com/es-es/articles/12584461-connecting-custom-mcp-servers-in-chatgpt

## 4. Costes y cuotas

No se utiliza OpenAI API, por lo que no hay coste de tokens de OpenAI.

### Firebase Spark
Firestore incluye, en su nivel gratuito, 1 GiB almacenado, 50.000 lecturas/día y 20.000 escrituras/día. Si se supera una cuota en Spark, el producto se suspende hasta el siguiente ciclo; para consumir más se debe habilitar facturación. No se debe cambiar a Blaze para este proyecto si el objetivo es 0 €.

Fuente: https://firebase.google.com/docs/firestore/pricing

### Cloudflare Workers Free + KV
Cuotas publicadas:
- Workers: 100.000 solicitudes/día y 10 ms de CPU por invocación.
- Workers KV: 100.000 lecturas/día, 1.000 escrituras/día, 1.000 borrados/día, 1.000 operaciones list/día y 1 GB de almacenamiento.
- Workers AI: 10.000 Neurons/día.

Al agotarse las cuotas en Free, las operaciones fallan; no se debe activar Workers Paid para mantener coste cero.

Fuentes:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/kv/platform/limits/
- https://developers.cloudflare.com/workers-ai/platform/pricing/

La cuenta Cloudflare está conectada y el namespace KV esperado existe. El usuario ha confirmado Cloudflare Free y Firebase Spark; no se ha habilitado facturación de pago.

## 5. Validación realizada

Workflow de validación anterior: https://github.com/ppovedar11-source/RUMBO/actions/runs/50629945005. La ejecución CI #42 terminó correctamente para ambos Workers: auditoría de dependencias, Wrangler types y TypeScript. La publicación a Firebase Hosting también terminó correctamente en la ejecución #24.

- Sintaxis JavaScript de `docs/assistant.html`: correcta.
- `npm install`: correcto para ambos Workers.
- `wrangler types`: correcto para ambos Workers.
- `tsc --noEmit`: correcto para ambos Workers.

Esto valida la sintaxis y los tipos, pero no sustituye las pruebas de integración OAuth, Firebase y Firestore.

## 6. Archivos preparados

- `docs/assistant.html`: interfaz del asistente local y acceso al modo IA.
- `docs/index.html`: enlace «Asistente» en la barra superior (ya publicada en producción).
- `workers/assistant-ai/src/index.ts`: API de IA con autenticación Firebase, CORS estricto y lectura mínima.
- `workers/assistant-ai/wrangler.toml`, `package.json`, `tsconfig.json`, `README.md`.
- `workers/mcp/src/index.ts`: OAuth + MCP + Firebase + Firestore REST.
- `workers/mcp/wrangler.toml`, `package.json`, `tsconfig.json`, `README.md`.
- `.github/workflows/mcp-validation.yml`: validación automática; no despliega.

## 7. Requisitos antes de producción

1. Confirmar Firebase Spark y Cloudflare Workers Free.
2. Verificar las reglas Firestore activas y probar aislamiento entre dos cuentas.
3. Crear un namespace KV en Cloudflare y sustituir su ID.
4. La API de IA ya está desplegada; falta probar la llamada real desde una sesión autenticada de Rumbo.
5. Desplegar el MCP solo después de completar las pruebas de OAuth y seguridad.
6. Probar OAuth, denegación, scopes, renovación y revocación con MCP Inspector.
7. Probar concurrencia, tokens caducados y cuenta eliminada.
8. Revisar límites de abuso y dependencias antes de producción.
9. Mantener el MCP sin desplegar hasta completar las pruebas funcionales y de seguridad.

## 8. No realizado deliberadamente

- No se ha habilitado Firebase Blaze.
- No se ha creado ni introducido ninguna clave de OpenAI.
- No se ha creado ningún servicio de pago.
- Solo se ha desplegado el Worker de IA; el MCP no se ha desplegado.
- La interfaz del asistente sí se ha publicado en Firebase Hosting tras superar las comprobaciones automáticas.
- El MCP sigue sin desplegarse ni está conectado a ChatGPT Free.
