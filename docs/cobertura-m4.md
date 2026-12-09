# Cobertura y Auditoría QA · Módulo 4 (`api/`)

## 1. Salida de `npm run test:cov`

Ejecutado dentro de `api/` sobre PostgreSQL de pruebas (`feria_test`) sin mocks en los tests de integración:

```text
> feria-andina-api@0.1.0 test:cov
> vitest run --coverage


 RUN  v3.2.7 C:/Users/chevi/Downloads/na/ALKEMY/modulo 1/aplica/FeriaAndina/api
      Coverage enabled with v8

 ✓ src/productos/productos.test.ts (10 tests) 199ms
 ✓ src/pedidos/pedidos.test.ts (29 tests) 1093ms
   ✓ POST /pedidos > crea un pedido pendiente con 201 y calcula precioUnitario y total en servidor  387ms
 ✓ src/pedidos/pedidos.integracion.test.ts (10 tests) 2005ms
 ✓ src/pedidos/servicio.unit.test.ts (18 tests) 27ms

 Test Files  4 passed (4)
      Tests  67 passed (67)
   Start at  21:06:51
   Duration  19.47s (transform 1.44s, setup 0ms, collect 5.09s, tests 3.33s, environment 3ms, prepare 4.80s)

 % Coverage report from v8
------------------|---------|----------|---------|---------|--------------------
File              | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s  
------------------|---------|----------|---------|---------|--------------------
All files         |   78.02 |    91.61 |   95.23 |   78.02 |                    
 src              |   37.99 |       84 |   84.61 |   37.99 |                    
  app.ts          |     100 |      100 |     100 |     100 |                    
  bd.ts           |     100 |     87.5 |     100 |     100 | 26                 
  errores.ts      |     100 |    92.85 |     100 |     100 | 49                 
  servidor.ts     |       0 |        0 |       0 |       0 | 1-47               
  types.ts        |       0 |        0 |       0 |       0 | 1-95               
 src/pedidos      |   96.57 |     92.8 |     100 |   96.57 |                    
  controlador.ts  |   85.18 |    69.23 |     100 |   85.18 | ...-44,62-63,67-68 
  rutas.ts        |     100 |      100 |     100 |     100 |                    
  servicio.ts     |   97.56 |    93.05 |     100 |   97.56 | ...363-364,379-380 
  validaciones.ts |     100 |      100 |     100 |     100 |                    
 src/productos    |   97.53 |    94.11 |     100 |   97.53 |                    
  controlador.ts  |   89.47 |       75 |     100 |   89.47 | 17-18              
  rutas.ts        |     100 |      100 |     100 |     100 |                    
  servicio.ts     |     100 |      100 |     100 |     100 |                    
  validaciones.ts |     100 |      100 |     100 |     100 |                    
------------------|---------|----------|---------|---------|--------------------
```

---

## 2. Detalle de Líneas y Ramas sin Cobertura

- **`src/pedidos/servicio.ts` (97.56% sentencias/líneas · 93.05% ramas · 100% funciones):**
  - **Líneas `183-184` (rama `182`):** Guarda defensiva `if (!pedidoCreado)` tras `INSERT INTO pedidos ... RETURNING`. En ejecución normal contra PostgreSQL (o mock), `RETURNING` siempre devuelve la fila insertada.
  - **Líneas `363-364` (rama `362`) y `379-380` (rama `378`):** Guardas defensivas `if (!pedidoActualizado)` y `if (!pedidoCancelado)` tras `UPDATE pedidos ... RETURNING` sobre una fila previamente bloqueada con `FOR UPDATE`.
  - **Rama en línea `60`:** Segunda rama de `fecha instanceof Date ? fecha.toISOString() : fecha` en `formatearFechaIso` (cuando `fecha` llega como `string` en lugar de `Date`), dado que `pg` y los fixtures entregan objetos `Date`.
  - **Rama en línea `206`:** Alternativa `: ''` en `producto ? producto.nombre : ''` al mapear ítems recién insertados; nunca ocurre porque `obtenerProductosValidados` ya garantizó la existencia de cada `productoId` en el `Map`.
