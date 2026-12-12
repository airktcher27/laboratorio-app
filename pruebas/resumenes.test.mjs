import test from "node:test";
import assert from "node:assert/strict";
import { EXPERIMENTOS, parametrosDe } from "../js/experimentos/index.js";
import { secuenciaNback } from "../js/experimentos/nback.js";
import { dprima, z } from "../js/experimentos/comun.js";
import { desdeDiseno, disenoVacio, leerOpciones, leerEstimulos } from "../js/experimentos/propio.js";
import { ensayosCSV, resumenCSV, limpiarEnsayo } from "../js/csv.js";

const exp = (id) => EXPERIMENTOS.find((e) => e.id === id);
const val = (r, clave) => r.find((m) => m.clave === clave)?.valor;

test("z y d′", () => {
  assert.ok(Math.abs(z(0.975) - 1.96) < 0.001);
  assert.ok(dprima(9, 10, 1, 10) > 1.5);
  assert.equal(dprima(0, 0, 0, 10), null);
});

test("Stroop: efecto = TR incongruente − TR congruente", () => {
  const ts = [];
  for (let i = 0; i < 10; i++) ts.push({ fase: "prueba", condicion: "congruente", correcto: true, rt: 500 });
  for (let i = 0; i < 10; i++) ts.push({ fase: "prueba", condicion: "incongruente", correcto: true, rt: 600 });
  ts.push({ fase: "prueba", condicion: "incongruente", correcto: false, rt: 300 });
  ts.push({ fase: "practica", condicion: "congruente", correcto: true, rt: 2000 });
  const r = exp("stroop").resumir(ts);
  assert.equal(val(r, "efecto"), 100);
  assert.equal(val(r, "tr_congruente"), 500);
});

test("Go/No-go cuenta comisiones", () => {
  const ts = [
    { fase: "prueba", condicion: "go", resp: "si", correcto: true, rt: 300 },
    { fase: "prueba", condicion: "go", resp: "no", correcto: false, rt: null },
    { fase: "prueba", condicion: "nogo", resp: "si", correcto: false, rt: 250 },
    { fase: "prueba", condicion: "nogo", resp: "no", correcto: true, rt: null },
  ];
  const r = exp("gonogo").resumir(ts);
  assert.equal(val(r, "comision"), 50);
  assert.equal(val(r, "omision"), 50);
});

test("n-back: la secuencia tiene la proporción de objetivos y no repite por accidente", () => {
  for (const n of [1, 2, 3]) {
    const s = secuenciaNback(n, 60, 0.3);
    s.forEach((x, i) => {
      if (i >= n) assert.equal(x.objetivo, x.letra === s[i - n].letra, `posición ${i}`);
    });
    const obj = s.filter((x) => x.objetivo).length;
    assert.equal(obj, Math.round((60 - n) * 0.3));
  }
});

test("alergias: índice de bloqueo = D − B", () => {
  const ts = [
    { fase: "aprendizaje", claves: "A", alergia: true, valoracion: 9 },
    { fase: "prueba", claves: "B", valoracion: 3 },
    { fase: "prueba", claves: "D", valoracion: 8 },
  ];
  const r = exp("alergias").resumir(ts, { diseno: "bloqueo" });
  assert.equal(val(r, "bloqueo"), 5);
});

test("DRM: falso reconocimiento de la crítica", () => {
  const ts = [
    { fase: "prueba", tipo: "critica", resp: "si", confianza: 3 },
    { fase: "prueba", tipo: "critica", resp: "no" },
    { fase: "prueba", tipo: "estudiada", resp: "si" },
    { fase: "prueba", tipo: "control", resp: "no" },
  ];
  const r = exp("drm").resumir(ts);
  assert.equal(val(r, "falsa_critica"), 50);
  assert.equal(val(r, "aciertos"), 100);
});

test("todos los experimentos tienen parámetros válidos y una métrica principal", () => {
  for (const e of EXPERIMENTOS) {
    const p = parametrosDe(e, {});
    for (const x of e.parametros) assert.notEqual(p[x.clave], undefined, `${e.id}.${x.clave}`);
    const r = e.resumir([], p, {});
    assert.ok(r.some((m) => m.principal), e.id);
  }
  assert.equal(parametrosDe(exp("tr"), { ensayos: 99999 }).ensayos, 300);
});

test("experimentos propios: opciones y estímulos", () => {
  assert.deepEqual(leerOpciones("f=Sí, espacio=Seguir").map((o) => o.tecla), ["f", " "]);
  assert.equal(leerEstimulos("a | b | c\n# comentario\nd")[1].correcta, null);
  const e = desdeDiseno(disenoVacio());
  const r = e.resumir([{ fase: "prueba", correcta: "Sí", resp: "Sí", correcto: true, rt: 400, condicion: "animal" }]);
  assert.equal(val(r, "precision"), 100);
});

test("CSV largo y de resumen", () => {
  const s = { id: "s1", experimento: "tr", fecha: 0, participante: "yo", ensayos: [{ fase: "prueba", rt: 300, resp: "a,b" }], resumen: [{ clave: "tr_media", valor: 300 }], parametros: { ensayos: 1 } };
  const c = ensayosCSV([s]);
  assert.ok(c.startsWith("﻿sesion,experimento"));
  assert.ok(c.includes('"a,b"'));
  assert.ok(resumenCSV([s]).includes("p_ensayos"));
  const t = limpiarEnsayo({ trial_type: "html-keyboard-response", response: "f", rt: 321.7, stimulus: "<b>x</b>", guardar: true, internal_node_id: "0-1" });
  assert.deepEqual(t, { rt: 322, tecla: "f" });
});
