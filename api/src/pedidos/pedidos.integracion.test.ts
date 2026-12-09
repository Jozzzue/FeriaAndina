import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PedidoRespuestaDTO } from '../types.js';

try {
  process.loadEnvFile(); // carga api/.env (en CI no existe y se ignora)
} catch {
  /* sin .env */
}


const URL_TEST =
  process.env.TEST_DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5432/feria_test';

// Protección: nunca correr contra la base de desarrollo.
if (!URL_TEST.endsWith('/feria_test')) {
  throw new Error('Los tests de integración solo pueden usar la base feria_test');
}
process.env.DATABASE_URL = URL_TEST;

// Import dinámico: bd.ts lee DATABASE_URL al cargarse.
const { app } = await import('../app.js');
const { pool, cerrarPool } = await import('../bd.js');

async function stockDe(productoId: number): Promise<number> {
  const r = await pool.query<{ stock: number }>(
    'SELECT stock FROM productos WHERE id = $1',
    [productoId],
  );
  const fila = r.rows[0];
  if (!fila) {
    throw new Error(`Producto ${productoId} no encontrado en prueba`);
  }
  return fila.stock;
}

async function contarPedidos(): Promise<number> {
  const r = await pool.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM pedidos');
  const fila = r.rows[0];
  if (!fila) {
    throw new Error('No se pudo contar pedidos en prueba');
  }
  return fila.n;
}

async function crearPedidoApi(
  items: Array<{ productoId: number; cantidad: number }>,
): Promise<number> {
  const res = await request(app).post('/pedidos').send({ cooperativaId: 1, items });
  expect(res.status).toBe(201);
  const cuerpo = res.body as PedidoRespuestaDTO;
  return cuerpo.id;
}

beforeAll(async () => {
  const esquema = readFileSync(
    new URL('../../test/esquema.sql', import.meta.url),
    'utf8',
  );
  await pool.query(esquema);
});

beforeEach(async () => {
  await pool.query(
    'TRUNCATE detalle_pedidos, pedidos, productos, cooperativas RESTART IDENTITY CASCADE',
  );
  await pool.query(
    `INSERT INTO cooperativas (nombre, activa) VALUES ('Activa', true), ('Inactiva', false)`,
  );
  await pool.query(
    `INSERT INTO productos (cooperativa_id, nombre, precio, stock, activo) VALUES
      (1, 'Poncho', 45000.00, 5, true),
      (1, 'Aguayo', 18000.00, 3, true),
      (1, 'Manta inactiva', 9000.00, 2, false),
      (2, 'Producto de coop inactiva', 1000.00, 4, true)`,
  );
});

afterAll(async () => {
  await cerrarPool();
});

describe('POST /pedidos (base real)', () => {
  it('201: crea el pedido pendiente, calcula el total en servidor y no toca el stock', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 2, cantidad: 1 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('pendiente');
    expect(res.body.total).toBe(108000);
    expect(res.body.items).toHaveLength(2);
    expect(await stockDe(1)).toBe(5);
  });

  it('400: cantidad 0 es inválida y no persiste nada', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({ cooperativaId: 1, items: [{ productoId: 1, cantidad: 0 }] });

    expect(res.status).toBe(400);
    expect(await contarPedidos()).toBe(0);
  });

  it('409: producto inactivo o cooperativa inactiva, sin persistir nada', async () => {
    const inactivo = await request(app)
      .post('/pedidos')
      .send({ cooperativaId: 1, items: [{ productoId: 3, cantidad: 1 }] });
    expect(inactivo.status).toBe(409);

    const coopInactiva = await request(app)
      .post('/pedidos')
      .send({ cooperativaId: 2, items: [{ productoId: 4, cantidad: 1 }] });
    expect(coopInactiva.status).toBe(409);

    expect(await contarPedidos()).toBe(0);
  });
});

describe('PATCH /pedidos/:id (stock, base real)', () => {
  it('límite exacto: stock === cantidad confirma y deja el stock en 0', async () => {
    const id = await crearPedidoApi([{ productoId: 2, cantidad: 3 }]);
    const res = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(200);
    expect(await stockDe(2)).toBe(0);
  });

  it('409 sin stock: stock = cantidad - 1 rechaza y no descuenta', async () => {
    const id = await crearPedidoApi([{ productoId: 2, cantidad: 3 }]);
    await pool.query('UPDATE productos SET stock = 2 WHERE id = 2');

    const res = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(409);
    expect(await stockDe(2)).toBe(2);
  });

  it('atomicidad: si el 2.º ítem no alcanza, el 1.º tampoco se descuenta', async () => {
    const id = await crearPedidoApi([
      { productoId: 1, cantidad: 2 },
      { productoId: 2, cantidad: 3 },
    ]);
    await pool.query('UPDATE productos SET stock = 2 WHERE id = 2');

    const res = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(409);
    expect(await stockDe(1)).toBe(5);
  });

  it('concurrencia: dos confirmaciones simultáneas, una gana y la otra recibe 409', async () => {
    const id = await crearPedidoApi([{ productoId: 1, cantidad: 2 }]);

    const [a, b] = await Promise.all([
      request(app).patch(`/pedidos/${id}`).set('x-cooperativa-id', '1').send({ estado: 'confirmado' }),
      request(app).patch(`/pedidos/${id}`).set('x-cooperativa-id', '1').send({ estado: 'confirmado' }),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await stockDe(1)).toBe(3);
  });

  it('concurrencia entre pedidos distintos: solo uno confirma el stock compartido y el otro recibe 409', async () => {
    const idA = await crearPedidoApi([{ productoId: 2, cantidad: 2 }]);
    const idB = await crearPedidoApi([{ productoId: 2, cantidad: 2 }]);

    const [a, b] = await Promise.all([
      request(app).patch(`/pedidos/${idA}`).set('x-cooperativa-id', '1').send({ estado: 'confirmado' }),
      request(app).patch(`/pedidos/${idB}`).set('x-cooperativa-id', '1').send({ estado: 'confirmado' }),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await stockDe(2)).toBe(1);
  });

  it('estado final: cancelar deja el stock intacto y bloquea futuras transiciones con 409', async () => {
    const id = await crearPedidoApi([{ productoId: 1, cantidad: 2 }]);

    const cancelacion = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'cancelado' });
    expect(cancelacion.status).toBe(200);
    expect((cancelacion.body as PedidoRespuestaDTO).estado).toBe('cancelado');
    expect(await stockDe(1)).toBe(5);

    const reintento = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(reintento.status).toBe(409);
    expect(await stockDe(1)).toBe(5);
  });

  it('409 al confirmar si el producto fue desactivado después de crear el pedido', async () => {
    const id = await crearPedidoApi([{ productoId: 1, cantidad: 1 }]);
    await pool.query('UPDATE productos SET activo = false WHERE id = 1');

    const res = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });
    expect(res.status).toBe(409);
    expect(await stockDe(1)).toBe(5);
  });

  it('devuelve 404 cuando una cooperativa intenta modificar un pedido de otra cooperativa', async () => {
    const id = await crearPedidoApi([{ productoId: 1, cantidad: 1 }]);

    const res = await request(app)
      .patch(`/pedidos/${id}`)
      .set('x-cooperativa-id', '2')
      .send({ estado: 'cancelado' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Pedido no encontrado' });
  });
});