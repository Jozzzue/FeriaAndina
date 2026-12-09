import type { PoolClient, QueryResult } from 'pg';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface CooperativaMock {
  id: number;
  activa: boolean;
}

interface ProductoMock {
  id: number;
  cooperativa_id: number;
  nombre: string;
  precio: string;
  stock: number;
  activo: boolean;
}

interface PedidoMock {
  id: number;
  cooperativa_id: number;
  estado: 'pendiente' | 'confirmado' | 'cancelado';
  total: string;
  creado_en: Date;
  confirmado_en: Date | null;
}

interface DetallePedidoMock {
  id: number;
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: string;
}

const estadoBdMock = {
  cooperativas: [] as CooperativaMock[],
  productos: [] as ProductoMock[],
  pedidos: [] as PedidoMock[],
  detalles: [] as DetallePedidoMock[],
  ultimoPedidoId: 0,
  ultimoDetalleId: 0,
};

function crearResultadoMock<T extends object>(filas: T[]): QueryResult<T> {
  return {
    rows: filas,
    command: 'SELECT',
    rowCount: filas.length,
    oid: 0,
    fields: [],
  };
}

const clienteMock = {
  async query<T extends object>(
    sql: string,
    parametros: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    if (sql.includes('FROM cooperativas')) {
      const cooperativaId = Number(parametros[0]);
      const encontrada = estadoBdMock.cooperativas.filter(
        (cooperativa) => cooperativa.id === cooperativaId,
      );
      return crearResultadoMock(encontrada as unknown as T[]);
    }

    if (sql.includes('FROM productos')) {
      const ids = Array.isArray(parametros[0])
        ? (parametros[0] as number[])
        : [];
      const encontrados = estadoBdMock.productos.filter((producto) =>
        ids.includes(producto.id),
      );
      return crearResultadoMock(encontrados as unknown as T[]);
    }

    if (sql.includes('INSERT INTO pedidos')) {
      estadoBdMock.ultimoPedidoId += 1;
      const cooperativaId = Number(parametros[0]);
      const total = Number(parametros[1]);
      const fila: PedidoMock = {
        id: estadoBdMock.ultimoPedidoId,
        cooperativa_id: cooperativaId,
        estado: 'pendiente',
        total: total.toFixed(2),
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      };
      estadoBdMock.pedidos.push(fila);
      return crearResultadoMock([fila] as unknown as T[]);
    }

    if (sql.includes('INSERT INTO detalle_pedidos')) {
      const pedidoId = Number(parametros[0]);
      const idsProductos = (parametros[1] as number[]) ?? [];
      const cantidades = (parametros[2] as number[]) ?? [];
      const precios = (parametros[3] as number[]) ?? [];

      const filas = idsProductos.map((productoId, indice) => {
        estadoBdMock.ultimoDetalleId += 1;
        const detalle: DetallePedidoMock = {
          id: estadoBdMock.ultimoDetalleId,
          pedido_id: pedidoId,
          producto_id: productoId,
          cantidad: cantidades[indice] ?? 0,
          precio_unitario: (precios[indice] ?? 0).toFixed(2),
        };
        estadoBdMock.detalles.push(detalle);
        return {
          id: detalle.id,
          producto_id: detalle.producto_id,
          cantidad: detalle.cantidad,
          precio_unitario: detalle.precio_unitario,
        };
      });

      return crearResultadoMock(filas as unknown as T[]);
    }

    if (sql.includes('UPDATE productos')) {
      const idsProductos = (parametros[0] as number[]) ?? [];
      const cantidades = (parametros[1] as number[]) ?? [];

      idsProductos.forEach((productoId, indice) => {
        const producto = estadoBdMock.productos.find(
          (item) => item.id === productoId,
        );
        if (producto) {
          producto.stock -= cantidades[indice] ?? 0;
        }
      });

      return crearResultadoMock([]);
    }

    if (sql.includes('UPDATE pedidos')) {
      const pedidoId = Number(parametros[0]);
      const pedido = estadoBdMock.pedidos.find((item) => item.id === pedidoId);
      if (!pedido) {
        return crearResultadoMock([]);
      }

      if (sql.includes("estado = 'confirmado'")) {
        pedido.estado = 'confirmado';
        pedido.confirmado_en = new Date('2026-12-02T17:20:00.000Z');
      } else if (sql.includes("estado = 'cancelado'")) {
        pedido.estado = 'cancelado';
      }

      return crearResultadoMock([pedido] as unknown as T[]);
    }

    if (sql.includes('FROM pedidos')) {
      const pedidoId = Number(parametros[0]);
      const encontrados = estadoBdMock.pedidos.filter(
        (pedido) => pedido.id === pedidoId,
      );
      return crearResultadoMock(encontrados as unknown as T[]);
    }

    if (sql.includes('FROM detalle_pedidos')) {
      const pedidoId = Number(parametros[0]);
      const filas = estadoBdMock.detalles
        .filter((detalle) => detalle.pedido_id === pedidoId)
        .sort((a, b) => a.id - b.id)
        .map((detalle) => {
          const producto = estadoBdMock.productos.find(
            (item) => item.id === detalle.producto_id,
          );
          return {
            id: detalle.id,
            producto_id: detalle.producto_id,
            nombre: producto?.nombre ?? '',
            cantidad: detalle.cantidad,
            precio_unitario: detalle.precio_unitario,
          };
        });
      return crearResultadoMock(filas as unknown as T[]);
    }

    throw new Error(`Consulta SQL no contemplada en el mock: ${sql}`);
  },
};

