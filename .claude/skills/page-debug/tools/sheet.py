"""Contact sheets of a walk's screenshots. python sheet.py <folder> [columns] [cell width] [per sheet] [pattern]"""
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
folder = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3; cw = int(sys.argv[3]) if len(sys.argv) > 3 else 640; per = int(sys.argv[4]) if len(sys.argv) > 4 else 9
files = sorted(f for f in glob.glob(os.path.join(folder, sys.argv[5] if len(sys.argv) > 5 else '[0-9]*.jpg')) if not os.path.basename(f).startswith('sheet-'))
font = ImageFont.truetype('arial.ttf', 15)
for s in range(0, len(files), per):
    part = files[s:s + per]
    ims = [Image.open(f).convert('RGB') for f in part]
    ch = round(cw * ims[0].height / ims[0].width)
    rows = (len(part) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (cw + 8) + 8, rows * (ch + 28) + 8), (120, 120, 130))
    d = ImageDraw.Draw(sheet)
    for i, im in enumerate(ims):
        x, y = 8 + (i % cols) * (cw + 8), 8 + (i // cols) * (ch + 28)
        d.text((x + 2, y), os.path.basename(part[i])[:-4], fill='white', font=font)
        sheet.paste(im.resize((cw, ch), Image.LANCZOS), (x, y + 20))
    sheet.save(os.path.join(folder, f'sheet-{s // per + 1}.jpg'), quality=82)
print(len(files), 'shots', (len(files) + per - 1) // per, 'sheets', folder)
