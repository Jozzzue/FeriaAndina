import { describe, expect, it } from 'vitest';
import { ErrorConflicto, ErrorNoEncontrado, ErrorValidacion } from '../errores.js';
import type { ItemPedidoRespuestaDTO } from '../types.js';
import {
  calcularItemsYTotal,
  redondearADosDecimales,
  validarDisponibilidadYStockConfirmacion,
  validarEstadoTransicionPedido,
} from './servicio.js';
import {
  validarCuerpoCrearPedido,
  validarParametroIdPedido,
} from './validaciones.js';

type MapaProductos = Parameters<typeof calcularItemsYTotal>[1];

function productos(
  ...filas: Array<{
    id: number;
    precio: string | number;
    nombre?: string;
    stock?: number;
    activo?: boolean;
  }>
): MapaProductos {
  return new Map(
    filas.map((f) => [
      f.id,
      {
        id: f.id,
        cooperativa_id: 1,
        nombre: f.nombre ?? `Producto ${f.id}`,
        precio: f.precio,
        stock: f.stock ?? 10,
        activo: f.activo ?? true,
      },
    ]),
  );
}

function itemRespuesta(productoId: number, cantidad: number): ItemPedidoRespuestaDTO {
  return {
    id: productoId,
    productoId,
    nombre: `Producto ${productoId}`,
    cantidad,
    precioUnitario: 1000,
  };
}

describe('redondearADosDecimales', () => {
  it('corrige imprecisión binaria (0.1 + 0.2 = 0.3)', () => {
    expect(redondearADosDecimales(0.1 + 0.2)).toBe(0.3);
  });

  it('redondea correctamente en punto medio (10.005 -> 10.01) y conserva 0', () => {
    expect(redondearADosDecimales(10.005)).toBe(10.01);
    expect(redondearADosDecimales(0)).toBe(0);
  });
});

describe('calcularItemsYTotal', () => {
  it('límite mínimo: cantidad 1 devuelve el precio unitario como total', () => {
    const { total } = calcularItemsYTotal(
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 1 }] },
      productos({ id: 1, precio: '45000.00' }),
    );
    expect(total).toBe(45000);
  });

  it('límite inferior de precio: producto con precio 0 devuelve total 0', () => {
    const { itemsCalculados, total } = calcularItemsYTotal(
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 3 }] },
      productos({ id: 1, precio: '0.00' }),
    );
    expect(itemsCalculados[0]?.precioUnitario).toBe(0);
    expect(total).toBe(0);
  });

  it('vacío: lista de ítems vacía devuelve arreglo vacío y total 0', () => {
    const resultado = calcularItemsYTotal(
      { cooperativaId: 1, items: [] },
      productos({ id: 1, precio: 1000 }),
    );
    expect(resultado).toEqual({ itemsCalculados: [], total: 0 });
  });

  it('convierte el precio NUMERIC (string de pg) a número', () => {
    const { itemsCalculados } = calcularItemsYTotal(
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 2 }] },
      productos({ id: 1, precio: '18000.50' }),
    );
    expect(itemsCalculados[0]?.precioUnitario).toBe(18000.5);
  });

  it('no acumula error de punto flotante con decimales (0.10 x 3)', () => {
    const { total } = calcularItemsYTotal(
      { cooperativaId: 1, items: [{ productoId: 1, cantidad: 3 }] },
      productos({ id: 1, precio: '0.10' }),
    );
    expect(total).toBe(0.3);
  });

  it('suma varios ítems con el precio vigente de la BD', () => {
    const { total } = calcularItemsYTotal(
      {
        cooperativaId: 1,
        items: [
          { productoId: 1, cantidad: 2 },
          { productoId: 2, cantidad: 1 },
        ],
      },
      productos({ id: 1, precio: 45000 }, { id: 2, precio: 18000 }),
    );
    expect(total).toBe(108000);
  });

  it('lanza ErrorNoEncontrado si un ítem referencia un producto ausente', () => {
    expect(() =>
      calcularItemsYTotal(
        { cooperativaId: 1, items: [{ productoId: 99, cantidad: 1 }] },
        productos({ id: 1, precio: 100 }),
      ),
    ).toThrow(ErrorNoEncontrado);
  });
});

