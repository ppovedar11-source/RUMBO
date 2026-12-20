# Integración de IA y API de Rumbo

Estado: diseño técnico preparado; NO desplegado.
Fecha de revisión: 20-12-2026.
Repositorio: ppovedar11-source/RUMBO.
Proyecto Firebase identificado en el cliente: rumbo-desarrollopersonal.

## Decisión de arquitectura

Mantener dos integraciones separadas que comparten una capa de dominio y autorización:

1. **Asistente dentro de Rumbo (OpenAI API)**
   - El navegador de Rumbo llama a una API propia autenticándose con Firebase Authentication (Firebase ID token).
   - El backend verifica el ID token, obtiene el UID y solo opera sobre users/{uid}/data/{key}.
   - El backend llama a OpenAI Responses API usando una clave guardada en Secret Manager, nunca en el HTML.
   - El asistente puede proponer acciones estructuradas; las escrituras se validan y requieren confirmación explícita en la interfaz.
   - No enviar todo el diario ni todos los datos por defecto. Recuperar solo el contexto mínimo necesario.

2. **Conector ChatGPT (MCP)**
   - Servidor MCP remoto HTTPS separado del endpoint del asistente de la app, aunque reutiliza servicios internos de datos.
   - Autenticación OAuth 2.1 / autorización por usuario; nunca aceptar un UID enviado libremente por el cliente como identidad.
   - Herramientas iniciales: list_tasks, get_goals, get_agenda, create_task, update_task_status, create_goal.
   - Alcance mínimo: solo el usuario autenticado; validar campos, tamaño, fechas, límites y propiedad.
   - Herramientas de escritura claramente identificadas y confirmables. No incluir delete ni acceso administrativo en la primera versión.

## Estado real del repositorio revisado

- Firebase Hosting publica el directorio docs/ desde firebase.json.
- La web carga Firebase JS SDK 13.5.1, usa Firebase Authentication y Firestore.
- El cliente lee/escribe documentos en users/{uid}/data/{key}.
- Las claves de datos observadas en docs/index.html: meta, habits, goals, journal, focus, wheel, tasks.
- Actualmente la lógica de sincronización está en docs/index.html.
- No se encontró package.json en la raíz.
- No se encontraron functions/package.json, functions/index.js, functions/src/index.ts ni firestore.rules.
- No hay evidencia en el repositorio de Cloud Functions desplegadas ni de reglas Firestore actuales.
- El workflow de GitHub Actions despliega Firebase Hosting, no Functions.
- El plan de facturación activo del proyecto Firebase no es visible desde el repositorio ni se ha podido verificar en la consola.

## Bloqueos y compatibilidad

### Conector MCP de ChatGPT
La documentación oficial consultada indica que los servidores MCP personalizados están disponibles en ChatGPT Business y Enterprise/Edu (web). La cuenta del usuario está en Free, por lo que no se puede conectar un servidor MCP personalizado desde su plan actual. El servidor puede prepararse, probarse por separado y quedar listo, pero la conexión en ChatGPT requiere un plan/workspace compatible y los permisos correspondientes.

Fuente: https://help.openai.com/es-es/articles/12584461-connecting-custom-mcp-servers-in-chatgpt

### Firebase
Cloud Functions requiere el plan Blaze (pago por uso). La tabla pública de Firebase muestra cuota sin coste de hasta 2 millones de invocaciones al mes, 400.000 GB-segundos, 200.000 CPU-segundos y 5 GB de tráfico saliente; excedentes y servicios auxiliares pueden facturarse. Firestore en Blaze mantiene cuotas sin coste publicadas (1 GiB, 50.000 lecturas/día, 20.000 escrituras/día, 20.000 borrados/día y 10 GiB de salida/mes), sujetas a cambios y condiciones.

Fuente: https://firebase.google.com/pricing

No se ha comprobado si el proyecto ya está en Blaze. Antes de desplegar se debe verificar el plan y añadir presupuesto/alertas y límites de gasto disponibles. Un presupuesto de Google Cloud genera alertas, pero no necesariamente detiene el gasto.

## Coste OpenAI API (separado de ChatGPT)

La API se factura por uso y no está incluida en la suscripción ChatGPT. La página oficial consultada muestra, entre otros, estos precios estándar por millón de tokens:
- GPT-6 Luna: entrada $0.10 / salida $0.50.
- GPT-6.1 Terra: entrada $1.00 / salida $5.00.

Ejemplo orientativo para 1.000 interacciones de 1.000 tokens de entrada + 500 de salida:
- GPT-6 Luna: aproximadamente $0.35.
- GPT-6.1 Terra: aproximadamente $3.50.

Esto solo estima tokens de texto del modelo; no incluye funciones auxiliares, almacenamiento, tráfico, impuestos ni posibles cambios de tarifa. El consumo real depende del prompt, historial, modelo y respuesta.

Fuente: https://developers.openai.com/api/docs/pricing

## Seguridad obligatoria antes de producción

1. Auditar y definir reglas Firestore; no asumir que el cliente es una barrera de seguridad.
2. Añadir Firebase App Check si es compatible con el flujo.
3. Verificar ID tokens en el backend para las llamadas de la app.
4. Para MCP, implementar OAuth con consentimiento y vinculación de identidad segura.
5. Mantener claves OpenAI y secretos en Secret Manager.
6. Validar schemas, tamaño máximo de payload, rate limits, CORS estricto, logging sin datos sensibles y protección contra replay.
7. No permitir que el modelo elija UID, rutas Firestore o campos privilegiados.
8. Leer solo los documentos requeridos; minimizar y limitar los datos de diario.
9. Las escrituras requieren confirmación del usuario; no incluir borrado en la primera versión.
10. Añadir pruebas de autorización entre dos usuarios distintos y pruebas de regresión de sincronización antes de habilitar tráfico real.

## Contrato API propuesto (v1)

App:
- POST /api/assistant/respond — respuesta del asistente y propuestas de acción.
- POST /api/actions/execute — ejecutar una acción aprobada por el usuario.
- GET /api/health — estado técnico sin revelar configuración.

MCP:
- tools/list_tasks
- tools/get_goals
- tools/get_agenda
- tools/create_task
- tools/update_task_status
- tools/create_goal

La capa interna debe normalizar el esquema actual de documentos completos (tasks, goals, habits, etc.) y escribir con control de concurrencia/timestamp para no sobrescribir cambios recientes de otros dispositivos. Evitar exponer el documento Firestore completo al modelo cuando solo necesita un subconjunto.

## Fases de trabajo

Fase 0 — completada: inspección del repositorio y comprobación documental de compatibilidad/costes.
Fase 1 — pendiente: verificar Firebase Billing/Blaze, reglas Firestore activas y credenciales/proyecto; diseñar pruebas.
Fase 2 — pendiente: implementar backend común de dominio, autenticación, validación y rate limits.
Fase 3 — pendiente: implementar el asistente de Rumbo usando OpenAI API.
Fase 4 — pendiente: implementar servidor MCP con OAuth y herramientas mínimas.
Fase 5 — pendiente: pruebas en staging, seguridad, coste y regresión.
Fase 6 — pendiente: despliegue controlado tras verificar compatibilidad y costes.

## Criterio de no despliegue

No desplegar, habilitar facturación, crear claves de OpenAI, modificar reglas de producción ni cambiar la web activa hasta verificar el plan de Firebase, reglas Firestore y método de autenticación; comunicar cualquier coste potencial antes de habilitarlo.
