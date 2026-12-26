# Oficina privada del CEO

La oficina es un producto interno independiente, no una sección de la aplicación de consumo.

## Separación

- La aplicación pública no debe enlazar a la oficina.
- El frontend de oficina debe publicarse en un origen distinto, por ejemplo un Worker con assets estáticos.
- El acceso debe usar autenticación administrativa explícita, sin restaurar la sesión de Rumbo ni compartir almacenamiento del navegador.
- El Worker de operaciones debe aceptar únicamente el origen administrativo configurado y validar identidad en cada solicitud.
- El acceso debe limitarse al administrador autorizado; no usar la cuenta Firebase de un usuario final como autorización de empresa.
- No migrar ni borrar datos existentes sin confirmar el destino administrativo.

## Estado

El enlace público se retiró en esta rama. El frontend, la autenticación administrativa y el despliegue independiente siguen pendientes. No se debe publicar esta rama como solución completa hasta comprobar acceso autorizado, rechazo de usuarios ordinarios y ausencia de sesión compartida.

## Release gate

1. Configurar origen administrativo independiente.
2. Servir frontend privado desde ese origen.
3. Configurar identidad administrativa separada y acceso explícito.
4. Verificar aislamiento y acceso con dos identidades de prueba.
5. Validar que la app pública no muestra enlaces ni restaura sesiones de oficina.
6. Activar la oficina y comprobar una ejecución autenticada antes de anunciarla como operativa.
