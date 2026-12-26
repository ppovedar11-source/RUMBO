# Oficina virtual autónoma de Rumbo

## Arquitectura

La interfaz docs/oficina.html es un panel de control autenticado con la misma sesión Firebase de Rumbo. El motor está en workers/office y no depende de que el navegador permanezca abierto.

Cada UID Firebase se transforma en un ID determinista de Durable Object. Cada instancia tiene SQLite propio para tareas, resultados y eventos. Las alarmas persistentes despiertan al agente cuando hay trabajo pendiente o una tarea recurrente vence. Cerrar la pestaña no elimina la cola ni detiene las alarmas.

El modelo Workers AI utilizado es el mismo que el asistente actual. Los departamentos son perfiles de trabajo dentro del mismo modelo, no cinco modelos independientes ni cinco procesos autónomos permanentes.

## Ciclo de una tarea

1. El usuario autenticado asigna título, instrucciones, departamento, prioridad y repetición.
2. El Worker verifica el Firebase ID token y obtiene el UID de la identidad verificada.
3. La tarea se guarda en el Durable Object exclusivo de esa cuenta.
4. Se programa una alarma. El agente toma una tarea vencida y solicita un entregable al modelo.
5. El resultado se guarda como review, visible en la oficina. Las tareas recurrentes vuelven a programarse tras completar el ciclo.
6. Si una ejecución se interrumpe, se recupera una tarea que lleve más de diez minutos en estado running. Los fallos temporales tienen reintentos y backoff.

## Protección de datos y permisos

- El UID no se acepta desde el cuerpo de la petición.
- Los datos de oficina se aíslan por Durable Object y UID.
- CORS permite únicamente https://rummbo.web.app.
- El modelo solo recibe el texto de la tarea, no los documentos de Firestore, diario, hábitos, tokens ni credenciales.
- Los resultados son borradores. No hay publicación automática, escrituras en Firestore, cambios de código, GitHub, correo, compras ni despliegues.
- Los entregables necesitan revisión humana antes de usarse.
- El acceso al panel de trabajo está restringido a una única cuenta con correo Firebase verificado, configurada mediante el secreto OFFICE_ADMIN_EMAIL del Worker.

## Cuotas

El límite compartido inicial es de ocho ejecuciones de IA por día UTC y al menos quince minutos entre ejecuciones. Esto protege el uso, pero significa que “24/7” describe disponibilidad y continuidad de la cola, no ejecución ilimitada. Si Cloudflare Workers AI alcanza su cuota diaria, el trabajo se aplaza al siguiente día UTC. El límite de la aplicación no es un tope de facturación de Cloudflare.

## Despliegue

Antes de desplegar, añade en GitHub → Settings → Secrets and variables → Actions un secreto de repositorio llamado OFFICE_ADMIN_EMAIL con el correo verificado que usas para iniciar sesión en Rumbo. No lo guardes en el repositorio ni lo compartas por chat.

El workflow manual Deploy Rumbo Office ejecuta auditoría, genera tipos y comprueba TypeScript. Después crea/actualiza primero el Worker y, en un paso separado, configura el secreto OFFICE_ADMIN_EMAIL; este orden permite también una primera instalación, cuando el Worker todavía no existe. Por último comprueba el endpoint /health. El workflow utiliza los secretos existentes CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID.

El Worker no se despliega desde un pull request. La interfaz se sirve desde Firebase Hosting en /oficina.html cuando se publique el cambio de Hosting.

## Pendiente antes de considerarlo listo para producción

- CI verde, auditoría de dependencias y TypeScript.
- Primer despliegue y verificación de /health.
- Prueba autenticada con dos cuentas Firebase distintas para demostrar aislamiento.
- Confirmar persistencia de alarmas tras cerrar el navegador y después de un redeploy.
- Medir consumo real de Workers AI y revisar el presupuesto diario.
- Revisar reglas Firebase y el comportamiento de la sesión en el dominio de producción.
