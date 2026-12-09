import { describe, expect, it } from "vitest";
import { calcularTotal } from "./calcularTotal";

describe("calcularTotal", () => {
  it("devuelve 0 para un carrito vacío", () => {
    expect(calcularTotal([])).toBe(0);
  });

  it("calcula el total de un producto con descuento y redondea a 2 decimales", () => {
    expect(
      calcularTotal([{ precio: 100, cantidad: 2, descuento: 0.15 }]),
    ).toBe(999);

    expect(
      calcularTotal([{ precio: 19.99, cantidad: 3, descuento: 0.1 }]),
    ).toBe(53.97);
  });

  it("calcula el total de múltiples productos con y sin descuento", () => {
    expect(
      calcularTotal([
        { precio: 50, cantidad: 2 },
        { precio: 33.33, cantidad: 1, descuento: 0.25 },
      ]),
    ).toBe(125);
  });

  it('lanza "Cantidad inválida" si algún producto tiene cantidad negativa', () => {
    expect(() =>
      calcularTotal([{ precio: 50, cantidad: -1 }]),
    ).toThrow("Cantidad inválida");
  });

  it('lanza "Precio inválido" si algún producto tiene precio negativo', () => {
    expect(() =>
      calcularTotal([{ precio: -10, cantidad: 1 }]),
    ).toThrow("Precio inválido");
  });

  it('lanza "Descuento inválido" si el descuento está fuera del rango [0, 1]', () => {
    expect(() =>
      calcularTotal([{ precio: 100, cantidad: 1, descuento: -0.1 }]),
    ).toThrow("Descuento inválido");

    expect(() =>
      calcularTotal([{ precio: 100, cantidad: 1, descuento: 1.2 }]),
    ).toThrow("Descuento inválido");
  });
});
