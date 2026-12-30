import numpy as np
from PIL import Image
NAMES = ['kazimieras', 'martinius', 'baronas', 'mikela', 'zergas', 'dealer']
for n in NAMES:
    for side in ['front', 'back']:
        im = Image.open(f'assets/chars/{n}_{side}.png').convert('RGBA')
        h = int(im.height * 0.56)                      # keep head to upper thigh; chair hides the rest
        a = np.array(im.crop((0, 0, im.width, h))).astype(float)
        fade = int(h * 0.14)                           # soften the cut edge so it sinks behind the seat
        a[h - fade:, :, 3] *= np.linspace(1, 0, fade)[:, None]
        Image.fromarray(a.astype(np.uint8)).save(f'assets/chars/{n}_{side}_upper.png')
        print(n, side, im.width, h)
