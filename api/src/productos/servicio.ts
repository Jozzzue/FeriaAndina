import { pool } from '../bd.js';
import type { ProductoListadoDTO } from '../types.js';

interface FilaProductoListado {
  id: number;
  nombre: string;
  precio: string | number;
  stock: number;
}

const PRODUCTOS_POR_PAGINA = 20;

/** Obtiene una página de productos activos de la cooperativa indicada. */
export async function obtenerProductos(
  cooperativaId: number,
  pagina: number,
): Promise<ProductoListadoDTO[]> {
  const desplazamiento = (pagina - 1) * PRODUCTOS_POR_PAGINA;
  const resultado = await pool.query<FilaProductoListado>(
    `SELECT id, nombre, precio, stock
     FROM productos
     WHERE cooperativa_id = $1 AND activo = true
     ORDER BY nombre
     LIMIT $2 OFFSET $3`,
    [cooperativaId, PRODUCTOS_POR_PAGINA, desplazamiento],
  );
 
  return resultado.rows.map((producto) => ({
    id: producto.id,
    nombre: producto.nombre,
    precio: Number(producto.precio),
    stock: producto.stock,
  }));
}