vi.mock('../bd.js', () => ({
  pool: {
    query: <T extends object>(
      sql: string,
      parametros?: readonly unknown[],
    ): Promise<QueryResult<T>> => clienteMock.query<T>(sql, parametros),
  },
  ejecutarTransaccion: async <T>(
    operacion: (cliente: PoolClient) => Promise<T>,
  ): Promise<T> => operacion(clienteMock as unknown as PoolClient),
}));

import { app } from '../app.js';

describe('POST /pedidos', () => {
  beforeEach(() => {
    estadoBdMock.cooperativas = [
      { id: 1, activa: true },
      { id: 2, activa: false },
    ];
    estadoBdMock.productos = [
      {
        id: 1,
        cooperativa_id: 1,
        nombre: 'Poncho de lana de llama',
        precio: '5000.00',
        stock: 10,
        activo: true,
      },
      {
        id: 4,
        cooperativa_id: 1,
        nombre: 'Chalina tejida a telar',
        precio: '2500.00',
        stock: 5,
        activo: true,
      },
      {
        id: 5,
        cooperativa_id: 1,
        nombre: 'Manta inactiva',
        precio: '3000.00',
        stock: 4,
        activo: false,
      },
      {
        id: 9,
        cooperativa_id: 2,
        nombre: 'Aguayo de otra cooperativa',
        precio: '4200.00',
        stock: 8,
        activo: true,
      },
    ];
    estadoBdMock.pedidos = [
      {
        id: 10,
        cooperativa_id: 1,
        estado: 'confirmado',
        total: '12500.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: new Date('2026-12-02T17:20:00.000Z'),
      },
    ];
    estadoBdMock.detalles = [
      {
        id: 100,
        pedido_id: 10,
        producto_id: 1,
        cantidad: 2,
        precio_unitario: '5000.00',
      },
      {
        id: 101,
        pedido_id: 10,
        producto_id: 4,
        cantidad: 1,
        precio_unitario: '2500.00',
      },
    ];
    estadoBdMock.ultimoPedidoId = 0;
    estadoBdMock.ultimoDetalleId = 0;
  });

  it('crea un pedido pendiente con 201 y calcula precioUnitario y total en servidor', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 4, cantidad: 1 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 1,
      cooperativaId: 1,
      estado: 'pendiente',
      total: 12500,
      creadoEn: '2026-12-02T17:15:00.000Z',
      confirmadoEn: null,
      items: [
        {
          id: 1,
          productoId: 1,
          nombre: 'Poncho de lana de llama',
          cantidad: 2,
          precioUnitario: 5000,
        },
        {
          id: 2,
          productoId: 4,
          nombre: 'Chalina tejida a telar',
          cantidad: 1,
          precioUnitario: 2500,
        },
      ],
    });
  });

  it('rechaza JSON malformado con 400 y mensaje estándar', async () => {
    const res = await request(app)
      .post('/pedidos')
      .set('Content-Type', 'application/json')
      .send('{"cooperativaId": 1,');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'JSON inválido' });
  });

  it('rechaza un body que no es objeto JSON', async () => {
    const res = await request(app).post('/pedidos').send([]);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Datos de pedido inválidos' });
  });

  it('rechaza cooperativaId ausente, no entero o fuera de rango INTEGER', async () => {
    for (const cooperativaId of [undefined, 0, -1, 1.5, '1', 2147483648]) {
      const res = await request(app)
        .post('/pedidos')
        .send({
          cooperativaId,
          items: [{ productoId: 1, cantidad: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Datos de pedido inválidos' });
    }
  });

  it('rechaza un pedido sin productos cuando items falta, no es arreglo o está vacío', async () => {
    for (const items of [undefined, null, 'items', []]) {
      const res = await request(app).post('/pedidos').send({
        cooperativaId: 1,
        items,
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'El pedido no tiene productos' });
    }
  });

  it('rechaza elementos de items que no son objetos válidos', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [null],
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Datos de pedido inválidos' });
  });

  it('rechaza productoId inválido o fuera de rango INTEGER', async () => {
    for (const productoId of [undefined, 0, -3, 1.2, '1', 2147483648]) {
      const res = await request(app)
        .post('/pedidos')
        .send({
          cooperativaId: 1,
          items: [{ productoId, cantidad: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Datos de pedido inválidos' });
    }
  });

  it('rechaza cantidad ausente, no entera, <= 0 o fuera de rango INTEGER', async () => {
    for (const cantidad of [undefined, '2', 1.5, 0, -2, 2147483648]) {
      const res = await request(app)
        .post('/pedidos')
        .send({
          cooperativaId: 1,
          items: [{ productoId: 1, cantidad }],
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Cantidad inválida' });
    }
  });

  it('rechaza productos duplicados dentro de items', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 1, cantidad: 2 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'El pedido contiene productos duplicados' });
  });

  it('devuelve 404 si la cooperativa no existe', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 999,
        items: [{ productoId: 1, cantidad: 1 }],
      });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Cooperativa no encontrada' });
  });

  it('devuelve 404 si alguno de los productos no existe', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 1 },
          { productoId: 999, cantidad: 1 },
        ],
      });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Producto no encontrado' });
  });

  it('devuelve 400 si algún producto no pertenece a la cooperativa indicada', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [{ productoId: 9, cantidad: 1 }],
      });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'El producto no pertenece a la cooperativa indicada',
    });
  });

  it('devuelve 409 si la cooperativa está inactiva', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 2,
        items: [{ productoId: 9, cantidad: 1 }],
      });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'La cooperativa o alguno de los productos no está disponible',
    });
  });

  it('devuelve 409 si alguno de los productos está inactivo', async () => {
    const res = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [{ productoId: 5, cantidad: 1 }],
      });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'La cooperativa o alguno de los productos no está disponible',
    });
  });
});

