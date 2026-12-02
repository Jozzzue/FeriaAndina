# Especificación API de Pedidos · Feria Andina

## Modelo de datos (MVP · PostgreSQL)

### `cooperativas`

| Columna | Tipo de dato | Claves y restricciones | Descripción |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador único de la cooperativa |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | Nombre de la cooperativa |
| `localidad` | `VARCHAR(120)` | `NULL` | Localidad o comunidad de origen |
| `activa` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Indica si la cooperativa está habilitada en el MVP |
| `creado_en` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación del registro |

### `productos`

| Columna | Tipo de dato | Claves y restricciones | Descripción |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador único del producto |
| `cooperativa_id` | `INTEGER` | `NOT NULL, FOREIGN KEY REFERENCES cooperativas(id) ON DELETE RESTRICT` | Cooperativa productora del artículo |
| `nombre` | `VARCHAR(150)` | `NOT NULL` | Nombre del producto |
| `descripcion` | `TEXT` | `NULL` | Descripción breve del producto |
| `precio` | `NUMERIC(10, 2)` | `NOT NULL CHECK (precio >= 0)` | Precio unitario vigente |
| `stock` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (stock >= 0)` | Unidades disponibles; se descuenta al confirmar el pedido |
| `activo` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Indica si el producto está disponible para la venta |
| `creado_en` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Fecha y hora de alta del producto |

### `pedidos`

| Columna | Tipo de dato | Claves y restricciones | Descripción |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador único del pedido |
| `cooperativa_id` | `INTEGER` | `NOT NULL, FOREIGN KEY REFERENCES cooperativas(id) ON DELETE RESTRICT` | Cooperativa a la que pertenece el pedido |
| `estado` | `VARCHAR(20)` | `NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmado', 'cancelado'))` | Estado del pedido; al pasar a `confirmado` se descuenta el stock |
| `total` | `NUMERIC(12, 2)` | `NOT NULL DEFAULT 0 CHECK (total >= 0)` | Monto total calculado del pedido |
| `creado_en` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación del pedido |
| `confirmado_en` | `TIMESTAMPTZ` | `NULL` | Fecha y hora de confirmación del pedido |

### `detalle_pedidos`

| Columna | Tipo de dato | Claves y restricciones | Descripción |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador único del renglón del pedido |
| `pedido_id` | `INTEGER` | `NOT NULL, FOREIGN KEY REFERENCES pedidos(id) ON DELETE CASCADE` | Pedido al que pertenece el ítem |
| `producto_id` | `INTEGER` | `NOT NULL, FOREIGN KEY REFERENCES productos(id) ON DELETE RESTRICT` | Producto incluido en el pedido |
| `cantidad` | `INTEGER` | `NOT NULL CHECK (cantidad > 0)` | Cantidad solicitada del producto |
| `precio_unitario` | `NUMERIC(10, 2)` | `NOT NULL CHECK (precio_unitario >= 0)` | Precio unitario congelado al momento del pedido |

> **Restricción de unicidad:** `UNIQUE (pedido_id, producto_id)` para evitar filas duplicadas del mismo producto dentro de un mismo pedido.

### Resumen de relaciones

- **`cooperativas` → `productos` (`1:N`):** una cooperativa ofrece varios productos; cada producto pertenece a una única cooperativa (`productos.cooperativa_id`).
- **`cooperativas` → `pedidos` (`1:N`):** una cooperativa recibe varios pedidos; cada pedido pertenece a una sola cooperativa (`pedidos.cooperativa_id`).
- **`pedidos` ↔ `productos` (`N:M` a través de `detalle_pedidos`):** un pedido puede incluir varios productos con su `cantidad` y `precio_unitario`, y un producto puede aparecer en múltiples pedidos.
- **Regla de negocio (descuento de stock):** al confirmar un pedido (`estado = 'confirmado'`), la API debe validar disponibilidad y descontar en una transacción `productos.stock = productos.stock - detalle_pedidos.cantidad` por cada ítem, respaldada por `CHECK (stock >= 0)`.

---

## Contrato REST (MVP)

### Resumen de endpoints

