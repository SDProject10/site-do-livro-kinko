#!/usr/bin/env python3
"""Separa um vídeo de referência em fotos com o segundo marcado e mede cada uma.

Uso: python3 referencias/separar.py VIDEO [--nome NOME] [--fps 2] [--corte 0.3]
             [--ate SEGUNDOS] [--recorte L:A:X:Y] [--tapar L:A:X:Y]

Salva em referencias/NOME/:
  fotos/      uma foto a cada 1/fps s, mais o primeiro quadro de cada corte
  folhas/     as mesmas fotos reunidas em folhas de contato
  fotos.csv   medidas de cada foto (luz, cor, movimento)
  cenas.csv   início, fim e duração de cada cena, e qual cena ela repete
  medidas.md  resumo das medidas
Precisa de FFmpeg 5.1+, numpy e Pillow.
"""
import argparse, csv, re, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONTE = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
REPETE = 14.0  # diferença média (0-255) abaixo da qual duas cenas são "a mesma"


def fonte(tam):
    try:
        return ImageFont.truetype(FONTE, tam)
    except OSError:
        return ImageFont.load_default(tam)


def marca(t):
    ms = round(t * 1000)
    return f"{ms // 60000:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def extrair(video, pasta, fps, corte, ate, limpeza):
    """Devolve [(arquivo, segundo, é_corte)] com o tempo real de cada quadro."""
    log = pasta / "tempos.txt"
    escolha = (f"isnan(prev_selected_t)+gt(floor(t*{fps}+0.001),floor(prev_selected_t*{fps}+0.001))"
               f"+gt(scene,{corte})")
    # `scene` compara com o quadro anterior do vídeo, não com a última foto.
    filtro = f"setpts=PTS-STARTPTS,{limpeza}select='{escolha}',metadata=print:file=tempos.txt"
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *(["-t", str(ate)] if ate else []), "-i", str(video), "-map", "0:v:0",
                    "-vf", filtro, "-fps_mode", "passthrough", "-q:v", "2", "%06d.jpg"],
                   check=True, cwd=pasta)
    tempos = [float(x) for x in re.findall(r"pts_time:([\d.]+)", log.read_text())]
    notas = [float(x) for x in re.findall(r"scene_score=([\d.]+)", log.read_text())]
    arquivos = sorted(pasta.glob("*.jpg"))
    if not arquivos or not len(arquivos) == len(tempos) == len(notas):
        sys.exit(f"Fotos ({len(arquivos)}) e tempos ({len(tempos)}) não batem; nada foi salvo.")
    return [(a, t, i > 0 and n > corte) for i, (a, t, n) in enumerate(zip(arquivos, tempos, notas))]


def paleta(im, n=5):
    q = im.resize((96, 96)).quantize(n, method=Image.Quantize.MEDIANCUT)
    p = q.getpalette()
    return ["#%02x%02x%02x" % tuple(p[i * 3:i * 3 + 3]) for _, i in sorted(q.getcolors(), reverse=True)]


def medir(im):
    a = np.asarray(im.resize((160, 90)), dtype=float)
    y = a @ [0.2126, 0.7152, 0.0722]
    mx, mn = a.max(2), a.min(2)
    return {
        "brilho": round(y.mean() / 2.55, 1),
        "contraste": round((np.percentile(y, 95) - np.percentile(y, 5)) / 2.55, 1),
        "sombras_pct": round((y < 40).mean() * 100, 1),
        "altas_luzes_pct": round((y > 215).mean() * 100, 1),
        "saturacao": round(np.mean((mx - mn) / np.maximum(mx, 1)) * 100, 1),
        "quente_frio": round((a[..., 0].mean() - a[..., 2].mean()) / 2.55, 1),  # + quente, - frio
        "luz_esq_dir": round((y[:, 80:].mean() - y[:, :80].mean()) / 2.55, 1),  # + direita mais clara
        "paleta": " ".join(paleta(im)),
    }


def miniatura(im):
    return np.asarray(im.resize((32, 18)), dtype=float)


