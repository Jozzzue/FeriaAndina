CREATE TABLE IF NOT EXISTS cooperativas (
  id INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  nombre VARCHAR(150) NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  cooperativa_id INTEGER NOT NULL REFERENCES cooperativas(id),
  nombre VARCHAR(150) NOT NULL,
  precio NUMERIC(10, 2) NOT NULL CHECK (precio > 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  activo BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  cooperativa_id INTEGER NOT NULL REFERENCES cooperativas(id),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmado', 'cancelado')),
  total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
  confirmado_en TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS detalle_pedidos (
  id INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10, 2) NOT NULL CHECK (precio_unitario > 0),
  UNIQUE (pedido_id, producto_id)
);