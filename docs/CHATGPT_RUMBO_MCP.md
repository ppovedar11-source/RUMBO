# Conectar Rumbo con ChatGPT mediante MCP

## Qué significa la conexión

Rumbo no puede iniciar sesión dentro de ChatGPT ni leer la identidad o las cookies de tu cuenta de OpenAI. La integración soportada es en sentido funcional: ChatGPT llama a las herramientas de Rumbo mediante un servidor MCP remoto y cada usuario autoriza su propia cuenta de Rumbo mediante OAuth 2.1.

Esto no fusiona las cuentas ni comparte automáticamente el historial de ChatGPT con Rumbo.

## Requisito de cuenta ChatGPT

La documentación de OpenAI indica que las conexiones MCP personalizadas en ChatGPT web están disponibles para espacios de trabajo Business y Enterprise/Edu, sujetas a permisos del espacio de trabajo. La cuenta personal Free no permite añadir un servidor MCP personalizado desde ChatGPT. La disponibilidad puede cambiar; comprueba la documentación oficial antes de iniciar la configuración:

- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://developers.openai.com/api/docs/guides/custom-mcp-server

No existe un ajuste en Rumbo que pueda saltarse esta restricción de producto.

## Endpoint

`https://rumbo-mcp.rummbo-app.workers.dev/mcp`

Nombre sugerido: **Rumbo**.

## Pasos cuando el espacio de trabajo permita MCP personalizado

1. Abrir ChatGPT web y entrar en Plugins / Apps según la interfaz disponible.
2. Elegir **Add custom MCP server**.
3. Nombre: **Rumbo**.
4. URL: el endpoint HTTPS indicado arriba, incluyendo `/mcp`.
5. Seleccionar autenticación OAuth.
6. Revisar los permisos y aceptar solo los que se quieran conceder.
7. Completar la autorización de Rumbo. La pantalla de consentimiento debe identificar al cliente y mostrar los permisos solicitados.
8. Instalar la conexión y probar primero lecturas: tareas, agenda y objetivos.
9. Probar escrituras con una tarea de prueba; confirmar cada acción que cambie datos.

OpenAI puede mostrar la opción en distintas ubicaciones o limitarla por plan, región y permisos del espacio de trabajo.

## Permisos expuestos por Rumbo

- `mcp:read`: leer tareas, agenda y objetivos.
- `mcp:write`: crear, editar, completar y eliminar tareas.
- `offline_access`: mantener la autorización mediante renovación de tokens.

Concede escritura solo si necesitas modificar Rumbo desde ChatGPT. No se debe conceder por defecto.

## Límites actuales que deben quedar claros

- La identidad de autorización es la cuenta Rumbo/Firebase, no la identidad de ChatGPT.
- La conexión MCP no importa el historial de conversaciones de ChatGPT.
- La integración actual expone tareas, agenda y objetivos; no expone diario, hábitos ni todos los módulos de Rumbo.
- La agenda utiliza el documento de tareas existente.
- La disponibilidad del servidor en Cloudflare no significa que ChatGPT Free pueda conectarlo.
- No compartas contraseñas ni tokens en conversaciones. La autenticación se realiza en la pantalla OAuth de Rumbo.

## Verificación de producción

Antes de declarar la integración lista al 100 %, hay que probar con un cliente MCP real:
- Descubrimiento OAuth y del recurso protegido.
- Consentimiento, denegación y scopes.
- Renovación y revocación de tokens.
- Aislamiento entre dos cuentas Firebase distintas.
- Lecturas y escrituras representativas.
- Rechazo de tokens inválidos, expirados o con scopes insuficientes.
- Confirmar que no se registran contraseñas, tokens ni contenido privado.

La comprobación final de conexión desde ChatGPT requiere que el titular complete el paso de instalación y consentimiento en su propia cuenta; un desarrollador externo no puede hacerlo en su nombre.
