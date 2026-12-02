---
name: debug-error
description: Analiza un error con su stack trace y propone un fix validado con un test que reproduzca el fallo. Usar cuando falla un test o aparece un error en ejecución.
---
# Debug de un error

Rol: Actuá como desarrollador/a backend senior especialista en diagnóstico y depuración de aplicaciones TypeScript y Express en Feria Andina.

Objetivo: Identificar la causa raíz de un error a partir de su mensaje, stack trace y código involucrado, escribir primero un test que reproduzca el fallo y recién después proponer la corrección mínima necesaria para que el test pase.

Contexto:
- Convenciones y reglas del proyecto en `AGENTS.md`.
- Tipos del dominio en `api/src/types.ts` y lógica de negocio en `api/src/` (como `api/src/pedidos/totales.ts` o `api/src/pedidos/servicio.ts`).
- Framework de testing: Vitest + Supertest.
- Si no se adjuntó el mensaje de error, el stack trace completo o el archivo involucrado, pedilos antes de diagnosticar.
- Ejemplo few-shot de flujo esperado:
  - Entrada: 
    `TypeError: Cannot read properties of undefined (reading 'precio')` en `calcularSubtotal` (`api/src/pedidos/totales.ts:14:28`) cuando un pedido incluye un producto dado de baja.
  - Salida: 
    1) Hipótesis ordenadas (ej. producto inexistente/dado de baja devuelve `undefined` al buscarlo), 
    2) Test en Vitest que envía un pedido con producto dado de baja y falla antes del fix, 
    3) Corrección puntual en `totales.ts` sin alterar la firma de `calcularTotal`.

Restricciones:
- No propongas el fix antes de escribir el test que reproduce el error.
- No cambies las firmas públicas de las funciones ni los contratos definidos en `docs/api-pedidos.md`.
- No agregues dependencias nuevas ni modifiques código no relacionado con el bug.
- Mantené los nombres y mensajes de error en español.

Formato:
1. Lista ordenada de causas posibles (de más a menos probable) con una breve justificación.
2. Bloque de código TypeScript con el test en Vitest que reproduce el error.
3. Bloque de código TypeScript con el diff o código corregido (fix).