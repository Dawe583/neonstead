"""Run from repository root with Python, Pillow and a C++17 compiler."""
import re
import subprocess
import tempfile
from pathlib import Path
from PIL import Image

source = Path('src/entities/pixelArt.ts').read_text()
actors = re.findall(r'^  (\w+): \{\n    skin: (.*?)^  \},', source, re.M | re.S)
assert len(actors) == 8
colors = ' '.join(c for _, body in actors for c in re.findall("mid: '#(......)'", body)[:7])
with tempfile.TemporaryDirectory() as tmp:
    exe = tmp + '/baker'
    subprocess.run(['g++', '-O3', '-std=c++17', 'tools/field.cpp', '-o', exe], check=True)
    props = Image.new('RGBA', (240,728))
    raw = subprocess.check_output([exe, 'props'])
    offset = 0
    for row in range(7):
        w, h = (28,32) if row else (40,52)
        size = w*h*256
        for variant in range(3):
            im = Image.frombytes('RGBA', (w*8,h*8), raw[offset:offset+size])
            props.paste(im.resize((w*2,h*2), Image.Resampling.LANCZOS), (variant*80,row*104))
            offset += size
    assert offset == len(raw)
    props.save('src/scenes/assets/props.webp', lossless=True)

    with subprocess.Popen([exe], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        proc.stdin.write(colors.encode() + b'\n')
        proc.stdin.close()
        sheet = Image.new('RGBA', (1280, 768))
        for actor, (name, _) in enumerate(actors):
            print(name, flush=True)
            for direction in range(4):
                for frame in (0, 1, 3, 4):
                    im = Image.frombytes('RGBA', (256, 384), proc.stdout.read(256*384*4))
                    im = im.resize((64, 96), Image.Resampling.LANCZOS)
                    sheet.paste(im, ((direction*5+frame)*64, actor*96))
                    if frame == 0:
                        sheet.paste(im, ((direction*5+2)*64, actor*96))
        assert proc.wait() == 0
        sheet.save('src/scenes/assets/field.webp', lossless=True)
