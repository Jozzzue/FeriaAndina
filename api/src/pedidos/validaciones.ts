import type { NextFunction, Request, Response } from 'express';
import { ErrorValidacion } from '../errores.js';
import type {
  CrearPedidoDTO,
  EstadoPedidoActualizable,
  ItemCrearPedidoDTO,
} from '../types.js';

const MAX_ENTERO_PG = 2147483647;

/** Propiedades almacenadas en res.locals tras validar la solicitud de creación de pedido. */
export interface LocalsCrearPedido {
  datosCrearPedido?: CrearPedidoDTO;
}

/** Propiedades almacenadas en res.locals tras validar el parámetro :id de un pedido. */
export interface LocalsIdPedido {
  pedidoId?: number;
}

/** Propiedades almacenadas en res.locals tras validar PATCH /pedidos/:id. */
export interface LocalsActualizarEstadoPedido extends LocalsIdPedido {
  estadoActualizar?: EstadoPedidoActualizable;
  cooperativaSolicitanteId?: number;
}

/** Verifica si un valor es un objeto plano no nulo y distinto de un arreglo. */
function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Verifica si un valor es un entero positivo válido dentro del rango INTEGER de PostgreSQL. */
function esEnteroPositivoPg(valor: unknown): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= 1 &&
    valor <= MAX_ENTERO_PG
  );
}

/** Valida la estructura y tipos de un ítem individual del pedido. */
function validarItemPedido(elemento: unknown): ItemCrearPedidoDTO {
  if (!esObjetoPlano(elemento)) {
    throw new ErrorValidacion('Datos de pedido inválidos');
  }

  if (!esEnteroPositivoPg(elemento.productoId)) {
    throw new ErrorValidacion('Datos de pedido inválidos');
  }

  if (!esEnteroPositivoPg(elemento.cantidad)) {
    throw new ErrorValidacion('Cantidad inválida');
  }

  return {
    productoId: elemento.productoId,
    cantidad: elemento.cantidad,
  };
}

/** Valida el cuerpo completo de POST /pedidos según el contrato de docs/api-pedidos.md. */
export function validarCuerpoCrearPedido(cuerpo: unknown): CrearPedidoDTO {
  if (!esObjetoPlano(cuerpo)) {
    throw new ErrorValidacion('Datos de pedido inválidos');
  }

  if (!esEnteroPositivoPg(cuerpo.cooperativaId)) {
    throw new ErrorValidacion('Datos de pedido inválidos');
  }

  if (!Array.isArray(cuerpo.items) || cuerpo.items.length === 0) {
    throw new ErrorValidacion('El pedido no tiene productos');
  }

  const idsProductosVistos = new Set<number>();
  const itemsValidados: ItemCrearPedidoDTO[] = [];

  for (const elemento of cuerpo.items) {
    const item = validarItemPedido(elemento);

    if (idsProductosVistos.has(item.productoId)) {
      throw new ErrorValidacion('El pedido contiene productos duplicados');
    }

    idsProductosVistos.add(item.productoId);
    itemsValidados.push(item);
  }

  return {
    cooperativaId: cuerpo.cooperativaId,
    items: itemsValidados,
  };
}

/** Middleware de Express que valida el payload de POST /pedidos. */
export function validarCrearPedido(
  req: Request,
  res: Response<unknown, LocalsCrearPedido>,
  next: NextFunction,
): void {
  res.locals.datosCrearPedido = validarCuerpoCrearPedido(req.body);
  next();
}

/** Valida que un parámetro de ruta :id represente un entero positivo de PostgreSQL. */
export function validarParametroIdPedido(valor: unknown): number {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    throw new ErrorValidacion('ID de pedido inválido');
  }

  const pedidoId = Number(valor);
  if (!esEnteroPositivoPg(pedidoId)) {
    throw new ErrorValidacion('ID de pedido inválido');
  }

  return pedidoId;
}

/** Middleware de Express que valida el parámetro :id en rutas de /pedidos/:id. */
export function validarIdPedido(
  req: Request,
  res: Response<unknown, LocalsIdPedido>,
  next: NextFunction,
): void {
  res.locals.pedidoId = validarParametroIdPedido(req.params.id);
  next();
}

/** Valida el cuerpo de PATCH /pedidos/:id asegurando estado 'confirmado' o 'cancelado'. */
export function validarCuerpoActualizarEstadoPedido(
  cuerpo: unknown,
): EstadoPedidoActualizable {
  if (!esObjetoPlano(cuerpo)) {
    throw new ErrorValidacion('Estado inválido');
  }

  if (cuerpo.estado !== 'confirmado' && cuerpo.estado !== 'cancelado') {
    throw new ErrorValidacion('Estado inválido');
  }

  return cuerpo.estado;
}

/** Middleware de Express que valida el body de PATCH /pedidos/:id. */
export function validarActualizarEstadoPedido(
  req: Request,
  res: Response<unknown, LocalsActualizarEstadoPedido>,
  next: NextFunction,
): void {
  res.locals.estadoActualizar = validarCuerpoActualizarEstadoPedido(req.body);
  next();
}

/** Valida la cabecera x-cooperativa-id como entero positivo dentro del rango INTEGER de PostgreSQL. */
export function validarCabeceraCooperativaSolicitante(valor: unknown): number {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    throw new ErrorValidacion('ID de cooperativa inválido');
  }

  const cooperativaId = Number(valor);
  if (!esEnteroPositivoPg(cooperativaId)) {
    throw new ErrorValidacion('ID de cooperativa inválido');
  }

  return cooperativaId;
}

/** Middleware de Express que valida la cabecera x-cooperativa-id en PATCH /pedidos/:id. */
export function validarCooperativaSolicitante(
  req: Request,
  res: Response<unknown, LocalsActualizarEstadoPedido>,
  next: NextFunction,
): void {
  res.locals.cooperativaSolicitanteId = validarCabeceraCooperativaSolicitante(
    req.header('x-cooperativa-id'),
  );
  next();
}
