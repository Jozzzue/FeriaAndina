import type { Producto } from "../types";
import styles from "./TarjetaProducto.module.css";

interface TarjetaProductoProps {
  producto: Producto;
}

const formateadorPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

/**
 * Muestra el nombre, precio en pesos y disponibilidad de un producto.
 *
 * @param props Producto que se presentará en la tarjeta.
 * @example <TarjetaProducto producto={producto} />
 */
export function TarjetaProducto({ producto }: TarjetaProductoProps) {
  const sinStock = producto.stock === 0;

  return (
    <article className={styles.tarjeta}>
      <h2 className={styles.nombre}>{producto.nombre}</h2>
      {sinStock ? (
        <p className={styles.sinStock}>Sin stock</p>
      ) : (
        <>
          <p className={styles.precio}>{formateadorPesos.format(producto.precio)}</p>
          <p className={styles.stock}>Stock disponible: {producto.stock}</p>
        </>
      )}
    </article>
  );
}