describe('validarDisponibilidadYStockConfirmacion', () => {
  it('límite exacto: permite confirmar cuando stock === cantidad', () => {
    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(1, 5)],
        productos({ id: 1, precio: 1000, stock: 5 }),
      ),
    ).not.toThrow();
  });

  it('límite insuficiente: lanza ErrorConflicto cuando stock === cantidad - 1', () => {
    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(1, 3)],
        productos({ id: 1, precio: 1000, stock: 2 }),
      ),
    ).toThrow(new ErrorConflicto('Stock insuficiente para confirmar el pedido'));
  });

  it('límite cero: lanza ErrorConflicto cuando stock es 0 y cantidad es 1', () => {
    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(1, 1)],
        productos({ id: 1, precio: 1000, stock: 0 }),
      ),
    ).toThrow(new ErrorConflicto('Stock insuficiente para confirmar el pedido'));
  });

  it('rechaza si el segundo ítem no tiene stock suficiente aunque el primero sí alcance', () => {
    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(1, 2), itemRespuesta(2, 4)],
        productos(
          { id: 1, precio: 1000, stock: 10 },
          { id: 2, precio: 1000, stock: 3 },
        ),
      ),
    ).toThrow(new ErrorConflicto('Stock insuficiente para confirmar el pedido'));
  });

  it('rechaza con ErrorConflicto si la cooperativa o algún producto está inactivo o ausente', () => {
    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        false,
        [itemRespuesta(1, 1)],
        productos({ id: 1, precio: 1000, stock: 5 }),
      ),
    ).toThrow(ErrorConflicto);

    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(1, 1)],
        productos({ id: 1, precio: 1000, stock: 5, activo: false }),
      ),
    ).toThrow(ErrorConflicto);

    expect(() =>
      validarDisponibilidadYStockConfirmacion(
        true,
        [itemRespuesta(99, 1)],
        productos({ id: 1, precio: 1000, stock: 5 }),
      ),
    ).toThrow(ErrorConflicto);
  });
});

describe('validarEstadoTransicionPedido', () => {
  it('permite transición cuando el pedido está en estado pendiente', () => {
    expect(() => validarEstadoTransicionPedido('pendiente')).not.toThrow();
  });

  it('rechaza con ErrorConflicto transiciones desde estados finales (confirmado o cancelado)', () => {
    expect(() => validarEstadoTransicionPedido('confirmado')).toThrow(
      new ErrorConflicto('El pedido no admite cambios de estado'),
    );
    expect(() => validarEstadoTransicionPedido('cancelado')).toThrow(
      new ErrorConflicto('El pedido no admite cambios de estado'),
    );
  });
});

describe('límites de rango INTEGER en validaciones de pedidos', () => {
  it('acepta el límite superior válido de PostgreSQL INTEGER (2147483647)', () => {
    const dto = validarCuerpoCrearPedido({
      cooperativaId: 2147483647,
      items: [{ productoId: 2147483647, cantidad: 2147483647 }],
    });
    expect(dto.cooperativaId).toBe(2147483647);
    expect(validarParametroIdPedido('2147483647')).toBe(2147483647);
  });

  it('rechaza valores fuera del límite superior (2147483648) e inferior (0)', () => {
    expect(() =>
      validarCuerpoCrearPedido({
        cooperativaId: 1,
        items: [{ productoId: 1, cantidad: 2147483648 }],
      }),
    ).toThrow(ErrorValidacion);
    expect(() => validarParametroIdPedido('2147483648')).toThrow(ErrorValidacion);
    expect(() => validarParametroIdPedido('0')).toThrow(ErrorValidacion);
  });
});