| Operación | Método | Ruta | Respuesta exitosa | Descripción |
|---|---|---|---|---|
| Crear pedido | `POST` | `/pedidos` | `201 Created` | Crea un pedido en estado `pendiente` con sus ítems |
| Consultar pedido | `GET` | `/pedidos/:id` | `200 OK` | Devuelve un pedido y su detalle de productos por ID |
| Cambiar estado | `PATCH` | `/pedidos/:id` | `200 OK` | Cambia el estado (`confirmado` o `cancelado`); al confirmar valida y descuenta stock |

> **Convenciones generales:**
> - Todos los JSON de request y response usan `camelCase`.
> - Todas las respuestas de error respetan el formato `{ "error": "mensaje descriptivo" }`.
> - El servidor calcula `precioUnitario` y `total` a partir de `productos.precio`.
> - Los estados `confirmado` y `cancelado` son finales en el MVP.
> - La disponibilidad de stock se valida y descuenta únicamente al confirmar el pedido.

---

### 1. Crear pedido

Crea un nuevo pedido en estado `pendiente` asociado a una única cooperativa, incluyendo uno o más productos con sus cantidades.

- **Método:** `POST`
- **Ruta:** `/pedidos`

#### Request body (ejemplo)

```json
{
  "cooperativaId": 1,
  "items": [
    {
      "productoId": 1,
      "cantidad": 2
    },
    {
      "productoId": 4,
      "cantidad": 1
    }
  ]
}
```

#### Respuesta exitosa (`201 Created`)

```json
{
  "id": 10,
  "cooperativaId": 1,
  "estado": "pendiente",
  "total": 12500,
  "creadoEn": "2026-12-02T17:15:00.000Z",
  "confirmadoEn": null,
  "items": [
    {
      "id": 1,
      "productoId": 1,
      "nombre": "Poncho de lana de llama",
      "cantidad": 2,
      "precioUnitario": 5000
    },
    {
      "id": 2,
      "productoId": 4,
      "nombre": "Chalina tejida a telar",
      "cantidad": 1,
      "precioUnitario": 2500
    }
  ]
}
```

#### Posibles errores

| Código HTTP | Escenario | Response JSON |
|---|---|---|
| `400 Bad Request` | `items` ausente o vacío | `{ "error": "El pedido no tiene productos" }` |
| `400 Bad Request` | `cantidad` no entera o `<= 0` | `{ "error": "Cantidad inválida" }` |
| `400 Bad Request` | `cooperativaId` o `productoId` inválido | `{ "error": "Datos de pedido inválidos" }` |
| `400 Bad Request` | `productoId` repetido dentro de `items` | `{ "error": "El pedido contiene productos duplicados" }` |
| `400 Bad Request` | Algún producto no pertenece a `cooperativaId` | `{ "error": "El producto no pertenece a la cooperativa indicada" }` |
| `404 Not Found` | Cooperativa inexistente | `{ "error": "Cooperativa no encontrada" }` |
| `404 Not Found` | Alguno de los productos no existe | `{ "error": "Producto no encontrado" }` |
| `409 Conflict` | Cooperativa o producto inactivo | `{ "error": "La cooperativa o alguno de los productos no está disponible" }` |

---

### 2. Consultar pedido por ID

Obtiene un pedido y el detalle de sus productos a partir de su identificador.

- **Método:** `GET`
- **Ruta:** `/pedidos/:id`
- **Request body:** no aplica.

#### Respuesta exitosa (`200 OK`)

```json
{
  "id": 10,
  "cooperativaId": 1,
  "estado": "confirmado",
  "total": 12500,
  "creadoEn": "2026-12-02T17:15:00.000Z",
  "confirmadoEn": "2026-12-02T17:20:00.000Z",
  "items": [
    {
      "id": 1,
      "productoId": 1,
      "nombre": "Poncho de lana de llama",
      "cantidad": 2,
      "precioUnitario": 5000
    },
    {
      "id": 2,
      "productoId": 4,
      "nombre": "Chalina tejida a telar",
      "cantidad": 1,
      "precioUnitario": 2500
    }
  ]
}
```

#### Posibles errores

| Código HTTP | Escenario | Response JSON |
|---|---|---|
| `400 Bad Request` | `:id` no es un entero positivo | `{ "error": "ID de pedido inválido" }` |
| `404 Not Found` | No existe un pedido con ese `id` | `{ "error": "Pedido no encontrado" }` |

