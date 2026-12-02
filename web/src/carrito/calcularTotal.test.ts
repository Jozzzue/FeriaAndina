import { describe, expect, it } from "vitest";
import { calcularTotal } from "./calcularTotal";

describe("calcularTotal", () => {
  it("devuelve cero para un carrito vacío", () => {
    expect(calcularTotal([])).toBe(0);
  });

  it("aplica el descuento al precio según la cantidad", () => {
    expect(calcularTotal([{ precio: 19.99, cantidad: 3, descuento: 0.1 }])).toBe(53.97);
  });

  it("lanza un error si una cantidad es negativa", () => {
    expect(() => calcularTotal([{ precio: 100, cantidad: -1 }])).toThrow(
      new Error("Cantidad inválida"),
    );
  });
});
