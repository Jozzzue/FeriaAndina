/** Representa un producto agregado al carrito de compras. */
export interface ItemCarrito {
  precio: number;
  cantidad: number;
  descuento?: number;
}

/** Valida que precio, cantidad y descuento de un ítem estén en rangos válidos. */
function validarItem(item: ItemCarrito): number {
  if (!Number.isFinite(item.cantidad) || item.cantidad < 0) {
    throw new Error("Cantidad inválida");
  }
  if (!Number.isFinite(item.precio) || item.precio < 0) {
    throw new Error("Precio inválido");
  }

  const descuento = item.descuento ?? 0;
  if (!Number.isFinite(descuento) || descuento < 0 || descuento > 1) {
    throw new Error("Descuento inválido");
  }

  return descuento;
}

/** Redondea un monto numérico a 2 decimales evitando imprecisiones binarias. */
function redondearADosDecimales(monto: number): number {
  return Math.round((monto + Number.EPSILON) * 100) / 100;
}

/** Calcula el monto total de los ítems del carrito, aplicando descuentos y redondeando a 2 decimales. */
export function calcularTotal(items: readonly ItemCarrito[]): number {
  const total = items.reduce((acumulado, item) => {
    const descuento = validarItem(item);
    return acumulado + item.precio * item.cantidad * (1 - descuento);
  }, 0);

  return redondearADosDecimales(total);
}
