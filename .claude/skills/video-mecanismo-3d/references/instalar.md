# Instalar

Testado em Linux x86_64, sem placa de vídeo. Verifique antes o que já existe.

```sh
apt-get install -y ffmpeg fonts-dejavu-core clang-20
pip install numpy scipy pillow trimesh shapely manifold3d python-fcl oidn tbb OpenEXR
```

## Bloodshot (motor 3D)

`git clone https://github.com/anomalyco/bloodshot`, instale os pacotes de `docs/setup.md` e rode `./scripts/bloodshot setup`.
Testado no commit `c524d08d`. Se uma versão nova recusar `mecanismo_filme.blood`, volte a esse commit. `export MOTOR=` com o caminho do clone.

## Voicebox (voz)

```sh
git clone https://github.com/jamiepine/voicebox && cd voicebox
uv venv --python 3.12 venv && . venv/bin/activate        # o Kokoro não aceita Python 3.13
grep -v 'k2-fsa\|linacodec\|Zipvoice\|^#\|en_core_web_sm\|^torch' backend/requirements.txt | sed 's/ *# .*//' > /tmp/vb.txt
uv pip install 'torch>=2.10' 'torchaudio>=2.10' -r /tmp/vb.txt pip \
  https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
uv pip install --no-deps -r backend/requirements-nodeps.txt
HF_HUB_DISABLE_XET=1 python -m backend.main --port 17493 &
for m in kokoro whisper-small; do curl -XPOST localhost:17493/models/download -H 'content-type: application/json' -d "{\"model_name\":\"$m\"}"; done
```

As linhas removidas servem só ao LuxTTS, que fala inglês. `narra.py` usa também `soundfile`, já presente nesse ambiente.
Baixe um modelo de cada vez: vários juntos deram erro 429. Veja o andamento em `GET /models/status`.

## Rede restrita

Em ambientes que bloqueiam sites, os modelos do Voicebox precisam de `huggingface.co` e `us.aws.cdn.hf.co`; a busca de patentes, de
`patents.google.com`. Peça a liberação pela ferramenta do ambiente, explicando para quê. PyTorch vem do PyPI; `download.pytorch.org` não é necessário.
