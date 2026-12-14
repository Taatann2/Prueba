#!/usr/bin/env python3
"""Este fork: prepara fotos para Mis fotos (docs/misfotos/) y reescribe su fotos.json con todas las de la carpeta.

    python tizen/preparar_fotos.py "C:\\Users\\taata\\Pictures\\Fotos tele" docs/misfotos 72
"""
import json, os, re, sys
from PIL import Image, ImageFilter, ImageOps, ImageEnhance

src, dst, quality = sys.argv[1], sys.argv[2], int(sys.argv[3])
W, H = 1920, 1080
os.makedirs(dst, exist_ok=True)
names, total = [], 0
for i, name in enumerate(sorted(os.listdir(src))):
    if not re.search(r'\.(jpe?g|png|webp|heic)$', name, re.I):
        continue
    im = Image.open(os.path.join(src, name))
    im = ImageOps.exif_transpose(im).convert('RGB')
    ratio = im.width / im.height
    if abs(ratio / (W / H) - 1) < 0.25:
        out = ImageOps.fit(im, (W, H), Image.LANCZOS)
    else:
        out = ImageOps.fit(im, (W // 4, H // 4), Image.LANCZOS).filter(ImageFilter.GaussianBlur(12)).resize((W, H), Image.LANCZOS)
        out = ImageEnhance.Brightness(out).enhance(0.55)
        whole = ImageOps.contain(im, (W, H), Image.LANCZOS)
        out.paste(whole, ((W - whole.width) // 2, (H - whole.height) // 2))
    stem = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(name)[0].lower()).strip('-')[:40] or 'foto'
    new = '%s.jpg' % stem
    path = os.path.join(dst, new)
    out.save(path, 'JPEG', quality=quality, optimize=True, progressive=True)
    total += os.path.getsize(path)
    names.append(new)
    print('%-45s %5dx%-5d -> %s %d KB' % (name[:45], im.width, im.height, new, os.path.getsize(path) // 1024))
with open(os.path.join(dst, 'fotos.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump({'fotos': names}, f, ensure_ascii=False, indent=2)
    f.write('\n')
print('%d fotos, %d KB en total' % (len(names), total // 1024))
