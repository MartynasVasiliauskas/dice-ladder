import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

NAMES = {1: 'kazimieras', 2: 'martinius', 3: 'baronas', 4: 'mikela', 5: 'zergas', 6: 'dealer'}
PANELS = {'front': (0, 589), 'back': (592, 1180), 'portrait': (1183, 1772)}

def cutout(panel):
    a = np.asarray(panel.convert('RGB')).astype(np.int16)
    mx, mn = a.max(axis=2), a.min(axis=2)
    # Flat grey backdrop: low colour spread, mid brightness.
    bg_like = ((mx - mn) < 14) & (mx > 95) & (mx < 165)
    # Flood-fill only the backdrop that touches the panel edge.
    lab, _ = ndi.label(bg_like)
    edge_ids = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    edge_ids = edge_ids[edge_ids != 0]
    backdrop = np.isin(lab, edge_ids)
    fg = ~backdrop
    fg = ndi.binary_opening(fg, iterations=2)
    lab2, n2 = ndi.label(fg)
    sizes = ndi.sum(fg, lab2, range(1, n2 + 1))
    keep = lab2 == (np.argmax(sizes) + 1)              # the character is the largest blob
    keep = ndi.binary_fill_holes(keep)
    keep = ndi.binary_erosion(keep, iterations=1)      # trim grey fringe
    alpha = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
    out = panel.convert('RGBA'); out.putalpha(alpha)
    return out

for i, name in NAMES.items():
    sheet = Image.open(f'assets/source/{i}.webp').convert('RGB')
    for key, (x0, x1) in PANELS.items():
        panel = sheet.crop((x0 + 6, 6, x1 - 6, sheet.height - 6))
        if key == 'portrait':
            panel.save(f'assets/chars/{name}_portrait.png'); continue
        out = cutout(panel)
        bbox = out.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        out = out.crop(bbox)
        out.save(f'assets/chars/{name}_{key}.png')
        print(name, key, out.size, 'opaque %.2f' % (np.asarray(out)[..., 3] > 0).mean())