---

### 3. Cambiar el estado de un pedido

Actualiza el estado de un pedido `pendiente` a `confirmado` o `cancelado`. Únicamente al pasar a `confirmado`, valida la disponibilidad de stock y descuenta las cantidades en una transacción atómica.

- **Método:** `PATCH`
- **Ruta:** `/pedidos/:id`

#### Request body (ejemplo)

```json
{
  "estado": "confirmado"
}
```

#### Respuesta exitosa (`200 OK`)

```json
{
  "id": 10,
  "cooperativaId": 1,
  "estado": "confirmado",
  "total": 12500,
  "creadoEn": "2026-12-02T17:15:00.000Z",
  "confirmadoEn": "2026-12-02T17:20:00.000Z",
  "items": [
    {
      "id": 1,
      "productoId": 1,
      "nombre": "Poncho de lana de llama",
      "cantidad": 2,
      "precioUnitario": 5000
    },
    {
      "id": 2,
      "productoId": 4,
      "nombre": "Chalina tejida a telar",
      "cantidad": 1,
      "precioUnitario": 2500
    }
  ]
}
```

#### Posibles errores

| Código HTTP | Escenario | Response JSON |
|---|---|---|
| `400 Bad Request` | `:id` no es un entero positivo | `{ "error": "ID de pedido inválido" }` |
| `400 Bad Request` | `estado` ausente o distinto de `confirmado` / `cancelado` | `{ "error": "Estado inválido" }` |
| `404 Not Found` | No existe un pedido con ese `id` | `{ "error": "Pedido no encontrado" }` |
| `409 Conflict` | El pedido ya está `confirmado` o `cancelado` | `{ "error": "El pedido no admite cambios de estado" }` |
| `409 Conflict` | Stock insuficiente al intentar confirmar | `{ "error": "Stock insuficiente para confirmar el pedido" }` |

---

## Arquitectura de carpetas (`api/src/`)

```text
api/src/
├── app.ts
├── servidor.ts
├── bd.ts
├── types.ts
├── errores.ts
└── pedidos/
    ├── rutas.ts
    ├── validaciones.ts
    ├── controlador.ts
    └── servicio.ts
```

### Responsabilidad de cada archivo

- `api/src/app.ts`: Configura la instancia de Express, el parseo JSON, el montaje de rutas de `/pedidos` y el middleware global de errores.
- `api/src/servidor.ts`: Punto de entrada que inicia el servidor HTTP escuchando en el puerto configurado.
- `api/src/bd.ts`: Administra el pool de conexiones a PostgreSQL y el helper de transacciones para operaciones atómicas.
- `api/src/types.ts`: Centraliza los tipos e interfaces TypeScript estrictos del dominio (`Cooperativa`, `Producto`, `Pedido`, `DetallePedido` y DTOs).
- `api/src/errores.ts`: Define clases de error de dominio con código HTTP y el middleware que serializa respuestas `{ error: string }`.
- `api/src/pedidos/rutas.ts`: Declara las rutas `POST /pedidos`, `GET /pedidos/:id` y `PATCH /pedidos/:id` encadenando validaciones y controlador.
- `api/src/pedidos/validaciones.ts`: Middlewares que validan formato y rangos de `params` y `body` (`cooperativaId`, `items`, `cantidad`, `estado`) antes de llegar al controlador.
- `api/src/pedidos/controlador.ts`: Extrae datos validados de `req`, invoca al servicio de pedidos y devuelve las respuestas HTTP (`200`, `201`) o delega errores.
- `api/src/pedidos/servicio.ts`: Implementa la lógica de negocio y persistencia en PostgreSQL: creación de pedidos, cálculo de totales, consulta por ID, transiciones de estado y descuento transaccional de stock al confirmar.

---

## Validaciones y manejo de errores (MVP)

> **Regla transversal:** si el cuerpo de la petición contiene JSON malformado, el middleware global de `api/src/errores.ts` responde `400 Bad Request` con `{ "error": "JSON inválido" }`. Toda respuesta de error respeta el formato `{ "error": string }`.

### 1. `POST /pedidos`

