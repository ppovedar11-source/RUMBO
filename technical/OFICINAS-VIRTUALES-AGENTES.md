# Oficinas virtuales de Rumbo — diseño y hoja de ruta

**Estado:** MVP de interfaz y perfiles preparado en rama de trabajo; CI superada. No desplegado ni probado con una sesión real.
**Objetivo:** organizar el trabajo de Rumbo por departamentos con agentes de IA especializados, manteniendo control humano, aislamiento de datos y coste adicional de 0 €.

## 1. Qué vamos a construir

Una sección privada dentro de Rumbo llamada **Oficinas**. Será un espacio de trabajo para coordinar agentes especializados. Cada oficina tendrá una misión y límites explícitos, tareas y entregables, contexto documental compartido, historial de decisiones y estado.

No se crearán agentes autónomos con permisos ilimitados. En la primera versión, cada agente será un perfil especializado ejecutado por el mismo servicio de IA, con instrucciones y herramientas permitidas por rol. Esto reduce complejidad y coste sin impedir separar servicios más adelante.

## 2. Departamentos iniciales

| Oficina | Responsabilidad | Entregables |
|---|---|---|
| Dirección y coordinación | Priorizar, dividir trabajo, detectar dependencias y preparar decisiones | Plan semanal, prioridades, decisiones pendientes |
| Producto y experiencia | Flujos, funcionalidades, accesibilidad y UX | Especificaciones, criterios de aceptación, prototipos textuales |
| Ingeniería | Arquitectura, código, deuda técnica y documentación | Propuestas técnicas, cambios en rama, revisiones |
| Calidad y seguridad | Pruebas, privacidad, reglas Firebase, riesgos y regresiones | Casos de prueba, informes de riesgo, checklist de release |
| Marketing y crecimiento | Contenido, SEO, experimentos y adquisición | Calendario, copies, experimentos medibles |
| Atención e investigación | Feedback, preguntas frecuentes y necesidades de usuarios | Resúmenes anonimizados, FAQ, oportunidades |

## 3. Arquitectura compatible con la infraestructura actual

- **Interfaz:** nueva vista autenticada en docs/, integrada con Firebase Authentication y el diseño de Rumbo.
- **Identidad:** Firebase Auth. El UID se obtiene exclusivamente de la sesión verificada; nunca se acepta un UID enviado libremente por el navegador.
- **Persistencia:** Firestore bajo users/{uid}/..., respetando las reglas actuales. Las oficinas no leerán diarios, hábitos ni datos sensibles salvo que una funcionalidad futura lo justifique y el usuario lo autorice expresamente.
- **Inferencia:** reutilizar el Worker rumbo-assistant-ai y Workers AI gratuito. Cada departamento tendrá un prompt/rol versionado. No añadir OpenAI API ni servicios de pago.
- **Contexto:** documentos de producto y decisiones seleccionados explícitamente; limitar el contexto enviado al modelo y mostrar qué datos se comparten.
- **MCP:** mantenerlo separado. No es requisito para la primera versión y no se desplegará hasta completar pruebas de OAuth, aislamiento entre cuentas, revocación y límites de uso.
- **Hosting:** Firebase Hosting actual. Sin dominio propio ni cambio de plan.

## 4. Permisos y reglas de seguridad

1. Un agente solo puede actuar dentro de las capacidades asignadas a su oficina.
2. En la primera versión, los agentes pueden leer el contexto mínimo y proponer entregables; no pueden publicar, enviar campañas, borrar datos ni modificar producción.
3. Todo cambio de código se prepara en una rama y pasa CI/revisión antes de fusionarse.
4. Todo cambio de datos del usuario requiere una vista previa y confirmación explícita.
5. No introducir credenciales, tokens, contraseñas ni datos personales en prompts, logs o documentos.
6. Aplicar límites de tamaño, frecuencia y consumo por usuario. KV eventual consistency no se considerará por sí solo un límite de seguridad suficiente.
7. Añadir trazabilidad: agente, tarea, fecha, fuentes/contexto usado, resultado y aprobación humana.
8. Permitir borrar el historial de trabajo y revocar conexiones en una fase posterior, con política de retención documentada.

## 5. Modelo de datos propuesto

Esquema lógico inicial (no desplegado):
- users/{uid}/agentWorkspace/projects/{projectId}
- users/{uid}/agentWorkspace/tasks/{taskId}
- users/{uid}/agentWorkspace/runs/{runId}
- users/{uid}/agentWorkspace/decisions/{decisionId}

Cada ejecución guardará solo metadatos necesarios, estado y resultado de trabajo. Evitar guardar prompts con información personal o copias completas de documentos. Validar tamaño, tipos y campos permitidos en el Worker y en reglas Firestore.

## 6. Plan de implementación

### Fase 0 — Fundación
- [x] Definir departamentos, alcance y límites.
- [x] Elegir una arquitectura de bajo coste que reutilice el Worker de IA existente.
- [ ] Revisar reglas Firestore y diseñar reglas específicas para el espacio de trabajo.
- [ ] Definir contratos JSON versionados para tareas, ejecuciones y entregables.

### Fase 1 — MVP de oficinas
- [x] Crear una vista privada /offices.html con seis oficinas y sus responsabilidades.
- [ ] Mostrar tareas, entregables y estado por oficina.
- [x] Permitir enviar un encargo y elegir departamento.
- [x] Ejecutar un perfil allowlist con el texto del encargo y mostrar el resultado como borrador.
- [x] Guardar resultados en el documento privado users/{uid}/data/agentWorkspace.
- [ ] Añadir estados de ejecución, errores recuperables y límites de uso.

### Fase 2 — Colaboración controlada
- [ ] Coordinador que convierta objetivos en subtareas y dependencias.
- [ ] Revisión cruzada: Calidad revisa entregables de Ingeniería y Marketing.
- [ ] Bandeja de aprobaciones humanas.
- [ ] Exportación de entregables a Markdown y enlaces a GitHub.

### Fase 3 — Automatización segura
- [ ] Rate limiting robusto por UID y cliente.
- [ ] App Check y evaluación de abuso.
- [ ] Auditoría de privacidad y retención.
- [ ] Pruebas E2E con dos cuentas Firebase distintas.
- [ ] Evaluar MCP solo cuando el cliente de destino lo soporte y las pruebas estén completas.

## 7. Criterios de aceptación del MVP

- El documento se escribe bajo el UID Firebase autenticado y las reglas actuales restringen el acceso al propietario; la prueba con dos cuentas sigue pendiente.
- Sin sesión Firebase válida no se muestra ni se consulta información privada.
- El agente no puede ejecutar acciones externas ni publicar cambios.
- El usuario ve qué contenido del encargo se envía al modelo antes de pulsar «Encargar trabajo»; no hay envío automático de datos de Rumbo.
- Los resultados quedan como borradores y requieren aprobación.
- El uso permanece dentro de las cuotas gratuitas; ante cuota agotada, se informa y no se activa facturación.
- CI pasa y las pruebas de aislamiento y errores están documentadas antes de desplegar.

## 8. Decisiones pendientes que no bloquean la base

- Si las oficinas serán solo para la persona fundadora o si se habilitarán más miembros en el futuro.
- Cuánto tiempo conservar ejecuciones e historial.
- Si cada oficina tendrá una conversación continua o tareas independientes (recomendación inicial: tareas independientes con contexto documental común).
- Si los agentes podrán crear ramas/PR automáticamente en una fase posterior (nunca fusionar ni desplegar sin aprobación).