def marcar(im, texto):
    """Põe a faixa com o tempo abaixo da imagem, sem cobrir nada dela."""
    tam = max(16, min(im.size) // 24)
    f = fonte(tam)
    while f.getlength(texto) > im.width - tam and tam > 9:
        tam -= 1
        f = fonte(tam)
    novo = Image.new("RGB", (im.width, im.height + tam * 2), "black")
    novo.paste(im, (0, 0))
    ImageDraw.Draw(novo).text((tam // 2, im.height + tam // 2), texto, font=f, fill="#ffd84a")
    return novo


def folhas(fotos, pasta):
    w, h = Image.open(fotos[0]).size
    cols = 4 if w >= h else 6
    lin = 4 if w >= h else 3
    cw = 1920 // cols
    ch = round(h * cw / w)
    for k in range(0, len(fotos), cols * lin):
        lote = fotos[k:k + cols * lin]
        folha = Image.new("RGB", (cw * cols, ch * -(-len(lote) // cols)), "black")
        for i, f in enumerate(lote):
            folha.paste(Image.open(f).resize((cw, ch)), (i % cols * cw, i // cols * ch))
        folha.save(pasta / f"folha_{k // (cols * lin) + 1:03d}.jpg", quality=88)


def gravar_csv(arq, linhas):
    with open(arq, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, linhas[0].keys())
        w.writeheader()
        w.writerows(linhas)


def area(texto):
    if not re.fullmatch(r"\d+:\d+:\d+:\d+", texto):
        raise argparse.ArgumentTypeError("use L:A:X:Y, por exemplo 670:1020:113:24")
    return texto


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("video", type=Path)
    p.add_argument("--nome")
    p.add_argument("--fps", type=float, default=2, help="fotos por segundo (padrão: 2)")
    p.add_argument("--corte", type=float, default=0.3, help="sensibilidade do corte, 0-1; menor acha mais")
    p.add_argument("--ate", type=float, help="analisa só os primeiros SEGUNDOS")
    p.add_argument("--recorte", type=area, help="área do vídeo na tela, L:A:X:Y em pixels")
    p.add_argument("--tapar", type=area, help="cobre de preto L:A:X:Y (dentro do recorte)")
    o = p.parse_args()
    limpeza = f"crop={o.recorte}," if o.recorte else ""
    if o.tapar:
        l, a, x, y = o.tapar.split(":")
        limpeza += f"drawbox={x}:{y}:{l}:{a}:black:fill,"
    video = o.video.resolve()
    if not video.is_file():
        sys.exit(f"Vídeo não encontrado: {video}")
    if o.fps <= 0:
        sys.exit("--fps precisa ser maior que zero")
    nome = re.sub(r"[^\w-]+", "-", o.nome or video.stem).strip("-").lower() or "video"
    saida = Path(__file__).resolve().parent / nome
    if saida.exists():
        sys.exit(f"{saida} já existe; use --nome para não sobrescrever.")
    sonda = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                            "stream=r_frame_rate,duration:format=duration", "-of", "default=nw=1", str(video)],
                           check=True, capture_output=True, text=True).stdout
    duracoes = [float(x) for x in re.findall(r"^duration=([\d.]+)", sonda, re.M)]

    with tempfile.TemporaryDirectory() as tmp:
        quadros = extrair(video, Path(tmp), o.fps, o.corte, o.ate, limpeza)
        duracao = max(min(duracoes[0] if duracoes else 0, o.ate or float("inf")), quadros[-1][1])
        (saida / "fotos").mkdir(parents=True)
        (saida / "folhas").mkdir()
        linhas, minis, prontas, cena, anterior = [], [], [], 1, None
        for i, (arq, t, corte) in enumerate(quadros, 1):
            cena += corte
            im = Image.open(arq).convert("RGB")
            mini = miniatura(im)
            mov = "" if anterior is None or corte else round(np.abs(mini - anterior).mean(), 1)
            anterior = mini
            destino = saida / "fotos" / f"{i:04d}_{marca(t).replace(':', 'm')}s.jpg"
            marcar(im, f"{marca(t)}  cena {cena}{'  CORTE' if corte else ''}").save(destino, quality=92)
            linhas.append({"foto": destino.name, "segundo": f"{t:.3f}", "cena": cena,
                           "corte": int(corte), "movimento": mov, **medir(im)})
            minis.append(mini)
            prontas.append(destino)
    folhas(prontas, saida / "folhas")
    gravar_csv(saida / "fotos.csv", linhas)

    cenas, meio = [], {}
    for c in range(1, cena + 1):
        ids = [i for i, l in enumerate(linhas) if l["cena"] == c]
        ini = float(linhas[ids[0]]["segundo"])
        fim = float(linhas[ids[-1] + 1]["segundo"]) if ids[-1] + 1 < len(linhas) else duracao
        meio[c] = minis[ids[len(ids) // 2]]
        dist = {k: np.abs(meio[c] - m).mean() for k, m in meio.items() if k != c}
        igual = min(dist, key=dist.get) if dist else None
        media = lambda k: round(float(np.mean([linhas[i][k] for i in ids])), 1)
        movs = [linhas[i]["movimento"] for i in ids if linhas[i]["movimento"] != ""]
        cenas.append({"cena": c, "inicio": f"{ini:.3f}", "fim": f"{fim:.3f}", "duracao": f"{fim - ini:.3f}",
                      "fotos": len(ids), "brilho": media("brilho"), "contraste": media("contraste"),
                      "saturacao": media("saturacao"), "quente_frio": media("quente_frio"),
                      "movimento": round(float(np.mean(movs)), 1) if movs else "",
                      "parecida_com": igual if igual and dist[igual] < REPETE else "",
                      "paleta": linhas[ids[len(ids) // 2]]["paleta"]})
    gravar_csv(saida / "cenas.csv", cenas)

    d = [float(c["duracao"]) for c in cenas]
    md = [f"# Medidas: {nome}", "",
          f"- Duração: {duracao:.2f} s, {len(linhas)} fotos, {len(cenas)} cenas",
          f"- Cena média {np.mean(d):.2f} s, mediana {np.median(d):.2f} s, menor {min(d):.2f} s, maior {max(d):.2f} s",
          "- Cortes detectados por mudança brusca; fusões lentas podem escapar e flashes podem contar como corte.",
          "", "| Cena | Início | Duração | Brilho | Contraste | Saturação | Quente/frio | Movimento | Parecida com | Paleta |",
          "|" + "---|" * 10]
    md += [f"| {c['cena']} | {marca(float(c['inicio']))} | {float(c['duracao']):.2f} s | {c['brilho']} | {c['contraste']} "
           f"| {c['saturacao']} | {c['quente_frio']} | {c['movimento']} | {c['parecida_com']} | {c['paleta']} |" for c in cenas]
    (saida / "medidas.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"{len(linhas)} fotos, {len(cenas)} cenas, {duracao:.2f} s -> {saida}")


if __name__ == "__main__":
    main()
