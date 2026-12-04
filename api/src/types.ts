/** Estados posibles de un pedido en el MVP. */
export type EstadoPedido = 'pendiente' | 'confirmado' | 'cancelado';

/** Estados finales permitidos al actualizar un pedido existente. */
export type EstadoPedidoActualizable = Exclude<EstadoPedido, 'pendiente'>;

/** Representa una cooperativa productora registrada en el sistema. */
export interface Cooperativa {
  id: number;
  nombre: string;
  localidad: string | null;
  activa: boolean;
  creadoEn: string;
}

/** Representa un producto ofrecido por una cooperativa. */
export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  stock: number;
  activo: boolean;
  creadoEn: string;
}

/** Producto visible en la respuesta de GET /productos. */
export interface ProductoListadoDTO {
  id: number;
  nombre: string;
  precio: number;
  stock: number;
}

/** Representa la cabecera de un pedido. */
export interface Pedido {
  id: number;
  cooperativaId: number;
  estado: EstadoPedido;
  total: number;
  creadoEn: string;
  confirmadoEn: string | null;
}

/** Representa un renglón de detalle dentro de un pedido. */
export interface DetallePedido {
  id: number;
  pedidoId: number;
  productoId: number;
  cantidad: number;
  precioUnitario: number;
}

/** Ítem recibido en la solicitud de creación de un pedido. */
export interface ItemCrearPedidoDTO {
  productoId: number;
  cantidad: number;
}

/** Payload de entrada para crear un pedido (POST /pedidos). */
export interface CrearPedidoDTO {
  cooperativaId: number;
  items: ItemCrearPedidoDTO[];
}

/** Payload de entrada para actualizar el estado de un pedido (PATCH /pedidos/:id). */
export interface ActualizarEstadoPedidoDTO {
  estado: EstadoPedidoActualizable;
}

/** Ítem incluido en la respuesta de un pedido. */
export interface ItemPedidoRespuestaDTO {
  id: number;
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

/** Estructura completa de respuesta para un pedido y su detalle. */
export interface PedidoRespuestaDTO {
  id: number;
  cooperativaId: number;
  estado: EstadoPedido;
  total: number;
  creadoEn: string;
  confirmadoEn: string | null;
  items: ItemPedidoRespuestaDTO[];
}

/** Formato uniforme para respuestas de error de la API. */
export interface ErrorRespuestaDTO {
  error: string;
}
