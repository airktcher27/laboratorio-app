import test from "node:test";
import assert from "node:assert/strict";
import { leerDiseno, simular, DISENOS, leerTipo, prediccionCompuesto } from "../js/rw.js";
import { ajustar, predecir, ensayosAjustables } from "../js/ajuste.js";

const cerca = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`);

test("un ensayo A+ sigue la fórmula ΔV = αβ(λ − ΣV)", () => {
  const r = simular(leerDiseno("1 A+"), { alfa: { A: 0.4 }, betaMas: 0.5, lambda: 1 });
  cerca(r.ensayos[0].V.A, 0.2);
  const r2 = simular(leerDiseno("2 A+"), { alfa: { A: 0.4 }, betaMas: 0.5, lambda: 1 });
  cerca(r2.ensayos[1].V.A, 0.2 + 0.2 * (1 - 0.2));
});

test("adquisición se acerca a λ y extinción vuelve a 0", () => {
  const r = simular(leerDiseno("Adq: 100 A+\nExt: 100 A-"), { alfa: { A: 0.3 }, betaMas: 0.5, betaMenos: 0.5, lambda: 1 });
  assert.ok(r.finFase[0].A > 0.99);
  assert.ok(r.finFase[1].A < 0.01);
});

test("bloqueo: X aprende mucho menos que Y", () => {
  const d = DISENOS.find((x) => x.id === "bloqueo");
  const r = simular(leerDiseno(d.texto), { alfa: d.alfa, betaMas: 0.5, lambda: 1 }, 7);
  const V = r.finFase.at(-1);
  assert.ok(V.X < 0.1, `V(X) = ${V.X}`);
  assert.ok(V.Y > 0.3, `V(Y) = ${V.Y}`);
});

test("inhibición condicionada deja V(X) negativa", () => {
  const d = DISENOS.find((x) => x.id === "inhibicion");
  const r = simular(leerDiseno(d.texto), { alfa: d.alfa, betaMas: 0.5, betaMenos: 0.5 }, 3);
  assert.ok(r.finFase[0].X < -0.3);
  cerca(prediccionCompuesto(r.finFase[0], "AX"), r.finFase[0].A + r.finFase[0].X);
});

test("sobreexpectativa baja A y B en la fase de compuesto", () => {
  const d = DISENOS.find((x) => x.id === "sobreexpectativa");
  const r = simular(leerDiseno(d.texto), { alfa: d.alfa, betaMas: 0.5, betaMenos: 0.5 }, 2);
  assert.ok(r.finFase[1].A < r.finFase[0].A);
  assert.ok(r.finFase[1].B < r.finFase[0].B);
});

test("todos los diseños clásicos se leen y corren", () => {
  for (const d of DISENOS) {
    const r = simular(leerDiseno(d.texto), { alfa: d.alfa });
    assert.ok(r.ensayos.length > 0, d.id);
  }
});

test("lee variantes de escritura y λ por ensayo", () => {
  assert.deepEqual(leerTipo("ab −").estimulos, ["A", "B"]);
  assert.equal(leerTipo("A+0.5").lambda, 0.5);
  const f = leerDiseno("Prueba: X- x10 (en orden)");
  assert.equal(f[0].orden, "orden");
  assert.equal(f[0].bloques[0].n, 10);
  assert.throws(() => leerDiseno("Fase 1: A+"), /cuántas veces/);
  assert.throws(() => leerTipo("A?"), /No entiendo/);
});

test("la misma semilla da el mismo orden", () => {
  const f = leerDiseno("10 A+, 10 B-");
  const a = simular(f, {}, 42).ensayos.map((t) => t.tipo).join();
  const b = simular(f, {}, 42).ensayos.map((t) => t.tipo).join();
  const c = simular(f, {}, 43).ensayos.map((t) => t.tipo).join();
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("el ajuste recupera las tasas de aprendizaje de datos simulados", () => {
  const ensayos = [];
  const tipos = [];
  for (let i = 0; i < 10; i++) tipos.push(["A", true], ["E", false]);
  for (let i = 0; i < 10; i++) tipos.push(["AB", true], ["CD", true], ["E", false]);
  const base = tipos.map(([c, a]) => ({ claves: c.split(""), alergia: a, valoracion: 0, fase: "aprendizaje" }));
  const verdad = predecir(base, 0.3, 0.2);
  for (const [i, t] of verdad.entries()) ensayos.push({ fase: "aprendizaje", claves: tipos[i][0], alergia: tipos[i][1], valoracion: t.prediccion });
  const r = ajustar(ensayos);
  assert.ok(Math.abs(r.aMas - 0.3) <= 0.021, `a+ = ${r.aMas}`);
  assert.ok(r.rmse < 0.2);
  assert.equal(ensayosAjustables([{ fase: "prueba", claves: "B", valoracion: 3 }])[0].alergia, null);
});
