# Oficina de Rumbo desde ChatGPT

## Qué es y dónde se entra

La oficina operativa se utiliza desde ChatGPT, con la sesión de ChatGPT del fundador. El repositorio de trabajo es [ppovedar11-source/RUMBO](https://github.com/ppovedar11-source/RUMBO).

En este modelo no hay una segunda página web que pida una contraseña de Rumbo. ChatGPT es la interfaz de trabajo y la conexión autorizada de GitHub proporciona acceso al repositorio. La disponibilidad de las acciones depende de que la integración de GitHub esté conectada y tenga permisos para el repositorio.

**Importante:** una página alojada en Cloudflare no puede inventar un botón «Entrar con ChatGPT». El inicio de sesión web de OpenAI requiere que la aplicación esté autorizada para utilizar esa modalidad. La autenticación de una conexión MCP de GitHub desde ChatGPT tampoco equivale a habilitar el inicio de sesión de ChatGPT en una web independiente.

## Qué puede hacer el flujo de trabajo

Cuando la integración de GitHub está disponible, el agente puede:

- Inspeccionar archivos, ramas, commits, incidencias, PR y CI.
- Crear ramas y modificar archivos del repositorio.
- Preparar cambios reales y abrir Pull Requests.
- Revisar resultados de GitHub Actions y corregir fallos de código.
- Mantener documentación, pruebas y un registro de decisiones.

El agente debe seguir las reglas de [AGENTS.md](../AGENTS.md).

## Qué no debe prometer

- No es un proceso que esté ejecutándose de forma continua dentro de esta página.
- Una tarea programada de ChatGPT puede revisar y avanzar trabajo cuando se ejecute, pero no equivale a un agente 24/7 ni garantiza ejecución ininterrumpida.
- GitHub Actions ejecuta CI y despliegues configurados, pero no genera por sí mismo cambios de código con IA.
- No se debe consumir una API de pago ni desplegar un modelo remoto sin autorización y control de costes.
- El plan de ChatGPT no es una API gratuita e ilimitada para Workers o aplicaciones externas.

## Ciclo de trabajo seguro

`ChatGPT → GitHub branch → cambios de código → GitHub Actions/CI → Pull Request → revisión humana → main → despliegue`

Los cambios del agente se mantienen fuera de `main`. En este repositorio, los pushes a `main` pueden activar el despliegue de Firebase Hosting, por lo que la fusión a `main` es una acción de publicación y requiere aprobación humana.

## Cómo pedir trabajo a la oficina

En ChatGPT, con GitHub conectado, una instrucción útil es:

> Continúa Rumbo. Inspecciona primero main, los PR y las pruebas actuales. Elige la mejora de mayor valor que puedas completar con seguridad. Implementa el cambio en una rama nueva, ejecuta las pruebas reales y abre un PR. No hagas merge ni despliegues. Informa de los resultados y de cualquier bloqueo.

Para una tarea concreta, indicar el resultado esperado y los criterios de aceptación. El agente debe hacer preguntas solo cuando falte una decisión imprescindible.

## Estado de la integración de identidad

La identidad usada para entrar en ChatGPT es la cuenta de ChatGPT del usuario. La conexión de GitHub es una autorización independiente para que ChatGPT trabaje con el repositorio. No se almacena la contraseña de ChatGPT en Rumbo ni se copia a Firebase.

Una futura oficina web independiente con inicio de sesión oficial de ChatGPT queda condicionada a la disponibilidad y autorización de OpenAI para esa aplicación. No se debe publicar como operativa hasta completar OAuth oficial, pruebas de seguridad y pruebas de extremo a extremo.
