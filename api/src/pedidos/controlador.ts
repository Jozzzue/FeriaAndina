import type { NextFunction, Request, Response } from 'express';
import { ErrorValidacion } from '../errores.js';
import type { PedidoRespuestaDTO } from '../types.js';
import {
  actualizarEstadoPedido,
  crearPedido,
  obtenerPedidoPorId,
} from './servicio.js';
import type {
  LocalsActualizarEstadoPedido,
  LocalsCrearPedido,
  LocalsIdPedido,
} from './validaciones.js';

/** Controlador para POST /pedidos: crea un pedido en estado pendiente y devuelve 201 Created. */
export async function crearPedidoControlador(
  _req: Request,
  res: Response<PedidoRespuestaDTO, LocalsCrearPedido>,
  next: NextFunction,
): Promise<void> {
  try {
    const datos = res.locals.datosCrearPedido;
    if (!datos) {
      throw new ErrorValidacion('Datos de pedido inválidos');
    }

    const pedido = await crearPedido(datos);
    res.status(201).json(pedido);
  } catch (error) {
    next(error);
  }
}

/** Controlador para GET /pedidos/:id: devuelve el pedido y sus ítems con 200 OK. */
export async function obtenerPedidoPorIdControlador(
  _req: Request,
  res: Response<PedidoRespuestaDTO, LocalsIdPedido>,
  next: NextFunction,
): Promise<void> {
  try {
    const pedidoId = res.locals.pedidoId;
    if (pedidoId === undefined) {
      throw new ErrorValidacion('ID de pedido inválido');
    }

    const pedido = await obtenerPedidoPorId(pedidoId);
    res.status(200).json(pedido);
  } catch (error) {
    next(error);
  }
}

/** Controlador para PATCH /pedidos/:id: confirma o cancela un pedido pendiente. */
export async function actualizarEstadoPedidoControlador(
  _req: Request,
  res: Response<PedidoRespuestaDTO, LocalsActualizarEstadoPedido>,
  next: NextFunction,
): Promise<void> {
  try {
    const pedidoId = res.locals.pedidoId;
    if (pedidoId === undefined) {
      throw new ErrorValidacion('ID de pedido inválido');
    }

    const cooperativaSolicitanteId = res.locals.cooperativaSolicitanteId;
    if (cooperativaSolicitanteId === undefined) {
      throw new ErrorValidacion('ID de cooperativa inválido');
    }

    const estado = res.locals.estadoActualizar;
    if (!estado) {
      throw new ErrorValidacion('Estado inválido');
    }

    const pedido = await actualizarEstadoPedido(
      pedidoId,
      estado,
      cooperativaSolicitanteId,
    );
    res.status(200).json(pedido);
  } catch (error) {
    next(error);
  }
}
