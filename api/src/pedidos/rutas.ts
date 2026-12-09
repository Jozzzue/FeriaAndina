import { Router } from 'express';
import {
  actualizarEstadoPedidoControlador,
  crearPedidoControlador,
  obtenerPedidoPorIdControlador,
} from './controlador.js';
import {
  validarActualizarEstadoPedido,
  validarCooperativaSolicitante,
  validarCrearPedido,
  validarIdPedido,
} from './validaciones.js';

/** Router de recursos /pedidos. */
export const rutasPedidos = Router();

rutasPedidos.post('/', validarCrearPedido, crearPedidoControlador);
rutasPedidos.get('/:id', validarIdPedido, obtenerPedidoPorIdControlador);
rutasPedidos.patch(
  '/:id',
  validarIdPedido,
  validarCooperativaSolicitante,
  validarActualizarEstadoPedido,
  actualizarEstadoPedidoControlador,
);
