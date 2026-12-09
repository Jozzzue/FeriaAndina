# Feria Andina

Aplicación web para la venta online de productos artesanales andinos. El proyecto está organizado como un monorepo con:

- `api/`: backend REST en Node.js + Express + TypeScript + PostgreSQL.
- `web/`: frontend en React + TypeScript + Redux Toolkit.

## Arquitectura actual

- **Backend (`api/src`)**
  - `app.ts`: configura Express, JSON, montaje de rutas y middleware global de errores.
  - `servidor.ts`: punto de entrada; lee `PORT` (default `3000`), inicia el servidor y cierra el pool en `SIGINT/SIGTERM`.
  - `bd.ts`: pool de PostgreSQL (`DATABASE_URL`) y helper `ejecutarTransaccion`.
  - `errores.ts`: errores de dominio (`400/404/409`) y serialización uniforme `{ "error": string }`.
  - `types.ts`: tipos de dominio y DTOs en camelCase.
  - `productos/`: `GET /productos` (listado por cooperativa, paginado).
  - `pedidos/`: `POST /pedidos`, `GET /pedidos/:id`, `PATCH /pedidos/:id`.
- **Frontend (`web/src`)**
  - `catalogo/`: componentes de catálogo (`Catalogo`, `TarjetaProducto`) y slice Redux.
  - `carrito/`: lógica de cálculo de total.
  - `store.ts` / `hooks.ts` / `types.ts`: base de estado y tipos.
- **Documentación y SQL**
  - `docs/api-productos.md`, `docs/api-pedidos.md`: contratos funcionales.
  - `api/test/esquema.sql`: esquema de tablas para la base de tests.

## Requisitos previos

- **Node.js** (recomendado: versión LTS moderna; el proyecto usa módulos ESM y `node --env-file`).
- **npm** (incluido con Node.js).
- **PostgreSQL** (para ejecutar la API y los tests de integración).

> Nota: no se debe leer ni modificar archivos `.env` reales. Usá `.env.example` como plantilla.

## Configuración desde cero

### 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
cd FeriaAndina
```

### 2. Instalar dependencias

Instalá dependencias en cada paquete (API y Web):

```bash
cd api
npm install

cd ../web
npm install
```

### 3. Configurar variables de entorno

Copiá el ejemplo y ajustá valores locales (sin commitear secretos). El backend se ejecuta desde `api/` y carga `api/.env` (`npm run start` usa `--env-file=.env`).

```bash
# recomendado: crear el .env dentro de api/
cp api/.env.example api/.env
```

Opcional (si querés tener también una copia en la raíz):

```bash
cp .env.example .env
```

Variables usadas por el proyecto:

- `PORT`: puerto HTTP de la API (por defecto `3000`).
- `DATABASE_URL`: conexión PostgreSQL para desarrollo/local.
- `TEST_DATABASE_URL`: conexión PostgreSQL para tests de integración (la integración también acepta `DATABASE_URL` como fallback).
- `DATABASE_URL_TEST`: alias documentado de la URL de test (mantener el mismo valor que `TEST_DATABASE_URL`).

> Los tests de integración validan que la URL de test termine en `/feria_test` para evitar correr contra la base de desarrollo. Ajustá usuario/contraseña/host según tu instalación local de PostgreSQL.

### 4. Crear la base de datos y tablas

Creá las bases (desarrollo y test) en PostgreSQL y cargá el esquema en `feria_test` (y/o en tu base local si querés levantar la API con datos):

```bash
# ejemplo con psql
createdb feria_andina
createdb feria_test

# cargar esquema en la base de test (usar la misma conexión que TEST_DATABASE_URL)
psql -d feria_test -f api/test/esquema.sql

# opcional: cargar el mismo esquema en la base de desarrollo
psql -d feria_andina -f api/test/esquema.sql
```

Si no tenés `createdb/psql` en PATH, podés ejecutar el SQL equivalente desde el cliente PostgreSQL que uses (pgAdmin, DBeaver, etc.) apuntando a una base cuyo nombre termine en `feria_test`.

El archivo `api/test/esquema.sql` crea las tablas `cooperativas`, `productos`, `pedidos` y `detalle_pedidos`.

### 5. (Opcional) Cargar datos iniciales

El repositorio no incluye un script de seed. Podés insertar datos mínimos manualmente, por ejemplo:

```sql
INSERT INTO cooperativas (nombre, activa) VALUES ('Cooperativa Andina', true);
INSERT INTO productos (cooperativa_id, nombre, precio, stock, activo)
VALUES (1, 'Poncho de lana', 5000.00, 10, true);
```

## Levantar el proyecto

### Backend (API)

```bash
cd api
npm run build
npm run start
```

- `npm run build`: compila TypeScript a `dist/`.
- `npm run start`: ejecuta `node --env-file=.env dist/servidor.js`.
- La API queda escuchando en `http://localhost:3000` (o el `PORT` configurado).

### Frontend (Web)

El paquete `web` actualmente define scripts de test/typecheck pero **no** incluye un script de desarrollo/arranque (`dev`/`start`) ni una configuración de bundler en `package.json`. Para trabajar con el frontend hoy:

```bash
cd web
npm run typecheck
npm test
```

## Tests y chequeos

### API (`api/`)

```bash
cd api
npm run typecheck # tsc --noEmit
npm test          # vitest run (incluye integración)
```

Para correr solo los tests unitarios (sin depender de credenciales PostgreSQL locales):

```bash
cd api
npm test -- --exclude "src/pedidos/pedidos.integracion.test.ts"
```

> `npm test` completo incluye `src/pedidos/pedidos.integracion.test.ts`, que se conecta a PostgreSQL usando `TEST_DATABASE_URL` (o `DATABASE_URL`) y **requiere** que la base termine en `/feria_test`. Antes de esos tests se aplica `api/test/esquema.sql` y se truncan tablas. Si la conexión falla (credenciales/servicio), el suite de integración fallará aunque los unitarios pasen.

### Web (`web/`)

```bash
cd web
npm test          # vitest run
npm run typecheck # tsc --noEmit
```

## Endpoints disponibles (API)

- `GET /productos?cooperativaId={id}&pagina={n}`: lista productos activos de una cooperativa (20 por página).
- `POST /pedidos`: crea un pedido en estado `pendiente`.
- `GET /pedidos/:id`: consulta un pedido con su detalle.
- `PATCH /pedidos/:id`: confirma o cancela un pedido pendiente (requiere header `x-cooperativa-id`).

Ver contratos en `docs/api-productos.md`, `docs/api-pedidos.md` y `docs/openapi.yaml`.
