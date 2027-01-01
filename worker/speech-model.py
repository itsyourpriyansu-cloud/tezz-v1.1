"""Turns the files of a Whisper model, as its makers give them, into the one file that whisper.cpp reads. Needs only numpy. The server's setup runs it once.
   python3 -I worker/speech-model.py <folder with model.safetensors, config.json, vocab.json> <mel_filters.npz> <out.bin>
The order of the bytes is the one of convert-h5-to-ggml.py in whisper.cpp (MIT)."""
import json
import struct
import sys
from pathlib import Path

import numpy as np

folder, filters, out = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
config, vocab = (json.loads((folder / name).read_text(encoding='utf8')) for name in ('config.json', 'vocab.json'))

# model.safetensors: the length of a list, the list as JSON, then all numbers one after the other.
raw = np.memmap(folder / 'model.safetensors', dtype=np.uint8, mode='r')
start = 8 + int.from_bytes(raw[:8].tobytes(), 'little')
parts = {name: part for name, part in json.loads(raw[8:start].tobytes()).items() if name != '__metadata__'}


def numbers(part):
    begin, end = part['data_offsets']
    kind = {'F32': np.float32, 'F16': np.float16}[part['dtype']]
    return np.frombuffer(raw[start + begin:start + end].tobytes(), kind).reshape(part['shape'])


# The same parts have other names in whisper.cpp.
IN_A_LAYER = {
    'self_attn.q_proj': 'attn.query', 'self_attn.k_proj': 'attn.key', 'self_attn.v_proj': 'attn.value', 'self_attn.out_proj': 'attn.out', 'self_attn_layer_norm': 'attn_ln',
    'encoder_attn.q_proj': 'cross_attn.query', 'encoder_attn.k_proj': 'cross_attn.key', 'encoder_attn.v_proj': 'cross_attn.value', 'encoder_attn.out_proj': 'cross_attn.out',
    'encoder_attn_layer_norm': 'cross_attn_ln', 'fc1': 'mlp.0', 'fc2': 'mlp.2', 'final_layer_norm': 'mlp_ln',
}
ALONE = {
    'encoder.layer_norm.weight': 'encoder.ln_post.weight', 'encoder.layer_norm.bias': 'encoder.ln_post.bias',
    'decoder.layer_norm.weight': 'decoder.ln.weight', 'decoder.layer_norm.bias': 'decoder.ln.bias',
    'encoder.embed_positions.weight': 'encoder.positional_embedding', 'decoder.embed_positions.weight': 'decoder.positional_embedding',
    'decoder.embed_tokens.weight': 'decoder.token_embedding.weight',
}


def renamed(name):
    name = name.removeprefix('model.')
    side, kind, *rest = name.split('.')
    if kind == 'layers':
        return f"{side}.blocks.{rest[0]}.{IN_A_LAYER['.'.join(rest[1:-1])]}.{rest[-1]}"
    return ALONE.get(name, name)


# The word list writes every byte as a letter that can be seen. Here they become bytes again.
seen = [*range(33, 127), *range(161, 173), *range(174, 256)]
byte_of = {chr(b): b for b in seen} | {chr(256 + i): b for i, b in enumerate(b for b in range(256) if b not in seen)}

with open(out, 'wb') as file:
    def whole(*values):
        file.write(struct.pack(f'{len(values)}i', *values))

    whole(0x67676D6C, config['vocab_size'], config['max_source_positions'],
          config['d_model'], config['encoder_attention_heads'], config['encoder_layers'], config.get('max_target_positions') or 448,
          config['d_model'], config['decoder_attention_heads'], config['decoder_layers'], config['num_mel_bins'], 1)
    with np.load(filters) as given:
        bank = given[f"mel_{config['num_mel_bins']}"].astype(np.float32)
    whole(*bank.shape)
    file.write(bank.tobytes())
    whole(len(vocab))
    for word in sorted(vocab, key=vocab.get):
        letters = bytes(byte_of[c] for c in word)
        whole(len(letters))
        file.write(letters)
    for name, part in parts.items():
        if name == 'proj_out.weight':                            # the same numbers as the word list's
            continue
        name, data = renamed(name), numbers(part).squeeze()
        if name in ('encoder.conv1.bias', 'encoder.conv2.bias'):
            data = data.reshape(-1, 1)
        full = data.ndim < 2 or name.endswith(('conv1.bias', 'conv2.bias', 'positional_embedding'))      # these stay exact, the rest gets half the size
        key = name.encode()
        whole(data.ndim, len(key), 0 if full else 1, *reversed(data.shape))
        file.write(key)
        file.write(data.astype(np.float32 if full else np.float16).tobytes())
print('Made', out, Path(out).stat().st_size, 'bytes')
