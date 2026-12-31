# Oficina CEO de Rumbo

## Acceso

La oficina de dirección tiene un panel web privado:

- **Oficina CEO:** https://rumbo-ceo-office.rummbo-app.workers.dev
- **Aplicación Rumbo:** https://rummbo.web.app
- **Repositorio:** https://github.com/ppovedar11-source/RUMBO
- **Propuestas de código:** https://github.com/ppovedar11-source/RUMBO/pulls
- **Ejecuciones automáticas:** https://github.com/ppovedar11-source/RUMBO/actions

El panel CEO utiliza Firebase Authentication (correo y contraseña o Google) y la API privada de Cloudflare Workers. Solo puede entrar el correo verificado configurado como propietario mediante el secreto `OFFICE_ADMIN_EMAIL`. No crees una cuenta nueva ni compartas contraseñas, tokens o códigos de acceso.

**El acceso a la oficina no es “Entrar con ChatGPT”.** La sesión de ChatGPT, la sesión Firebase y la autorización de GitHub son identidades distintas. Una web externa no debe fingir ser un cliente OAuth oficial de OpenAI.

## Departamentos y trabajo automático

La oficina dispone de seis departamentos:

1. Dirección: prioridades, decisiones y hoja de ruta.
2. Desarrollo: análisis del código real y propuestas de cambios pequeños.
3. Calidad: riesgos, pruebas y fiabilidad.
4. Marketing: marca, comunicación y crecimiento orgánico.
5. Estrategia: investigación y priorización.
6. Atención: experiencia, feedback y soporte.

El panel permite crear encargos puntuales o recurrentes, ver la actividad, consultar entregables, aprobarlos, cancelar/reintentar tareas y pausar o reanudar el servicio.

Los encargos y entregables se guardan en Durable Objects de Cloudflare, separados por UID Firebase. Las alarmas persistentes del Worker permiten ejecutar tareas programadas aunque el navegador esté cerrado. La interfaz consulta el estado de la API cada 30 segundos mientras está abierta.

## Presupuesto y límites

- Modelo configurado: GLM-4.7 Flash mediante Workers AI.
- Límite interno de la oficina: 8 ejecuciones de IA por día UTC y un intervalo mínimo de 15 minutos.
- La oficina no tiene un proveedor de pago alternativo: si se agota la cuota o el proveedor rechaza una ejecución, el trabajo se aplaza o se marca para revisión.
- El límite interno es un control de la aplicación, **no un tope de facturación de Cloudflare** ni una garantía absoluta de coste cero. La cuota incluida depende del plan y del consumo total de la cuenta. No cambies a un plan de pago ni añadas APIs comerciales para resolver un límite.

## Flujo de programación de código

El departamento de Desarrollo recibe fragmentos acotados del código público de Rumbo y puede proponer un diff de un único archivo. Un entregable de IA **no cambia el repositorio por sí solo**.

El flujo previsto es:

`Encargo → ejecución IA → entregable → aprobación del CEO → GitHub OIDC → sandbox aislado → pruebas → PR → revisión automatizada y de riesgo → merge autónomo (si cumple la política) → despliegue → verificación`

El puente programado de GitHub Actions consulta únicamente entregables de Desarrollo aprobados. Se autentica con GitHub OIDC; no utiliza un PAT guardado en el repositorio. El sandbox solo admite cambios sobre archivos de texto existentes dentro de `docs/` y `office-web/`, aplica el diff y ejecuta comprobaciones antes de abrir un pull request en borrador.

**La autorización permanente del CEO permite al agente fusionar y desplegar cambios de riesgo bajo o medio sin pedir permiso en cada ocasión**, siempre que el PR esté dentro del objetivo acordado, el diff sea limpio, todas las pruebas y protecciones pasen y exista una verificación posterior. Los cambios de alto riesgo (seguridad, autenticación, secretos, datos, migraciones destructivas, pagos, costes o infraestructura irreversible) siguen requiriendo autorización humana específica. Nunca se deben omitir las protecciones obligatorias de GitHub o del entorno. Si GitHub o el proveedor exige aprobación humana o el agente no tiene permisos, se detiene y se deja el paso preparado para que el CEO lo complete.

## Cómo usar la oficina

1. Abre la Oficina CEO e inicia sesión con la cuenta propietaria ya autorizada.
2. Entra en **Agentes IA** y asigna un encargo concreto con resultado esperado y criterios de aceptación.
3. Espera a que aparezca como **Esperando aprobación**. Revisa primero el entregable completo.
4. Aprueba solo los entregables que quieras convertir en propuestas de trabajo. Para Desarrollo, el puente programado los recogerá y el sandbox intentará crear un PR borrador si el diff cumple la política.
5. El agente revisa el PR y sus comprobaciones. Si cumple la política de publicación autónoma, puede fusionarlo y desplegarlo; si detecta un riesgo reservado o un bloqueo de permisos, te pedirá intervención.

No apruebes contenido que no hayas revisado. Una recomendación, un análisis o un diff propuesto no demuestran por sí mismos que el cambio se haya aplicado o probado.

## Límites conocidos y validación pendiente

- Los recordatorios de Rumbo se comprueban mientras la aplicación está abierta. No se garantiza una notificación push con la app cerrada.
- La estructura visual 3D y las tareas personales del dashboard se guardan en el navegador; los encargos y entregables de agentes se guardan en el backend.
- Los horarios de GitHub Actions son programados y pueden retrasarse; no garantizan ejecución ininterrumpida al segundo.
- Las pruebas automáticas del panel usan fixtures para simular Firebase y la API. No sustituyen una prueba de inicio de sesión con la cuenta real del propietario.
- Antes de declarar la oficina plenamente operativa hay que ejecutar con la cuenta real una entrega de Desarrollo aprobada y comprobar el recorrido completo hasta un PR borrador, además de verificar alarmas persistentes y aislamiento entre cuentas.

Nunca compartas secretos o credenciales para facilitar estas pruebas. Si falta una autorización, debe indicarse como bloqueo y no simularse.


## Prioridades de producto — notificaciones push (decisión 28/12/2026)

Prioridad actual: terminar y validar las notificaciones push antes de avanzar con el diseño y desarrollo de la Oficina CEO. La sincronización y recuperación de sesiones de Deep Work entre dispositivos queda después de la Oficina.

### Horas de silencio personalizadas

Decisión aprobada: cada usuario elige sus propias horas de silencio durante el onboarding, sin imponer un horario universal. Debe poder modificarlas desde Ajustes o desactivarlas. El intervalo 02:00–06:00 es solo un ejemplo.

Pendiente de implementar y validar:

- [ ] Elegir voluntariamente el horario en el onboarding, con opción de no establecerlo.
- [ ] Editarlo y desactivarlo desde Ajustes.
- [ ] Guardar preferencias por usuario y sincronizarlas entre dispositivos.
- [ ] Respetar el horario en el servidor push con la aplicación cerrada, usando la zona horaria del usuario y contemplando cambios de día y horario de verano.
- [ ] Retrasar recordatorios ordinarios hasta el fin del silencio si siguen siendo útiles; cancelar los que ya no lo sean. Las excepciones voluntarias requieren validación específica.
- [ ] Probar horarios distintos entre usuarios, intervalos que cruzan medianoche, silencio desactivado y cambios desde otro dispositivo.
- [ ] Validar en un móvil real la primera entrega automática programada y la ausencia de entregas durante el silencio.

Estado: decisión aprobada; no confundir con funcionalidad implementada ni validada. Mantener el entorno de pruebas aislado y sin modificar producción hasta autorización expresa.
