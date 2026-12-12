"""Rescorla-Wagner en Python: el mismo modelo del simulador del Laboratorio.

    ΔV_i = α_i · β · (λ − ΣV)

Úsalo como módulo:
    from rescorla_wagner import leer_diseno, simular, graficar, ajustar_alergias

o córrelo directo para ver el bloqueo de Kamin:
    python rescorla_wagner.py

Necesita: pip install numpy pandas matplotlib
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

import numpy as np
import pandas as pd


@dataclass
class Bloque:
    n: int
    estimulos: str          # "AX"
    ei: bool                # True si hay estímulo incondicionado (+)
    lam: float | None = None


@dataclass
class Fase:
    nombre: str
    bloques: list[Bloque]
    azar: bool = True


def leer_diseno(texto: str) -> list[Fase]:
    """Lee el mismo formato que la app: 'Fase 1: 30 A+\\nFase 2: 30 AX+, 30 CY+ (en orden)'."""
    fases = []
    for i, linea in enumerate(l.strip() for l in texto.splitlines()):
        if not linea or linea.startswith("#"):
            continue
        nombre, _, cuerpo = linea.partition(":") if ":" in linea else (f"Fase {i + 1}", "", linea)
        azar = not re.search(r"\(\s*en orden\s*\)", cuerpo, re.I)
        cuerpo = re.sub(r"\(\s*en orden\s*\)", "", cuerpo, flags=re.I)
        bloques = []
        for b in filter(None, (x.strip() for x in re.split(r"[,;|]", cuerpo))):
            m = re.fullmatch(r"(\d+)\s*(?:[x×]\s+)?([A-Za-z]+)\s*([+\-−])\s*([\d.,]+)?", b)
            if not m:
                raise ValueError(f"No entiendo «{b}». Escríbelo como 20 A+ o 10 AX-")
            n, est, signo, lam = m.groups()
            bloques.append(Bloque(int(n), "".join(dict.fromkeys(est.upper())), signo == "+",
                                  float(lam.replace(",", ".")) if lam else None))
        fases.append(Fase(nombre.strip(), bloques, azar))
    return fases


def secuencia(fases: list[Fase], semilla: int = 1) -> list[tuple[int, Bloque]]:
    rng = np.random.default_rng(semilla)
    salida = []
    for i, f in enumerate(fases):
        lista = [b for b in f.bloques for _ in range(b.n)]
        if f.azar:
            rng.shuffle(lista)
        salida += [(i, b) for b in lista]
    return salida


def simular(fases: list[Fase], alfa: dict[str, float] | None = None, beta_mas: float = 0.5,
            beta_menos: float = 0.5, lam: float = 1.0, alfa_por_defecto: float = 0.3,
            semilla: int = 1) -> pd.DataFrame:
    """Devuelve una fila por ensayo con la predicción (ΣV), el error y V de cada estímulo después del ensayo."""
    alfa = alfa or {}
    estimulos = sorted({e for f in fases for b in f.bloques for e in b.estimulos})
    V = {e: 0.0 for e in estimulos}
    filas = []
    for n, (fi, b) in enumerate(secuencia(fases, semilla), start=1):
        suma = sum(V[e] for e in b.estimulos)
        l = (lam if b.lam is None else b.lam) if b.ei else 0.0
        beta = beta_mas if b.ei else beta_menos
        error = l - suma
        for e in b.estimulos:
            V[e] += alfa.get(e, alfa_por_defecto) * beta * error
        filas.append({"ensayo": n, "fase": fases[fi].nombre, "tipo": b.estimulos + ("+" if b.ei else "-"),
                      "prediccion": suma, "error": error, **{f"V_{e}": V[e] for e in estimulos}})
    return pd.DataFrame(filas)


def graficar(datos: pd.DataFrame, titulo: str = "Rescorla-Wagner", ax=None):
    import matplotlib.pyplot as plt
    ax = ax or plt.subplots(figsize=(9, 4.5))[1]
    for col in [c for c in datos.columns if c.startswith("V_")]:
        ax.plot(datos["ensayo"], datos[col], label=f"V({col[2:]})", linewidth=2)
    for x in datos.groupby("fase", sort=False)["ensayo"].min().iloc[1:]:
        ax.axvline(x - 0.5, color="gray", linestyle=":", linewidth=1)
    ax.axhline(0, color="black", linewidth=0.6)
    ax.set(xlabel="Ensayo", ylabel="Fuerza asociativa V", title=titulo)
    ax.legend()
    return ax


# ---------- Ajuste a la tarea de alergias ----------

def predecir_alergias(ensayos: pd.DataFrame, a_mas: float, a_menos: float) -> np.ndarray:
    """Predicción del modelo (0-10) para cada juicio, en el orden en que se dieron.
    Los ensayos de aprendizaje actualizan V después del juicio; los de prueba no."""
    V: dict[str, float] = {}
    pred = []
    for claves, fase, alergia in ensayos[["claves", "fase", "alergia"]].itertuples(index=False):
        suma = sum(V.get(c, 0.0) for c in claves)
        pred.append(min(1.0, max(0.0, suma)) * 10)
        if fase == "aprendizaje":
            hubo = str(alergia).lower() in ("true", "1")
            a = a_mas if hubo else a_menos
            err = (1.0 if hubo else 0.0) - suma
            for c in claves:
                V[c] = V.get(c, 0.0) + a * err
    return np.array(pred)


def ajustar_alergias(ensayos: pd.DataFrame, paso: float = 0.02) -> dict:
    """Busca en una grilla a⁺ = α·β⁺ y a⁻ = α·β⁻ que minimizan el error cuadrático con tus juicios."""
    ens = ensayos[ensayos["fase"].isin(["aprendizaje", "prueba"])].dropna(subset=["valoracion"])
    y = ens["valoracion"].to_numpy(float)
    grilla = np.arange(paso, 1 + 1e-9, paso)
    mejor = min(((np.sum((y - predecir_alergias(ens, am, an)) ** 2), am, an) for am in grilla for an in grilla))
    sse, am, an = mejor
    sst = np.sum((y - y.mean()) ** 2)
    return {"a_mas": round(am, 2), "a_menos": round(an, 2), "rmse": float(np.sqrt(sse / len(y))),
            "r2": float(1 - sse / sst) if sst > 0 else None, "n": len(y),
            "prediccion": predecir_alergias(ens, am, an)}


if __name__ == "__main__":
    import matplotlib.pyplot as plt
    bloqueo = leer_diseno("Fase 1: 30 A+\nFase 2: 30 AX+, 30 CY+")
    datos = simular(bloqueo)
    print(datos.groupby("fase", sort=False).last().filter(like="V_").round(3))
    print("\nX quedó bloqueada: V(X) es mucho menor que V(Y), aunque los dos se emparejaron igual con el EI.")
    graficar(datos, "Bloqueo de Kamin")
    plt.tight_layout()
    plt.show()
