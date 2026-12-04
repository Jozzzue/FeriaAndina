# Especificación API de Productos · Feria Andina

## Listar productos de una cooperativa

Obtiene los productos activos de una cooperativa, ordenados por nombre y paginados de 20 en 20.

- **Método:** `GET`
- **Ruta:** `/productos`

### Query params

| Parámetro | Requerido | Descripción |
|---|---|---|
| `cooperativaId` | Sí | Entero positivo dentro del rango `INTEGER` de PostgreSQL (`1..2147483647`). |
| `pagina` | No | Entero entre `1` y `450359962737050`; por defecto `1`. El máximo mantiene el `OFFSET` dentro del rango de enteros seguros. |

Ejemplo: `GET /productos?cooperativaId=1&pagina=2`

### Respuesta exitosa (`200 OK`)

La respuesta es una lista JSON. Cada elemento contiene únicamente `id`, `nombre`, `precio` y `stock`; el precio es numérico.

```json
[
  {
    "id": 3,
    "nombre": "Chalina tejida a telar",
    "precio": 2500,
    "stock": 5
  }
]
```

La consulta excluye productos inactivos (`activo = true`) y limita cada página a 20 resultados.

### Errores

| Código HTTP | Escenario | Response JSON |
|---|---|---|
| `400 Bad Request` | `cooperativaId` ausente, no entero positivo o fuera del rango `INTEGER` | `{ "error": "cooperativaId inválido" }` |
| `400 Bad Request` | `pagina` no es entero positivo o está fuera del rango que permite calcular un `OFFSET` seguro | `{ "error": "Página inválida" }` |
| `500 Internal Server Error` | Error inesperado al consultar los productos | `{ "error": "Error interno del servidor" }` |