| Caso / Regla a validar | Capa (Validación / Servicio) | Código HTTP | Respuesta JSON |
|---|---|---|---|
| Body ausente o no es un objeto JSON válido | Validación | `400 Bad Request` | `{ "error": "Datos de pedido inválidos" }` |
| `cooperativaId` ausente, no entero, `<= 0` o fuera de rango `INTEGER` (`1..2147483647`) | Validación | `400 Bad Request` | `{ "error": "Datos de pedido inválidos" }` |
| `items` ausente, no es un arreglo o está vacío (`length === 0`) | Validación | `400 Bad Request` | `{ "error": "El pedido no tiene productos" }` |
| Algún elemento de `items` no es un objeto válido | Validación | `400 Bad Request` | `{ "error": "Datos de pedido inválidos" }` |
| `productoId` ausente, no entero, `<= 0` o fuera de rango `INTEGER` (`1..2147483647`) | Validación | `400 Bad Request` | `{ "error": "Datos de pedido inválidos" }` |
| `cantidad` ausente, no numérica, no entera, `<= 0` o fuera de rango `INTEGER` (`1..2147483647`) | Validación | `400 Bad Request` | `{ "error": "Cantidad inválida" }` |
| `productoId` repetido dentro de `items` | Validación | `400 Bad Request` | `{ "error": "El pedido contiene productos duplicados" }` |
| `cooperativaId` no existe en `cooperativas` | Servicio | `404 Not Found` | `{ "error": "Cooperativa no encontrada" }` |
| Alguno de los `productoId` no existe en `productos` | Servicio | `404 Not Found` | `{ "error": "Producto no encontrado" }` |
| Algún producto no pertenece a `cooperativaId` (`productos.cooperativa_id !== cooperativaId`) | Servicio | `400 Bad Request` | `{ "error": "El producto no pertenece a la cooperativa indicada" }` |
| La cooperativa (`activa = false`) o algún producto (`activo = false`) está inactivo | Servicio | `409 Conflict` | `{ "error": "La cooperativa o alguno de los productos no está disponible" }` |

### 2. `GET /pedidos/:id`

| Caso / Regla a validar | Capa (Validación / Servicio) | Código HTTP | Respuesta JSON |
|---|---|---|---|
| Parámetro de ruta `:id` no numérico, decimal, `<= 0` o fuera de rango `INTEGER` (`1..2147483647`) | Validación | `400 Bad Request` | `{ "error": "ID de pedido inválido" }` |
| No existe un pedido con el `id` indicado en `pedidos` | Servicio | `404 Not Found` | `{ "error": "Pedido no encontrado" }` |

### 3. `PATCH /pedidos/:id`

| Caso / Regla a validar | Capa (Validación / Servicio) | Código HTTP | Respuesta JSON |
|---|---|---|---|
| Parámetro de ruta `:id` no numérico, decimal, `<= 0` o fuera de rango `INTEGER` (`1..2147483647`) | Validación | `400 Bad Request` | `{ "error": "ID de pedido inválido" }` |
| Body ausente, no es objeto o campo `estado` ausente / no es string | Validación | `400 Bad Request` | `{ "error": "Estado inválido" }` |
| `estado` distinto de `'confirmado'` y `'cancelado'` (incluye `'pendiente'`) | Validación | `400 Bad Request` | `{ "error": "Estado inválido" }` |
| No existe un pedido con el `id` indicado en `pedidos` | Servicio | `404 Not Found` | `{ "error": "Pedido no encontrado" }` |
| Transición inválida: el pedido ya está en estado `'confirmado'` o `'cancelado'` | Servicio | `409 Conflict` | `{ "error": "El pedido no admite cambios de estado" }` |
| Al confirmar (`'confirmado'`): la cooperativa o algún producto fue desactivado (`activa = false` o `activo = false`) | Servicio | `409 Conflict` | `{ "error": "La cooperativa o alguno de los productos no está disponible" }` |
| Al confirmar (`'confirmado'`): `productos.stock < detalle_pedidos.cantidad` en algún ítem (verificado con bloqueo transaccional) | Servicio | `409 Conflict` | `{ "error": "Stock insuficiente para confirmar el pedido" }` |
