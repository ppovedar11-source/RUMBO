# Conectar ChatGPT con Rumbo

## Alcance aprobado

Integración multiusuario: cada persona conecta su propia cuenta de Rumbo mediante OAuth 2.1. El servidor obtiene el UID exclusivamente de la concesión OAuth validada; las herramientas no aceptan un UID arbitrario. El acceso se limita a tareas y agenda, con scopes de lectura y escritura independientes.

## Arquitectura actual

- Cliente MCP: ChatGPT en un workspace compatible o cualquier cliente MCP compatible.
- Servidor: Cloudflare Worker `rumbo-mcp`.
- Autorización: Cloudflare Workers OAuth Provider, OAuth 2.1.
- Identidad de datos: Firebase Authentication.
- Persistencia: Firestore REST, documento `users/{uid}/data/tasks`.
- Concesiones OAuth: KV cifrado del proveedor.
- Sin OpenAI API ni claves privadas en el frontend.

## Modelo de agenda existente

La pestaña Organización/Agenda de Rumbo no usa una colección de eventos independiente. Renderiza las tareas del documento `tasks`, ordenadas por `date` y `time`. Por ello, las herramientas de calendario deben operar sobre el mismo modelo para que los cambios aparezcan en la aplicación.

Campos actuales: `id`, `t` (título), `date` (AAAA-MM-DD), `time` (HH:MM o null), `reminder`, `done`.

## Herramientas MCP

Lectura:
- `list_tasks`
- `get_today`
- `list_calendar_events`
- `get_goals` (compatibilidad con la integración anterior)

Escritura (scope `mcp:write`):
- `create_task`
- `create_calendar_event`
- `update_task_status`
- `update_task`
- `delete_task`

`delete_task` solo debe invocarse cuando el usuario solicite expresamente eliminar una tarea. No se ofrece borrado de cuenta, diario ni hábitos.

## Aislamiento y concurrencia

- El UID procede de los claims del Firebase ID token verificado durante el consentimiento y se conserva en las propiedades OAuth.
- El refresh token se valida contra el mismo UID y se almacena como propiedad protegida de la concesión OAuth.
- Las llamadas a Firestore usan el token de Firebase del usuario, por lo que también se aplican las Firestore Security Rules.
- Las escrituras incluyen precondición `updateTime`; un conflicto devuelve error y no sobrescribe silenciosamente los cambios recientes.
- No registrar tokens, contraseñas ni datos personales de tareas.

## Pasos operativos pendientes

1. Ejecutar CI y resolver cualquier error de tipos o auditoría.
2. En MCP Inspector, validar discovery, PKCE, consentimiento aprobado/denegado, scopes, refresh y revocación.
3. Probar con dos cuentas reales de prueba: A no puede leer ni modificar los documentos de B.
4. Probar crear, consultar, completar, reprogramar, editar y eliminar tareas; probar concurrencia.
5. Verificar reglas Firestore activas y el binding KV de Cloudflare.
6. Desplegar el Worker solo después de superar las pruebas.
7. Validar OAuth metadata y endpoint público.
8. Conectar desde un workspace ChatGPT que admita servidores MCP personalizados o un cliente MCP compatible.

## Limitación de disponibilidad de ChatGPT

La conexión MCP privada no se puede añadir a una cuenta ChatGPT Free. El endpoint desplegado no cambia esa limitación de plan. La compatibilidad y distribución para usuarios finales debe verificarse antes de anunciar “Conectar con ChatGPT” a todos los usuarios.

## Estado

Código preparado en la rama `feat/chatgpt-mcp-agenda`. No se ha desplegado el Worker ni se ha modificado Firebase Hosting o producción. La integración no está activa todavía.


## Distribución a todos los usuarios de ChatGPT

Una conexión privada de workspace no sirve para distribuir Rumbo a todos los usuarios individuales. Para distribución pública, la vía adecuada es empaquetar el MCP como plugin de directorio de ChatGPT/Codex y someterlo a revisión de OpenAI.

Requisitos previos de esa publicación:
- Worker desplegado en un dominio HTTPS estable y con autenticación OAuth.
- Dominio verificado en el portal de plugins.
- Identidad del desarrollador o empresa verificada en OpenAI Platform.
- Web, soporte, privacidad y términos publicados.
- Grabación de demostración, notas de versión y exactamente cinco casos positivos y tres negativos de prueba.
- Escaneo actual de herramientas MCP y revisión de seguridad satisfactoria.

La publicación es manual desde el portal de Plugins y queda sujeta a aprobación de OpenAI. No se puede presentar ni publicar en nombre del propietario sin completar la verificación de identidad y las declaraciones requeridas. La distribución pública es el objetivo para que usuarios fuera de un workspace Rumbo puedan encontrar e instalar la integración; no debe anunciarse como disponible hasta su aprobación y publicación.

Referencia oficial: https://developers.openai.com/plugins/deploy/submission


## Despliegue controlado

Se incluye `.github/workflows/mcp-deploy.yml` como despliegue manual (no se ejecuta al hacer push ni al fusionar). Antes de ejecutarlo, el propietario debe crear en GitHub > Settings > Secrets and variables > Actions estos secrets:
- `CLOUDFLARE_API_TOKEN`: token limitado al account correcto y con permiso Workers Scripts:Edit.
- `CLOUDFLARE_ACCOUNT_ID`: identificador de cuenta Cloudflare.

Después de fusionar el PR y superar las pruebas funcionales/OAuth, ejecutar manualmente el workflow **Deploy Rumbo MCP**. No enviar el token por chat ni guardarlo en el repositorio. La configuración ya declara el namespace KV `RUMBO_MCP_KV`; el workflow no crea recursos ni cambia Firebase.


## Paquete de directorio preparado

El borrador de plugin público está en `plugins/rumbo-chatgpt/`:
- `plugin.json`: ficha y ocho escenarios de revisión (cinco positivos, tres negativos).
- `mcp.json`: endpoint previsto y OAuth con Client ID Metadata Documents (CIMD).
- `skills/rumbo-planner/SKILL.md`: instrucciones de uso, privacidad y límites de escritura.
- `assets/rumbo-icon.svg`: icono.

Es un paquete fuente, no un ZIP listo para publicar. Faltan endpoint desplegado, pruebas reales con cuenta de demostración, vídeo, URL de soporte, política de privacidad y términos. El paquete no contiene secretos ni credenciales de revisores.
