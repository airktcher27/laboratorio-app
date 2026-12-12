// Ajusta Rescorla-Wagner a tus respuestas en la tarea de alergias.
// En cada ensayo diste un juicio de 0 a 10 ANTES de ver si hubo alergia. El modelo hace lo mismo:
// su predicción es ΣV de las comidas presentes (λ = 1, recortada entre 0 y 1, por 10).
// Se buscan, en una grilla, las tasas de aprendizaje que mejor reproducen tus juicios:
//   a⁺ = α·β⁺ (cuando hay alergia) y a⁻ = α·β⁻ (cuando no la hay).
// Los ensayos de prueba (sin retroalimentación) cuentan para el error, pero no cambian V.

export function ensayosAjustables(ensayos) {
  return ensayos
    .filter((t) => (t.fase === "aprendizaje" || t.fase === "prueba") && typeof t.valoracion === "number" && t.claves)
    .map((t) => ({ claves: String(t.claves).split(""), alergia: t.fase === "aprendizaje" ? !!t.alergia : null, valoracion: t.valoracion, fase: t.fase }));
}

export function predecir(ensayos, aMas, aMenos) {
  const V = {};
  return ensayos.map((t) => {
    const suma = t.claves.reduce((s, c) => s + (V[c] ?? 0), 0);
    const pred = Math.min(1, Math.max(0, suma)) * 10;
    if (t.alergia !== null) {
      const a = t.alergia ? aMas : aMenos;
      const err = (t.alergia ? 1 : 0) - suma;
      for (const c of t.claves) V[c] = (V[c] ?? 0) + a * err;
    }
    return { ...t, prediccion: pred, V: { ...V } };
  });
}

export function ajustar(ensayosOriginales, { paso = 0.02 } = {}) {
  const ensayos = ensayosAjustables(ensayosOriginales);
  if (ensayos.length < 4) throw new Error("Esta sesión no tiene suficientes juicios para ajustar el modelo.");
  let mejor = null;
  for (let aMas = paso; aMas <= 1.00001; aMas += paso) {
    for (let aMenos = paso; aMenos <= 1.00001; aMenos += paso) {
      const p = predecir(ensayos, aMas, aMenos);
      let sse = 0;
      for (const t of p) sse += (t.valoracion - t.prediccion) ** 2;
      if (!mejor || sse < mejor.sse) mejor = { aMas, aMenos, sse };
    }
  }
  const p = predecir(ensayos, mejor.aMas, mejor.aMenos);
  const media = p.reduce((s, t) => s + t.valoracion, 0) / p.length;
  const sst = p.reduce((s, t) => s + (t.valoracion - media) ** 2, 0);
  return {
    aMas: redondear(mejor.aMas),
    aMenos: redondear(mejor.aMenos),
    rmse: Math.sqrt(mejor.sse / p.length),
    r2: sst > 0 ? 1 - mejor.sse / sst : null,
    n: p.length,
    ensayos: p,
    finales: p.at(-1).V,
  };
}

const redondear = (x) => Math.round(x * 100) / 100;
