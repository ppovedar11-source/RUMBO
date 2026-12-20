# Plan de pruebas — Oficinas virtuales de Rumbo

**Estado:** preparado; las pruebas que requieren una sesión Firebase real siguen pendientes.

## Pruebas automáticas ya ejecutadas

- [x] Sintaxis JavaScript de `docs/assistant.html`.
- [x] Sintaxis JavaScript de `docs/offices.html`.
- [x] `npm audit --audit-level=high` en ambos Workers.
- [x] `wrangler types` para ambos Workers.
- [x] `tsc --noEmit` para ambos Workers.

Resultado del workflow GitHub Actions #49: ambos jobs completados correctamente para el commit `0b98d5bf7d3f1f66447ce786b4baba6744b735ab`.

## Pruebas manuales antes de publicar

### Autenticación y aislamiento

- [ ] Sin sesión: la página no muestra la zona privada ni permite enviar encargos.
- [ ] Cuenta A: puede leer y guardar sus encargos.
- [ ] Cuenta B: no puede leer ni modificar los encargos de A.
- [ ] Cerrar sesión y entrar con otra cuenta no conserva datos privados en pantalla.
- [ ] Token caducado o inválido: el Worker devuelve 401 y no consulta Firestore ni ejecuta inferencia.

### Worker y privacidad

- [ ] `Origin` distinto de `https://rummbo.web.app`: se rechaza la petición.
- [ ] Método distinto de POST/OPTIONS: se rechaza.
- [ ] Content-Type distinto de JSON: se rechaza.
- [ ] Body mayor de 8 KB: se rechaza sin procesarlo.
- [ ] Perfil desconocido en modo office: devuelve 400.
- [ ] Petición office válida: no lee tasks ni goals; solo envía al modelo el encargo y el perfil.
- [ ] Petición assistant existente: mantiene el comportamiento anterior.
- [ ] Cuota Workers AI agotada: muestra error recuperable, sin activar facturación.

### Interfaz

- [ ] Seis oficinas visibles y seleccionables en móvil y escritorio.
- [ ] Campo vacío: no realiza petición.
- [ ] Estado de carga visible y botón bloqueado durante la petición.
- [ ] Respuesta renderizada con `textContent` (sin interpretar HTML).
- [ ] Resultado guardado bajo el UID autenticado.
- [ ] Al fallar el guardado, se informa con claridad y no se muestra como guardado.
- [ ] Lista limita el historial a 30 encargos recientes.

## Procedimiento de validación real

1. Desplegar el Worker actualizado cuando la revisión de código esté aprobada.
2. Publicar la interfaz mediante el flujo de Firebase Hosting solo después de CI verde.
3. Iniciar sesión con la cuenta de prueba A y crear un encargo no sensible.
4. Confirmar que el borrador aparece al recargar.
5. Repetir con cuenta B y verificar que no ve el resultado de A.
6. Revisar logs/telemetría sin registrar tokens, prompts ni resultados privados.
7. Si alguna prueba falla, detener el rollout y revertir el cambio antes de ampliar uso.

## Límites operativos

- No introducir credenciales de prueba en el repositorio ni en prompts.
- No activar Firebase Blaze ni Cloudflare Workers Paid.
- No usar datos personales reales para probar.
- No considerar la prueba con una sola cuenta suficiente para demostrar aislamiento entre usuarios.