# Política de coste cero de Rumbo

## Regla del proyecto

Rumbo no debe activar nuevas suscripciones, servicios de pago, créditos prepagados, APIs de pago ni ampliaciones automáticas sin autorización expresa del CEO. Si una función supera los límites gratuitos, debe detenerse o degradarse con un aviso; nunca debe cambiar a un proveedor de pago como alternativa automática.

## IA de la oficina

- Proveedor: Cloudflare Workers AI mediante el binding `AI`.
- Modelo configurado: `@cf/zai-org/glm-4.7-flash`. Cloudflare lo incluye entre los modelos disponibles en Workers AI Free.
- Tope interno actual: 8 ejecuciones por día y un intervalo mínimo de 15 minutos.
- Salida limitada a 650 tokens por ejecución.
- Si se agota la cuota o se recibe un error de límite, la tarea se aplaza al siguiente día UTC.
- Si el modelo devuelve un error que indica que requiere facturación o un plan de pago, la ejecución se detiene y queda fallida; no se cambia a otro modelo.
- Los agentes de la oficina solo redactan entregables. No tienen herramientas para publicar, enviar mensajes, modificar GitHub ni hacer compras.

Cloudflare publica una asignación gratuita de 10.000 Neurons al día para Workers AI. En Workers Free, las operaciones adicionales fallan al agotarse la cuota; en Workers Paid, el uso que supere la asignación gratuita se factura. Fuente: [precios oficiales de Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/).

## Infraestructura

La oficina usa Workers y Durable Objects con almacenamiento SQLite. Cloudflare ofrece límites gratuitos diarios para estas funciones; en el plan Free, las operaciones que superan los límites fallan. En el plan Paid, el uso por encima de las asignaciones incluidas puede facturarse. Fuente: [precios oficiales de Workers](https://developers.cloudflare.com/workers/platform/pricing/) y [precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

La app principal también utiliza Firebase. Para mantener coste cero, el proyecto debe permanecer en el plan Spark y respetar sus límites. No se debe cambiar a Blaze ni habilitar facturación por uso sin permiso expreso.

## Comprobaciones necesarias en la cuenta del propietario

La conexión actual de Cloudflare no tiene permiso de lectura de facturación, por lo que no se ha podido confirmar desde la API si la cuenta está en Workers Free o Workers Paid. Antes de declarar coste cero verificado, el propietario debe revisar:

1. Cloudflare Dashboard → Billing / Plans: Workers debe permanecer en Free.
2. Cloudflare Dashboard → Workers & Pages → Workers AI: revisar consumo de Neurons.
3. Firebase Console → Usage and billing: confirmar plan Spark.
4. No activar AI Gateway credits, Workers Paid, Firebase Blaze ni servicios de terceros de pago.

## Política de cambios

Cualquier PR que introduzca un nuevo proveedor, API externa, almacenamiento adicional o servicio con posible coste debe:
- indicar el plan gratuito y sus límites;
- incluir un comportamiento de parada al agotar cuota;
- no introducir fallback de pago;
- solicitar aprobación antes de activar cualquier facturación.


## Ciclo autónomo de departamentos

La oficina inicia automáticamente un primer ciclo de trabajo para los seis departamentos al abrir el panel autenticado. Las tareas iniciales se escalonan con el intervalo mínimo global de 15 minutos para respetar el presupuesto compartido de IA. Cada departamento prepara un entregable y lo deja en revisión. Cuando el CEO aprueba un entregable, esa tarea queda programada para repetirse al día siguiente; la aprobación no publica ni despliega cambios.

Este ciclo permite que la oficina trabaje en segundo plano mediante alarmas de Durable Objects, aunque el navegador esté cerrado, sujeto a las cuotas gratuitas y a la disponibilidad del proveedor. No equivale a inferencia ilimitada ni a desarrollo de código autónomo: los agentes siguen sin acceso de escritura al repositorio, ejecución de comandos o publicación de cambios. El siguiente hito de autonomía técnica requiere un ejecutor aislado y permisos de GitHub mínimos, con Pull Requests y pruebas como salida y sin acceso directo a producción.
