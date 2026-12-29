"""Gera exemplo/fotos/cartaz.jpg, um cartaz inventado. uso: python3 testes/faz-cartaz.py /caminho/fonte.ttf (precisa do Pillow)"""
from PIL import Image, ImageDraw, ImageFont
import pathlib, sys
i = Image.new('RGB', (900, 1200), '#0a3266'); d = ImageDraw.Draw(i)
for y, t, n, c in [(110, 'FEIRA', 190, '#ffd34d'), (310, 'DE NATAL', 150, 'white'), (560, 'Sábado, 26 de dezembro', 62, 'white'), (660, 'Das 9h às 18h', 62, 'white'), (760, 'Entrada livre', 62, 'white'),
                   (930, 'Praça Inventada, 100', 56, '#ffd34d'), (1040, 'Informações na portaria', 48, 'white')]: d.text((70, y), t, font=ImageFont.truetype(sys.argv[1], n), fill=c)
i.save(pathlib.Path(__file__).parent.parent / 'exemplo/fotos/cartaz.jpg', quality=88)