describe('GET /pedidos/:id', () => {
  beforeEach(() => {
    estadoBdMock.cooperativas = [
      { id: 1, activa: true },
      { id: 2, activa: false },
    ];
    estadoBdMock.productos = [
      {
        id: 1,
        cooperativa_id: 1,
        nombre: 'Poncho de lana de llama',
        precio: '5000.00',
        stock: 10,
        activo: true,
      },
      {
        id: 4,
        cooperativa_id: 1,
        nombre: 'Chalina tejida a telar',
        precio: '2500.00',
        stock: 5,
        activo: true,
      },
    ];
    estadoBdMock.pedidos = [
      {
        id: 10,
        cooperativa_id: 1,
        estado: 'confirmado',
        total: '12500.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: new Date('2026-12-02T17:20:00.000Z'),
      },
    ];
    estadoBdMock.detalles = [
      {
        id: 1,
        pedido_id: 10,
        producto_id: 1,
        cantidad: 2,
        precio_unitario: '5000.00',
      },
      {
        id: 2,
        pedido_id: 10,
        producto_id: 4,
        cantidad: 1,
        precio_unitario: '2500.00',
      },
    ];
    estadoBdMock.ultimoPedidoId = 0;
    estadoBdMock.ultimoDetalleId = 0;
  });

  it('devuelve 200 OK con el pedido y su detalle en camelCase', async () => {
    const res = await request(app).get('/pedidos/10');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 10,
      cooperativaId: 1,
      estado: 'confirmado',
      total: 12500,
      creadoEn: '2026-12-02T17:15:00.000Z',
      confirmadoEn: '2026-12-02T17:20:00.000Z',
      items: [
        {
          id: 1,
          productoId: 1,
          nombre: 'Poncho de lana de llama',
          cantidad: 2,
          precioUnitario: 5000,
        },
        {
          id: 2,
          productoId: 4,
          nombre: 'Chalina tejida a telar',
          cantidad: 1,
          precioUnitario: 2500,
        },
      ],
    });
  });

  it('devuelve 200 OK al consultar un pedido recién creado con confirmadoEn null', async () => {
    const creado = await request(app)
      .post('/pedidos')
      .send({
        cooperativaId: 1,
        items: [{ productoId: 4, cantidad: 2 }],
      });
    expect(creado.status).toBe(201);

    const res = await request(app).get('/pedidos/1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1,
      cooperativaId: 1,
      estado: 'pendiente',
      total: 5000,
      creadoEn: '2026-12-02T17:15:00.000Z',
      confirmadoEn: null,
      items: [
        {
          id: 1,
          productoId: 4,
          nombre: 'Chalina tejida a telar',
          cantidad: 2,
          precioUnitario: 2500,
        },
      ],
    });
  });

  it('devuelve 400 Bad Request si :id no es un entero positivo en rango INTEGER', async () => {
    for (const idInvalido of ['abc', '1.5', '0', '-1', '1e2', '2147483648']) {
      const res = await request(app).get(`/pedidos/${idInvalido}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'ID de pedido inválido' });
    }
  });

  it('devuelve 404 Not Found si no existe un pedido con ese id', async () => {
    const res = await request(app).get('/pedidos/999');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Pedido no encontrado' });
  });
});

describe('PATCH /pedidos/:id', () => {
  beforeEach(() => {
    estadoBdMock.cooperativas = [
      { id: 1, activa: true },
      { id: 2, activa: false },
    ];
    estadoBdMock.productos = [
      {
        id: 1,
        cooperativa_id: 1,
        nombre: 'Poncho de lana de llama',
        precio: '5000.00',
        stock: 5,
        activo: true,
      },
      {
        id: 4,
        cooperativa_id: 1,
        nombre: 'Chalina tejida a telar',
        precio: '2500.00',
        stock: 1,
        activo: true,
      },
      {
        id: 5,
        cooperativa_id: 1,
        nombre: 'Manta inactiva',
        precio: '3000.00',
        stock: 10,
        activo: false,
      },
      {
        id: 9,
        cooperativa_id: 2,
        nombre: 'Aguayo cooperativa inactiva',
        precio: '4200.00',
        stock: 10,
        activo: true,
      },
    ];
    estadoBdMock.pedidos = [
      {
        id: 10,
        cooperativa_id: 1,
        estado: 'pendiente',
        total: '12500.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      },
      {
        id: 11,
        cooperativa_id: 1,
        estado: 'confirmado',
        total: '5000.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: new Date('2026-12-02T17:20:00.000Z'),
      },
      {
        id: 12,
        cooperativa_id: 1,
        estado: 'cancelado',
        total: '5000.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      },
      {
        id: 13,
        cooperativa_id: 2,
        estado: 'pendiente',
        total: '4200.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      },
      {
        id: 14,
        cooperativa_id: 1,
        estado: 'pendiente',
        total: '3000.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      },
      {
        id: 15,
        cooperativa_id: 1,
        estado: 'pendiente',
        total: '15000.00',
        creado_en: new Date('2026-12-02T17:15:00.000Z'),
        confirmado_en: null,
      },
    ];
    estadoBdMock.detalles = [
      {
        id: 1,
        pedido_id: 10,
        producto_id: 1,
        cantidad: 2,
        precio_unitario: '5000.00',
      },
      {
        id: 2,
        pedido_id: 10,
        producto_id: 4,
        cantidad: 1,
        precio_unitario: '2500.00',
      },
      {
        id: 3,
        pedido_id: 11,
        producto_id: 1,
        cantidad: 1,
        precio_unitario: '5000.00',
      },
      {
        id: 4,
        pedido_id: 12,
        producto_id: 1,
        cantidad: 1,
        precio_unitario: '5000.00',
      },
      {
        id: 5,
        pedido_id: 13,
        producto_id: 9,
        cantidad: 1,
        precio_unitario: '4200.00',
      },
      {
        id: 6,
        pedido_id: 14,
        producto_id: 5,
        cantidad: 1,
        precio_unitario: '3000.00',
      },
      {
        id: 7,
        pedido_id: 15,
        producto_id: 1,
        cantidad: 2,
        precio_unitario: '5000.00',
      },
      {
        id: 8,
        pedido_id: 15,
        producto_id: 4,
        cantidad: 2,
        precio_unitario: '2500.00',
      },
    ];
    estadoBdMock.ultimoPedidoId = 0;
    estadoBdMock.ultimoDetalleId = 0;
  });

  it('confirma un pedido pendiente con 200 OK, registra confirmadoEn y descuenta stock', async () => {
    const res = await request(app)
      .patch('/pedidos/10')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 10,
      cooperativaId: 1,
      estado: 'confirmado',
      total: 12500,
      creadoEn: '2026-12-02T17:15:00.000Z',
      confirmadoEn: '2026-12-02T17:20:00.000Z',
      items: [
        {
          id: 1,
          productoId: 1,
          nombre: 'Poncho de lana de llama',
          cantidad: 2,
          precioUnitario: 5000,
        },
        {
          id: 2,
          productoId: 4,
          nombre: 'Chalina tejida a telar',
          cantidad: 1,
          precioUnitario: 2500,
        },
      ],
    });

    expect(estadoBdMock.productos.find((p) => p.id === 1)?.stock).toBe(3);
    expect(estadoBdMock.productos.find((p) => p.id === 4)?.stock).toBe(0);
  });

  it('cancela un pedido pendiente con 200 OK sin descontar stock', async () => {
    const res = await request(app)
      .patch('/pedidos/10')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'cancelado' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 10,
      cooperativaId: 1,
      estado: 'cancelado',
      total: 12500,
      creadoEn: '2026-12-02T17:15:00.000Z',
      confirmadoEn: null,
      items: [
        {
          id: 1,
          productoId: 1,
          nombre: 'Poncho de lana de llama',
          cantidad: 2,
          precioUnitario: 5000,
        },
        {
          id: 2,
          productoId: 4,
          nombre: 'Chalina tejida a telar',
          cantidad: 1,
          precioUnitario: 2500,
        },
      ],
    });

    expect(estadoBdMock.productos.find((p) => p.id === 1)?.stock).toBe(5);
    expect(estadoBdMock.productos.find((p) => p.id === 4)?.stock).toBe(1);
  });

  it('permite cancelar un pedido pendiente incluso si hay stock insuficiente o producto inactivo', async () => {
    const res = await request(app)
      .patch('/pedidos/15')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'cancelado' });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('cancelado');
    expect(estadoBdMock.productos.find((p) => p.id === 1)?.stock).toBe(5);
    expect(estadoBdMock.productos.find((p) => p.id === 4)?.stock).toBe(1);
  });

  it('devuelve 400 Bad Request si :id no es un entero positivo en rango INTEGER', async () => {
    for (const idInvalido of ['abc', '1.5', '0', '-1', '2147483648']) {
      const res = await request(app)
        .patch(`/pedidos/${idInvalido}`)
        .send({ estado: 'confirmado' });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'ID de pedido inválido' });
    }
  });

  it('devuelve 400 Bad Request si el JSON está malformado', async () => {
    const res = await request(app)
      .patch('/pedidos/10')
      .set('x-cooperativa-id', '1')
      .set('Content-Type', 'application/json')
      .send('{"estado":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'JSON inválido' });
  });

  it('devuelve 400 Bad Request si body o estado son inválidos', async () => {
    for (const bodyInvalido of [
      [],
      {},
      { estado: 123 },
      { estado: 'pendiente' },
      { estado: 'enviado' },
    ]) {
      const res = await request(app)
        .patch('/pedidos/10')
        .set('x-cooperativa-id', '1')
        .send(bodyInvalido);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Estado inválido' });
    }
  });

  it('devuelve 404 Not Found si el pedido no existe', async () => {
    const res = await request(app)
      .patch('/pedidos/999')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Pedido no encontrado' });
  });

  it('devuelve 409 Conflict si el pedido ya está confirmado o cancelado', async () => {
    for (const pedidoId of [11, 12]) {
      const res = await request(app)
        .patch(`/pedidos/${pedidoId}`)
        .set('x-cooperativa-id', '1')
        .send({ estado: 'cancelado' });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: 'El pedido no admite cambios de estado',
      });
    }
  });

  it('devuelve 409 Conflict al confirmar si la cooperativa está inactiva sin descontar stock', async () => {
    const res = await request(app)
      .patch('/pedidos/13')
      .set('x-cooperativa-id', '2')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'La cooperativa o alguno de los productos no está disponible',
    });
    expect(estadoBdMock.productos.find((p) => p.id === 9)?.stock).toBe(10);
  });

  it('devuelve 409 Conflict al confirmar si algún producto está inactivo sin descontar stock', async () => {
    const res = await request(app)
      .patch('/pedidos/14')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'La cooperativa o alguno de los productos no está disponible',
    });
    expect(estadoBdMock.productos.find((p) => p.id === 5)?.stock).toBe(10);
  });

  it('devuelve 409 Conflict al confirmar si hay stock insuficiente sin descontar stock de ningún ítem', async () => {
    const res = await request(app)
      .patch('/pedidos/15')
      .set('x-cooperativa-id', '1')
      .send({ estado: 'confirmado' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: 'Stock insuficiente para confirmar el pedido',
    });
    expect(estadoBdMock.productos.find((p) => p.id === 1)?.stock).toBe(5);
    expect(estadoBdMock.productos.find((p) => p.id === 4)?.stock).toBe(1);
  });
});
