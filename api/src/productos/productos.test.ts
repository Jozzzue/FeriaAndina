import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { consultaMock } = vi.hoisted(() => ({
  consultaMock: vi.fn(),
}));

vi.mock('../bd.js', () => ({
  pool: {
    query: consultaMock,
  },
}));

import { app } from '../app.js';

describe('GET /productos', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    consultaMock.mockResolvedValue({
      rows: [
        { id: 8, nombre: 'Alfombra tejida', precio: '18000.00', stock: 3 },
        { id: 9, nombre: 'Poncho de lana', precio: '9500.50', stock: 7 },
      ],
      command: 'SELECT',
      rowCount: 2,
      oid: 0,
      fields: [],
    });
  });

  it('devuelve una página de productos y parametriza cooperativa, límite y desplazamiento', async () => {
    const respuesta = await request(app).get(
      '/productos?cooperativaId=12&pagina=2',
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual([
      { id: 8, nombre: 'Alfombra tejida', precio: 18000, stock: 3 },
      { id: 9, nombre: 'Poncho de lana', precio: 9500.5, stock: 7 },
    ]);

    const [consultaSql, parametros] = consultaMock.mock.calls[0] as [
      string,
      number[],
    ];
    expect(consultaSql).toContain(
      'SELECT id, nombre, precio, stock\n     FROM productos',
    );
    expect(consultaSql).toContain(
      'WHERE cooperativa_id = $1 AND activo = true',
    );
    expect(consultaSql).toContain('ORDER BY nombre');
    expect(consultaSql).toContain('LIMIT $2 OFFSET $3');
    expect(parametros).toEqual([12, 20, 20]);
  });

  it('usa la primera página cuando pagina no se especifica', async () => {
    const respuesta = await request(app).get('/productos?cooperativaId=12');

    expect(respuesta.status).toBe(200);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([12, 20, 0]);
  });

  it.each([
    ['/productos', 'cooperativaId inválido'],
    ['/productos?cooperativaId=abc', 'cooperativaId inválido'],
    ['/productos?cooperativaId=2147483648', 'cooperativaId inválido'],
    ['/productos?cooperativaId=1&pagina=0', 'Página inválida'],
    ['/productos?cooperativaId=1&pagina=-1', 'Página inválida'],
    ['/productos?cooperativaId=1&pagina=1.5', 'Página inválida'],
    ['/productos?cooperativaId=1&pagina=texto', 'Página inválida'],
  ])('rechaza %s con 400', async (ruta, error) => {
    const respuesta = await request(app).get(ruta);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({ error });
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('no expone errores internos de PostgreSQL', async () => {
    const registroError = vi.spyOn(console, 'error').mockImplementation(() => {});
    consultaMock.mockRejectedValueOnce(new Error('detalle interno de PostgreSQL'));

    const respuesta = await request(app).get('/productos?cooperativaId=1');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body).toEqual({ error: 'Error interno del servidor' });
    expect(registroError).toHaveBeenCalledOnce();
  });
});
