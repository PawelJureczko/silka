"""Tworzy miniatury WebP do katalogu ćwiczeń z animacji public/gifs/*.gif.

Uruchomienie (wymaga Pillow): python3 scripts/exercise-thumbnails.py
Kadr to kwadrat wokół sylwetki ze wszystkich klatek, a obraz pochodzi z klatki środkowej.
"""
import os
from PIL import Image, ImageChops, ImageSequence

SOURCE = 'public/gifs'
TARGET = 'public/gifs/thumbs'
SIZE = 160
PADDING = 16

os.makedirs(TARGET, exist_ok=True)
for name in sorted(os.listdir(SOURCE)):
    if not name.endswith('.gif'):
        continue
    image = Image.open(os.path.join(SOURCE, name))
    frames = [frame.convert('RGB') for frame in ImageSequence.Iterator(image)]
    background = frames[0].getpixel((2, 2))
    box = None
    for frame in frames:
        mask = ImageChops.difference(frame, Image.new('RGB', frame.size, background)).convert('L').point(lambda v: 255 if v > 18 else 0)
        found = mask.getbbox()
        if found:
            box = found if box is None else (min(box[0], found[0]), min(box[1], found[1]), max(box[2], found[2]), max(box[3], found[3]))
    left, top, right, bottom = box or (0, 0, *image.size)
    side = max(right - left, bottom - top) + 2 * PADDING
    cx, cy = (left + right) / 2, (top + bottom) / 2
    crop = (round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2))
    # Kadr może wychodzić poza obraz; brakujące pola wypełnia tło animacji.
    canvas = Image.new('RGB', (side, side), background)
    region = (max(crop[0], 0), max(crop[1], 0), min(crop[2], image.size[0]), min(crop[3], image.size[1]))
    canvas.paste(frames[len(frames) // 2].crop(region), (region[0] - crop[0], region[1] - crop[1]))
    canvas.resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(TARGET, name[:-4] + '.webp'), 'WEBP', quality=72, method=6)