- **`src/pedidos/controlador.ts` (85.18% sentencias/líneas · 69.23% ramas · 100% funciones):**
  - **Líneas `24-25` (rama `23`), `43-44` (rama `42`), `62-63` (rama `61`), `67-68` (rama `66`):** Guardas defensivas que comprueban la presencia de `res.locals.datosCrearPedido`, `res.locals.pedidoId` y `res.locals.estadoActualizar` cuando el controlador se invoca tras los middlewares de `validaciones.ts`.
- **`src/productos/controlador.ts` (89.47% sentencias/líneas · 75% ramas · 100% funciones):**
  - **Líneas `17-18` (rama `16`):** Guarda defensiva sobre `res.locals.cooperativaId` y `res.locals.pagina`.
- **`src/bd.ts` (100% sentencias/líneas · 87.5% ramas · 100% funciones):**
  - **Rama en línea `26`:** Salida alternativa en bloque `try / catch / finally` cuando `catch` relanza el error siempre (`throw error`).
- **`src/errores.ts` (100% sentencias/líneas · 92.85% ramas · 100% funciones):**
  - **Rama en línea `49`:** Segundo operando de `'body' in error || errorParseo.type === 'entity.parse.failed'`, cortocircuitado porque `express.json()` incluye la propiedad `body` en `SyntaxError`.
- **`src/servidor.ts` (`1-47`) y `src/types.ts` (`1-95`):**
  - `servidor.ts` es el punto de entrada HTTP (no se levanta el puerto fijo en los tests) y `types.ts` contiene únicamente interfaces y tipos TypeScript borrados en tiempo de compilación.

---

## 3. Casos Borde Verificados (`servicio.unit.test.ts` y `pedidos.integracion.test.ts`)

### Unitarios (`api/src/pedidos/servicio.unit.test.ts` · 18 tests)
- **Límites:** `cantidad === 1`, `precio === '0.00'`, redondeo `10.005 -> 10.01` y `0`, `stock === cantidad`, `stock === cantidad - 1`, `stock === 0` con `cantidad === 1`, límite `INTEGER` superior `2147483647` válido vs `2147483648` y `0` inválidos.
- **Vacíos / nulos:** `items: []` en `calcularItemsYTotal` (`{ itemsCalculados: [], total: 0 }`).
- **Inválidos:** producto ausente en mapa (`ErrorNoEncontrado`), cooperativa o producto inactivo (`ErrorConflicto`), segundo ítem sin stock suficiente (`ErrorConflicto`).
- **Estados:** transición válida desde `'pendiente'` y rechazo (`ErrorConflicto`) desde `'confirmado'` y `'cancelado'`.

### Integración con PostgreSQL real `feria_test` (`api/src/pedidos/pedidos.integracion.test.ts` · 10 tests)
- **`POST /pedidos`:** `201 Created` (calcula total en servidor sin descontar stock), `400 Bad Request` (`cantidad: 0` sin persistir), `409 Conflict` (producto o cooperativa inactiva sin persistir). *(Nota: según `docs/api-pedidos.md`, el stock no se valida ni descuenta al crear el pedido sino al confirmar en `PATCH /pedidos/:id`.)*
- **`PATCH /pedidos/:id`:** `200 OK` en límite exacto (`stock === cantidad`, deja `stock = 0`), `409 Conflict` sin stock (`stock = cantidad - 1`), rollback atómico multi-ítem si falla el segundo ítem, `200` al cancelar sin descontar stock y `409` ante transición posterior, `409` si el producto se desactiva entre `POST` y `PATCH`, concurrencia simultánea sobre el mismo pedido (`[200, 409]`) y concurrencia entre dos pedidos distintos compitiendo por el mismo stock (`[200, 409]`).
