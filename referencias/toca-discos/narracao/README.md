# Narração com o Voicebox

Feita com o [Voicebox](https://github.com/jamiepine/voicebox) (código aberto, roda na própria máquina), a partir do
texto de [roteiro.md](../roteiro.md). As vozes são sintéticas e não copiam ninguém.

```sh
git clone https://github.com/jamiepine/voicebox && cd voicebox
uv venv --python 3.12 venv && . venv/bin/activate      # o motor Kokoro não aceita Python 3.13
# instalar backend/requirements.txt e, com --no-deps, backend/requirements-nodeps.txt
# (linacodec e Zipvoice só servem ao LuxTTS, que fala apenas inglês, e podem ficar de fora)
python -m backend.main --port 17493 &
python narra.py dora kokoro pf_dora                     # ou: alex kokoro pm_alex
python monta.py dora                                    # junta as frases com as pausas e mostra os tempos
```

Na primeira vez, o Voicebox baixa os modelos de `huggingface.co` e `us.aws.cdn.hf.co`.

A legenda (`legenda.py`) usa o texto do roteiro e os tempos por palavra da transcrição do próprio Voicebox (`/transcribe` com
`timestamps=words`, salvo como `dora.json`). Os MP3 saem do WAV com `loudnorm=I=-14:TP=-1.5`.
