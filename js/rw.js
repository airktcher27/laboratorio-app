// Modelo de Rescorla-Wagner (1972), sin dependencias: lo usan el simulador, el ajuste y las pruebas.
//
//   ΔVᵢ = αᵢ · β · (λ − ΣV)       para cada estímulo i presente en el ensayo
//
// αᵢ  saliencia del estímulo i (0–1)
// β   tasa de aprendizaje del resultado: β⁺ si hay EI (+), β⁻ si no lo hay (−)
// λ   máximo de fuerza asociativa que sostiene el EI (0 cuando no aparece)
// ΣV  suma de la fuerza asociativa de todos los estímulos presentes (la "predicción")

/** Generador pseudoaleatorio con semilla (mulberry32): el mismo número da siempre el mismo orden. */
export function azar(semilla = 1) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function barajar(lista, rnd = Math.random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Lee un tipo de ensayo como "AB+", "X-", "A+" o "AB+0.5" (λ propio para ese ensayo).
 * Los estímulos son letras mayúsculas sueltas.
 */
export function leerTipo(texto) {
  const t = String(texto).trim().toUpperCase().replace(/\s+/g, "");
  const m = /^([A-Z]+)([+\-−])(\d+(?:[.,]\d+)?)?$/.exec(t);
  if (!m) throw new Error(`No entiendo el ensayo «${texto}». Escríbelo como A+, AB+ o X−.`);
  const estimulos = [...new Set(m[1].split(""))];
  const ei = m[2] === "+";
  const lambda = m[3] != null ? Number(m[3].replace(",", ".")) : null;
  return { tipo: estimulos.join("") + (ei ? "+" : "−") + (m[3] ? m[3] : ""), estimulos, ei, lambda };
}

/**
 * Lee el diseño escrito, una fase por línea:
 *   Fase 1: 20 A+
 *   Fase 2: 20 AX+, 20 CY+
 *   Prueba: 10 X- (en orden)
 * "(en orden)" presenta los bloques uno tras otro; por defecto se mezclan al azar.
 */
export function leerDiseno(texto) {
  const fases = [];
  const lineas = String(texto).split(/\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  for (const [i, linea] of lineas.entries()) {
    let nombre = `Fase ${i + 1}`;
    let cuerpo = linea;
    const dos = linea.indexOf(":");
    if (dos >= 0) { nombre = linea.slice(0, dos).trim() || nombre; cuerpo = linea.slice(dos + 1); }
    let orden = "azar";
    if (/\(\s*en orden\s*\)/i.test(cuerpo)) { orden = "orden"; cuerpo = cuerpo.replace(/\(\s*en orden\s*\)/i, ""); }
    const bloques = cuerpo.split(/[,;|]/).map((b) => b.trim()).filter(Boolean).map((b) => {
      const m = /^(\d+)\s*(?:[x×]\s+)?(.+)$/i.exec(b) || /^(.+?)\s*[x×]\s*(\d+)$/i.exec(b);
      if (!m) throw new Error(`En «${nombre}» falta cuántas veces va «${b}». Ejemplo: 20 A+`);
      const [n, tipo] = /^\d+$/.test(m[1]) ? [Number(m[1]), m[2]] : [Number(m[2]), m[1]];
      if (!(n > 0 && n <= 2000)) throw new Error(`En «${nombre}», ${n} no es un número de ensayos válido (1 a 2000).`);
      return { n, ...leerTipo(tipo) };
    });
    if (!bloques.length) throw new Error(`«${nombre}» no tiene ensayos.`);
    fases.push({ nombre, orden, bloques });
  }
  if (!fases.length) throw new Error("Escribe al menos una fase, por ejemplo: Fase 1: 20 A+");
  return fases;
}

export function estimulosDe(fases) {
  const s = new Set();
  for (const f of fases) for (const b of f.bloques) b.estimulos.forEach((e) => s.add(e));
  return [...s].sort();
}

/** Lista de ensayos en el orden en que se presentan. */
export function secuencia(fases, semilla = 1) {
  const rnd = azar(semilla);
  const salida = [];
  for (const [fi, f] of fases.entries()) {
    let lista = [];
    for (const b of f.bloques) for (let k = 0; k < b.n; k++) lista.push(b);
    if (f.orden === "azar") lista = barajar(lista, rnd);
    for (const b of lista) salida.push({ fase: fi, ...b });
  }
  return salida;
}

/**
 * Corre el modelo.
 * p = { lambda, betaMas, betaMenos, alfa: {A: 0.3, ...}, alfaPorDefecto, V0: {A: 0, ...} }
 * Devuelve la fuerza asociativa ensayo a ensayo (después de cada ensayo) y al final de cada fase.
 */
export function simular(fases, p = {}, semilla = 1) {
  const lambda = p.lambda ?? 1;
  const betaMas = p.betaMas ?? 0.5;
  const betaMenos = p.betaMenos ?? 0.5;
  const estimulos = estimulosDe(fases);
  const alfa = (e) => (p.alfa && p.alfa[e] != null ? p.alfa[e] : p.alfaPorDefecto ?? 0.3);
  const V = Object.fromEntries(estimulos.map((e) => [e, p.V0?.[e] ?? 0]));
  const ensayos = [];
  const finFase = fases.map(() => null);
  const orden = secuencia(fases, semilla);
  orden.forEach((t, i) => {
    const suma = t.estimulos.reduce((s, e) => s + V[e], 0);
    const l = t.ei ? (t.lambda ?? lambda) : 0;
    const beta = t.ei ? betaMas : betaMenos;
    const error = l - suma;
    for (const e of t.estimulos) V[e] += alfa(e) * beta * error;
    ensayos.push({ n: i + 1, fase: t.fase, tipo: t.tipo, presentes: t.estimulos, ei: t.ei, prediccion: suma, error, V: { ...V } });
    finFase[t.fase] = { ...V };
  });
  return { estimulos, ensayos, finFase, fases: fases.map((f) => f.nombre) };
}

/** Lo que el modelo predice para un compuesto (p. ej. "AX") con los V finales. */
export function prediccionCompuesto(V, compuesto) {
  return [...new Set(String(compuesto).toUpperCase().replace(/[^A-Z]/g, "").split(""))].reduce((s, e) => s + (V[e] ?? 0), 0);
}

/** Diseños clásicos listos para cargar. Cada uno dice qué predice el modelo y dónde falla. */
export const DISENOS = [
  {
    id: "adquisicion", nombre: "Adquisición",
    texto: "Adquisición: 30 A+",
    alfa: { A: 0.3 },
    explica: "La curva sube rápido al principio y cada vez menos: el cambio es proporcional al error (λ − ΣV), que se achica a medida que A predice el EI.",
    limite: "Con β⁺ y α fijos la curva es siempre negativamente acelerada; no da curvas en forma de S.",
  },
  {
    id: "extincion", nombre: "Extinción",
    texto: "Adquisición: 30 A+\nExtinción: 30 A-",
    alfa: { A: 0.3 },
    explica: "Sin EI, λ = 0 y el error es negativo: V(A) baja hacia cero con la misma forma que subió.",
    limite: "Para el modelo la extinción borra lo aprendido. No explica la recuperación espontánea, la renovación por contexto ni el restablecimiento, que muestran que algo queda.",
  },
  {
    id: "bloqueo", nombre: "Bloqueo (Kamin)",
    texto: "Fase 1: 30 A+\nFase 2: 30 AX+, 30 CY+",
    alfa: { A: 0.3, X: 0.3, C: 0.3, Y: 0.3 },
    explica: "En la fase 2 A ya predice el EI, así que el error con AX es casi cero y X apenas aprende. Y, entrenado con C nuevo, sí aprende: compara V(X) con V(Y).",
    limite: "El modelo no permite que X aprenda en reversa después (desbloqueo retrospectivo o reevaluación de A), algo que sí se observa en humanos.",
  },
  {
    id: "ensombrecimiento", nombre: "Ensombrecimiento",
    texto: "Compuesto: 40 AB+, 40 C+",
    alfa: { A: 0.5, B: 0.15, C: 0.15 },
    explica: "A y B comparten el mismo λ. El más saliente (A) se lleva la mayor parte y B queda por debajo de C, que se entrenó solo con la misma saliencia.",
    limite: "Igual que en el bloqueo, no contempla la recuperación de B si luego se extingue A.",
  },
  {
    id: "inhibicion", nombre: "Inhibición condicionada",
    texto: "Entrenamiento: 40 A+, 40 AX-",
    alfa: { A: 0.3, X: 0.3 },
    explica: "A predice el EI, pero con X el EI no llega: el error con AX es negativo y V(X) se vuelve negativa. X pasa a señalar la ausencia del EI.",
    limite: "Si luego presentas X solo sin EI, el modelo predice que la inhibición se extingue (V(X) sube a 0). En los datos el inhibidor suele conservarse.",
  },
  {
    id: "extincion-inhibidor", nombre: "Extinción del inhibidor",
    texto: "Entrenamiento: 40 A+, 40 AX-\nX solo: 30 X-",
    alfa: { A: 0.3, X: 0.3 },
    explica: "Aquí se ve la predicción que falla: presentar X solo, sin EI, hace que V(X) suba hacia 0 porque λ = 0 y ΣV es negativa.",
    limite: "Zimmer-Hart y Rescorla (1974) encontraron que el inhibidor no se extingue así. Es una de las críticas clásicas al modelo.",
  },
  {
    id: "sobreexpectativa", nombre: "Sobreexpectativa",
    texto: "Por separado: 30 A+, 30 B+\nJuntos: 30 AB+",
    alfa: { A: 0.3, B: 0.3 },
    explica: "A y B predicen el EI cada uno. Juntos predicen el doble (ΣV ≈ 2λ), el error es negativo aunque el EI aparece, y los dos pierden fuerza.",
    limite: "Es una predicción contraintuitiva que se confirmó (Rescorla, 1970); el modelo la da gratis por usar el error compartido.",
  },
  {
    id: "parcial", nombre: "Reforzamiento parcial",
    texto: "Entrenamiento: 40 A+, 20 B+, 20 B-",
    alfa: { A: 0.3, B: 0.3 },
    explica: "Con la mitad de los ensayos sin EI, V(B) oscila alrededor de un valor más bajo (cerca de λ·β⁺/(β⁺+β⁻)).",
    limite: "El efecto de extinción por reforzamiento parcial (lo parcial se extingue más lento) no sale del modelo.",
  },
];
