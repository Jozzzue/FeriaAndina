import type { Pool, PoolClient } from 'pg';
import { ejecutarTransaccion, pool } from '../bd.js';
import { ErrorConflicto, ErrorNoEncontrado, ErrorValidacion } from '../errores.js';
import type {
  CrearPedidoDTO,
  EstadoPedido,
  EstadoPedidoActualizable,
  ItemPedidoRespuestaDTO,
  PedidoRespuestaDTO,
} from '../types.js';

interface FilaCooperativa {
  id: number;
  activa: boolean;
}

interface FilaProducto {
  id: number;
  cooperativa_id: number;
  nombre: string;
  precio: string | number;
  stock: number;
  activo: boolean;
}

interface FilaPedido {
  id: number;
  cooperativa_id: number;
  estado: EstadoPedido;
  total: string | number;
  creado_en: Date | string;
  confirmado_en: Date | string | null;
}

interface FilaDetallePedido {
  id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: string | number;
}

interface FilaDetallePedidoConNombre extends FilaDetallePedido {
  nombre: string;
}

interface ItemCalculado {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

/** Redondea montos monetarios a 2 decimales evitando imprecisiones binarias. */
export function redondearADosDecimales(monto: number): number {
  return Math.round((monto + Number.EPSILON) * 100) / 100;
}

/** Convierte una marca de tiempo de PostgreSQL a cadena ISO 8601. */
function formatearFechaIso(fecha: Date | string): string {
  return fecha instanceof Date ? fecha.toISOString() : fecha;
}

/** Construye el DTO de respuesta de un pedido en formato camelCase. */
function construirPedidoRespuesta(
  pedido: FilaPedido,
  items: ItemPedidoRespuestaDTO[],
): PedidoRespuestaDTO {
  return {
    id: pedido.id,
    cooperativaId: pedido.cooperativa_id,
    estado: pedido.estado,
    total: redondearADosDecimales(Number(pedido.total)),
    creadoEn: formatearFechaIso(pedido.creado_en),
    confirmadoEn:
      pedido.confirmado_en === null
        ? null
        : formatearFechaIso(pedido.confirmado_en),
    items,
  };
}

/** Obtiene la cooperativa solicitada o lanza 404 si no existe. */
async function obtenerCooperativa(
  cliente: PoolClient,
  cooperativaId: number,
): Promise<FilaCooperativa> {
  const resultado = await cliente.query<FilaCooperativa>(
    'SELECT id, activa FROM cooperativas WHERE id = $1',
    [cooperativaId],
  );

  const cooperativa = resultado.rows[0];
  if (!cooperativa) {
    throw new ErrorNoEncontrado('Cooperativa no encontrada');
  }

  return cooperativa;
}

/** Obtiene y valida existencia y pertenencia a la cooperativa de todos los productos del pedido. */
async function obtenerProductosValidados(
  cliente: PoolClient,
  cooperativaId: number,
  idsProductos: number[],
): Promise<Map<number, FilaProducto>> {
  const resultado = await cliente.query<FilaProducto>(
    'SELECT id, cooperativa_id, nombre, precio, stock, activo FROM productos WHERE id = ANY($1::int[])',
    [idsProductos],
  );

  if (resultado.rows.length !== idsProductos.length) {
    throw new ErrorNoEncontrado('Producto no encontrado');
  }

  const productosPorId = new Map<number, FilaProducto>();
  for (const producto of resultado.rows) {
    if (producto.cooperativa_id !== cooperativaId) {
      throw new ErrorValidacion('El producto no pertenece a la cooperativa indicada');
    }
    productosPorId.set(producto.id, producto);
  }

  return productosPorId;
}

/** Calcula el precio unitario vigente y el total del pedido a partir de los productos en BD. */
export function calcularItemsYTotal(
  datos: CrearPedidoDTO,
  productosPorId: Map<number, FilaProducto>,
): { itemsCalculados: ItemCalculado[]; total: number } {
  let total = 0;
  const itemsCalculados: ItemCalculado[] = [];

  for (const item of datos.items) {
    const producto = productosPorId.get(item.productoId);
    if (!producto) {
      throw new ErrorNoEncontrado('Producto no encontrado');
    }

    const precioUnitario = redondearADosDecimales(Number(producto.precio));
    total = redondearADosDecimales(total + precioUnitario * item.cantidad);

    itemsCalculados.push({
      productoId: item.productoId,
      nombre: producto.nombre,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  return { itemsCalculados, total };
}

/** Crea un nuevo pedido en estado pendiente junto con su detalle en una transacción atómica. */
export async function crearPedido(datos: CrearPedidoDTO): Promise<PedidoRespuestaDTO> {
  return ejecutarTransaccion(async (cliente) => {
    const cooperativa = await obtenerCooperativa(cliente, datos.cooperativaId);
    const idsProductos = datos.items.map((item) => item.productoId);
    const productosPorId = await obtenerProductosValidados(
      cliente,
      datos.cooperativaId,
      idsProductos,
    );

    const hayProductoInactivo = Array.from(productosPorId.values()).some(
      (producto) => !producto.activo,
    );
    if (!cooperativa.activa || hayProductoInactivo) {
      throw new ErrorConflicto('La cooperativa o alguno de los productos no está disponible');
    }

    const { itemsCalculados, total } = calcularItemsYTotal(datos, productosPorId);

    const resultadoPedido = await cliente.query<FilaPedido>(
      `INSERT INTO pedidos (cooperativa_id, estado, total)
       VALUES ($1, 'pendiente', $2)
       RETURNING id, cooperativa_id, estado, total, creado_en, confirmado_en`,
      [datos.cooperativaId, total],
    );

    const pedidoCreado = resultadoPedido.rows[0];
    if (!pedidoCreado) {
      throw new Error('No se pudo registrar el pedido en la base de datos');
    }

    const resultadoDetalles = await cliente.query<FilaDetallePedido>(
      `INSERT INTO detalle_pedidos (pedido_id, producto_id, cantidad, precio_unitario)
       SELECT $1, producto_id, cantidad, precio_unitario
       FROM UNNEST($2::int[], $3::int[], $4::numeric[])
         AS items(producto_id, cantidad, precio_unitario)
       RETURNING id, producto_id, cantidad, precio_unitario`,
      [
        pedidoCreado.id,
        itemsCalculados.map((item) => item.productoId),
        itemsCalculados.map((item) => item.cantidad),
        itemsCalculados.map((item) => item.precioUnitario),
      ],
    );

    const itemsRespuesta: ItemPedidoRespuestaDTO[] = resultadoDetalles.rows.map(
      (detalle) => {
        const producto = productosPorId.get(detalle.producto_id);
        return {
          id: detalle.id,
          productoId: detalle.producto_id,
          nombre: producto ? producto.nombre : '',
          cantidad: detalle.cantidad,
          precioUnitario: redondearADosDecimales(Number(detalle.precio_unitario)),
        };
      },
    );

    return construirPedidoRespuesta(pedidoCreado, itemsRespuesta);
  });
}

/** Consulta los ítems de un pedido junto con el nombre de cada producto. */
async function obtenerDetallesPedido(
  consultable: Pool | PoolClient,
  pedidoId: number,
): Promise<ItemPedidoRespuestaDTO[]> {
  const resultadoDetalles = await consultable.query<FilaDetallePedidoConNombre>(
    `SELECT dp.id, dp.producto_id, p.nombre, dp.cantidad, dp.precio_unitario
     FROM detalle_pedidos dp
     INNER JOIN productos p ON p.id = dp.producto_id
     WHERE dp.pedido_id = $1
     ORDER BY dp.id ASC`,
    [pedidoId],
  );

  return resultadoDetalles.rows.map((detalle) => ({
    id: detalle.id,
    productoId: detalle.producto_id,
    nombre: detalle.nombre,
    cantidad: detalle.cantidad,
    precioUnitario: redondearADosDecimales(Number(detalle.precio_unitario)),
  }));
}

/** Obtiene un pedido existente junto con el detalle de sus ítems por ID. */
export async function obtenerPedidoPorId(
  pedidoId: number,
): Promise<PedidoRespuestaDTO> {
  const resultadoPedido = await pool.query<FilaPedido>(
    `SELECT id, cooperativa_id, estado, total, creado_en, confirmado_en
     FROM pedidos
     WHERE id = $1`,
    [pedidoId],
  );

  const pedido = resultadoPedido.rows[0];
  if (!pedido) {
    throw new ErrorNoEncontrado('Pedido no encontrado');
  }

  const items = await obtenerDetallesPedido(pool, pedidoId);
  return construirPedidoRespuesta(pedido, items);
}

/** Verifica que el pedido esté pendiente antes de admitir una transición de estado. */
export function validarEstadoTransicionPedido(estadoActual: EstadoPedido): void {
  if (estadoActual !== 'pendiente') {
    throw new ErrorConflicto('El pedido no admite cambios de estado');
  }
}

/** Valida disponibilidad de cooperativa/productos y stock suficiente para confirmar el pedido. */
export function validarDisponibilidadYStockConfirmacion(
  cooperativaActiva: boolean,
  items: ItemPedidoRespuestaDTO[],
  productosPorId: Map<number, FilaProducto>,
): void {
  const hayProductoNoDisponible = items.some((item) => {
    const producto = productosPorId.get(item.productoId);
    return !producto || !producto.activo;
  });

  if (!cooperativaActiva || hayProductoNoDisponible) {
    throw new ErrorConflicto('La cooperativa o alguno de los productos no está disponible');
  }

  for (const item of items) {
    const producto = productosPorId.get(item.productoId);
    if (!producto || producto.stock < item.cantidad) {
      throw new ErrorConflicto('Stock insuficiente para confirmar el pedido');
    }
  }
}

/** Valida disponibilidad y stock con bloqueo transaccional y descuenta unidades al confirmar. */
async function confirmarPedidoTransaccional(
  cliente: PoolClient,
  cooperativaId: number,
  items: ItemPedidoRespuestaDTO[],
): Promise<void> {
  const cooperativa = await obtenerCooperativa(cliente, cooperativaId);
  const idsProductos = items.map((item) => item.productoId);

  const resultadoProductos = await cliente.query<FilaProducto>(
    `SELECT id, cooperativa_id, nombre, precio, stock, activo
     FROM productos
     WHERE id = ANY($1::int[])
     ORDER BY id ASC
     FOR UPDATE`,
    [idsProductos],
  );

  const productosPorId = new Map<number, FilaProducto>();
  for (const producto of resultadoProductos.rows) {
    productosPorId.set(producto.id, producto);
  }

  validarDisponibilidadYStockConfirmacion(cooperativa.activa, items, productosPorId);

  await cliente.query(
    `UPDATE productos AS p
     SET stock = p.stock - items.cantidad
     FROM UNNEST($1::int[], $2::int[]) AS items(producto_id, cantidad)
     WHERE p.id = items.producto_id`,
    [
      items.map((item) => item.productoId),
      items.map((item) => item.cantidad),
    ],
  );
}

/** Persiste el cambio de estado de un pedido y registra confirmado_en cuando aplica. */
async function persistirCambioEstado(
  cliente: PoolClient,
  pedidoId: number,
  nuevoEstado: EstadoPedidoActualizable,
): Promise<FilaPedido> {
  const clausulaSet =
    nuevoEstado === 'confirmado'
      ? "estado = 'confirmado', confirmado_en = NOW()"
      : "estado = 'cancelado'";

  const resultado = await cliente.query<FilaPedido>(
    `UPDATE pedidos
     SET ${clausulaSet}
     WHERE id = $1
     RETURNING id, cooperativa_id, estado, total, creado_en, confirmado_en`,
    [pedidoId],
  );

  const pedidoActualizado = resultado.rows[0];
  if (!pedidoActualizado) {
    throw new Error('No se pudo actualizar el estado del pedido');
  }

  return pedidoActualizado;
}

/** Actualiza un pedido pendiente a confirmado (descontando stock) o cancelado. */
export async function actualizarEstadoPedido(
  pedidoId: number,
  nuevoEstado: EstadoPedidoActualizable,
  cooperativaSolicitanteId: number,
): Promise<PedidoRespuestaDTO> {
  return ejecutarTransaccion(async (cliente) => {
    const resultadoPedido = await cliente.query<FilaPedido>(
      `SELECT id, cooperativa_id, estado, total, creado_en, confirmado_en
       FROM pedidos
       WHERE id = $1
       FOR UPDATE`,
      [pedidoId],
    );

    const pedido = resultadoPedido.rows[0];
    if (!pedido) {
      throw new ErrorNoEncontrado('Pedido no encontrado');
    }

    if (pedido.cooperativa_id !== cooperativaSolicitanteId) {
      throw new ErrorNoEncontrado('Pedido no encontrado');
    }

    validarEstadoTransicionPedido(pedido.estado);

    const items = await obtenerDetallesPedido(cliente, pedidoId);

    if (nuevoEstado === 'confirmado') {
      await confirmarPedidoTransaccional(cliente, pedido.cooperativa_id, items);
    }

    const pedidoActualizado = await persistirCambioEstado(cliente, pedidoId, nuevoEstado);
    return construirPedidoRespuesta(pedidoActualizado, items);
  });
}
