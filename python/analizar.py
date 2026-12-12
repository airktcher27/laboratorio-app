"""Analiza los datos del Laboratorio.

Uso:
    python analizar.py laboratorio-ensayos.csv            # resúmenes en pantalla
    python analizar.py laboratorio-ensayos.csv --graficos # y guarda gráficos PNG junto al CSV

El CSV es el que descargas en Resultados → «Ensayos (CSV)»: una fila por ensayo (formato largo).
Necesita: pip install numpy pandas matplotlib
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    from statistics import NormalDist
    _z = NormalDist().inv_cdf
except ImportError:  # pragma: no cover
    _z = None


def d_prima(aciertos: int, n_senal: int, falsas: int, n_ruido: int) -> float:
    """d' con la corrección log-lineal (Hautus, 1995): suma 0,5 a cada celda."""
    h = (aciertos + 0.5) / (n_senal + 1)
    f = (falsas + 0.5) / (n_ruido + 1)
    return _z(h) - _z(f)


def tr_validos(df: pd.DataFrame, minimo: int = 150, maximo: int = 3000) -> pd.DataFrame:
    """Ensayos de prueba correctos con TR entre 150 y 3000 ms (los extremos suelen ser anticipaciones o distracciones)."""
    return df[(df["fase"] == "prueba") & (df["correcto"] == True) & df["rt"].between(minimo, maximo)]


def por_condicion(df: pd.DataFrame) -> pd.DataFrame:
    prueba = df[df["fase"] == "prueba"]
    tr = tr_validos(df).groupby(["sesion", "condicion"])["rt"].mean().unstack()
    acierto = prueba.groupby(["sesion", "condicion"])["correcto"].mean().unstack() * 100
    return tr.add_prefix("TR_").join(acierto.add_prefix("aciertos%_")).round(1)


def resumen_tr(df):
    v = tr_validos(df)
    return v.groupby("sesion")["rt"].agg(["count", "mean", "median", "std"]).round(1)


def resumen_stroop(df):
    t = por_condicion(df)
    if {"TR_incongruente", "TR_congruente"} <= set(t.columns):
        t["efecto_stroop_ms"] = t["TR_incongruente"] - t["TR_congruente"]
    return t


def resumen_flanker(df):
    t = por_condicion(df)
    if {"TR_incongruente", "TR_congruente"} <= set(t.columns):
        t["efecto_flanker_ms"] = t["TR_incongruente"] - t["TR_congruente"]
    return t


def resumen_gonogo(df):
    p = df[df["fase"] == "prueba"]
    filas = []
    for s, g in p.groupby("sesion"):
        go, nogo = g[g["condicion"] == "go"], g[g["condicion"] == "nogo"]
        filas.append({"sesion": s,
                      "comision_%": 100 * nogo["rt"].notna().mean() if len(nogo) else np.nan,
                      "omision_%": 100 * go["rt"].isna().mean() if len(go) else np.nan,
                      "TR_go": go.loc[go["correcto"] == True, "rt"].mean()})
    return pd.DataFrame(filas).set_index("sesion").round(1)


def resumen_nback(df):
    p = df[(df["fase"] == "prueba") & (df.get("contable", True) == True)]
    filas = []
    for s, g in p.groupby("sesion"):
        senal, ruido = g[g["objetivo"] == True], g[g["objetivo"] != True]
        hits, fa = (senal["resp"] == "si").sum(), (ruido["resp"] == "si").sum()
        filas.append({"sesion": s, "n": g["n"].iloc[0] if "n" in g else np.nan,
                      "aciertos_%": 100 * hits / max(1, len(senal)), "falsas_alarmas_%": 100 * fa / max(1, len(ruido)),
                      "d_prima": d_prima(hits, len(senal), fa, len(ruido))})
    return pd.DataFrame(filas).set_index("sesion").round(2)


def resumen_drm(df):
    p = df[df["fase"] == "prueba"].copy()
    p["dijo_si"] = p["resp"] == "si"
    t = p.groupby(["sesion", "tipo"])["dijo_si"].mean().unstack() * 100
    return t.round(1).rename(columns=lambda c: f"%si_{c}")


def resumen_alergias(df, graficos_en: Path | None = None):
    from rescorla_wagner import ajustar_alergias
    filas = []
    for s, g in df.groupby("sesion"):
        prueba = g[g["fase"] == "prueba"].set_index("claves")["valoracion"]
        fila = {"sesion": s, **{f"juicio_{k}": v for k, v in prueba.items()}}
        try:
            r = ajustar_alergias(g)
            fila |= {"a_mas": r["a_mas"], "a_menos": r["a_menos"], "rmse": round(r["rmse"], 2), "r2": None if r["r2"] is None else round(r["r2"], 2)}
            if graficos_en:
                import matplotlib.pyplot as plt
                ens = g[g["fase"].isin(["aprendizaje", "prueba"])].dropna(subset=["valoracion"])
                fig, ax = plt.subplots(figsize=(9, 4))
                ax.plot(range(1, len(ens) + 1), ens["valoracion"], "o-", alpha=0.6, label="Tus juicios")
                ax.plot(range(1, len(ens) + 1), r["prediccion"], linewidth=2.5, label=f"RW (a⁺={r['a_mas']}, a⁻={r['a_menos']})")
                ax.set(xlabel="Ensayo", ylabel="Juicio (0-10)", title=f"Alergias · {s}")
                ax.legend(); fig.tight_layout(); fig.savefig(graficos_en / f"alergias-{s}.png", dpi=130); plt.close(fig)
        except Exception as e:  # sesiones muy cortas
            fila["ajuste"] = str(e)
        filas.append(fila)
    return pd.DataFrame(filas).set_index("sesion")


RESUMENES = {"tr": resumen_tr, "stroop": resumen_stroop, "flanker": resumen_flanker, "gonogo": resumen_gonogo,
             "nback": resumen_nback, "drm": resumen_drm}


def histogramas(df: pd.DataFrame, carpeta: Path):
    import matplotlib.pyplot as plt
    for exp, g in df.groupby("experimento"):
        v = tr_validos(g) if "correcto" in g else g
        if len(v) < 5 or exp == "alergias":
            continue
        fig, ax = plt.subplots(figsize=(7, 3.5))
        if v["condicion"].notna().any():
            for c, gc in v.groupby("condicion"):
                ax.hist(gc["rt"], bins=20, alpha=0.55, label=str(c))
            ax.legend()
        else:
            ax.hist(v["rt"], bins=20)
        ax.set(xlabel="TR (ms)", ylabel="Ensayos", title=f"{exp}: tiempos de reacción (correctos)")
        fig.tight_layout(); fig.savefig(carpeta / f"tr-{exp.replace(':', '-')}.png", dpi=130); plt.close(fig)


def main(ruta: str, graficos: bool = False):
    df = pd.read_csv(ruta)
    carpeta = Path(ruta).resolve().parent
    pd.set_option("display.width", 140)
    for exp, g in df.groupby("experimento"):
        print(f"\n=== {exp} · {g['sesion'].nunique()} sesión(es), {len(g)} ensayos ===")
        if exp == "alergias":
            print(resumen_alergias(g, carpeta if graficos else None))
        elif exp in RESUMENES:
            print(RESUMENES[exp](g))
        else:  # diseños propios
            print(por_condicion(g) if g["condicion"].notna().any() else g.groupby("sesion")["rt"].describe().round(1))
    if graficos:
        histogramas(df, carpeta)
        print(f"\nGráficos guardados en {carpeta}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    main(sys.argv[1], "--graficos" in sys.argv)
