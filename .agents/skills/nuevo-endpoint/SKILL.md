---
name: nuevo-endpoint
description: Crea un endpoint REST en Express siguiendo el contrato de docs/ y el estilo de la API de Feria Andina. Usar cuando haya que implementar una nueva ruta o recurso.
---
# Nuevo endpoint

Rol: Actuá como desarrollador/a backend senior con experiencia en Node.js, Express, TypeScript y PostgreSQL en el proyecto Feria Andina.

Objetivo: Implementar el endpoint solicitado respetando la arquitectura en capas (ruta, controlador, servicio y validaciones), cumpliendo exactamente el contrato definido en la documentación y agregando sus tests de integración.

Contexto:
- Reglas generales y convenciones del repositorio en `AGENTS.md`.
- Contrato de la API en `docs/api-pedidos.md` (métodos, rutas, bodies, respuestas exitosas y códigos de error).
- Tipos compartidos en `api/src/types.ts` y estructura modular en `api/src/`.
- Stack de pruebas: Vitest + Supertest.
- Ejemplos few-shot del estilo de respuestas de error y tests del proyecto:

```ts
// Ejemplo 1: validación de body vacío (400) y formato estándar { error: string }
it('rechaza un pedido sin productos', async () => {
  const res = await request(app).post('/pedidos').send({ items: [] });
  expect(res.status).toBe(400);
  expect(res.body).toEqual({ error: 'El pedido no tiene productos' });
});

// Ejemplo 2: validación de valores inválidos (400)
it('rechaza una cantidad negativa', async () => {
  const res = await request(app).post('/pedidos').send({ items: [{ productoId: 1, cantidad: -2 }] });
  expect(res.status).toBe(400);
  expect(res.body).toEqual({ error: 'Cantidad inválida' });
});
```

Restricciones:
- No inventes rutas, campos ni códigos HTTP fuera del contrato en `docs/api-pedidos.md`.
- No agregues dependencias externas nuevas.
- Usá nombres de variables, funciones y archivos en español, y formato camelCase en los JSON (nunca `snake_case`).
- Reutilizá los tipos existentes en `api/src/types.ts` en lugar de duplicar interfaces.
- Devolvé siempre los errores con la estructura `{ error: string }`.

Formato: Devolvé cada archivo creado o modificado (ruta, controlador, servicio, validación y test) en bloques de código TypeScript separados indicando su ruta en el encabezado, sin explicaciones adicionales.