#!/usr/bin/env python3
"""Create a review-only candidate from the existing PSR /about/ HTML.
Never overwrite the input or deploy. The original illustrations and links stay intact.
Usage: python3 tools/update-tactical-promo.py ORIGINAL.html CANDIDATE.html
"""
from pathlib import Path
from html import escape
import base64, json, sys
root = Path(__file__).resolve().parents[1]
source, output = map(Path, sys.argv[1:3])
if source.resolve() == output.resolve() or output.exists():
    raise SystemExit("Use a new output file; do not overwrite the original")
text = source.read_text(encoding="utf-8")
if 'https://wiparena.ru/about/' not in text or text.count('</main>') != 1 or text.count('</style>') != 1 or 'id="tactical-magic-preview"' in text:
    raise SystemExit("Unexpected PSR promo source; stopped")
catalog = json.loads((root / 'docs/tactical-ability-copy.json').read_text())
cards = []
for faction, label in [('human','Люди'),('dwarf','Гномы'),('elf','Эльфы'),('lizard','Ящеры')]:
    entry = catalog[faction]
    if faction == 'lizard':
        asset = root / 'public/art/spells/ability-venom.webp'
        mime = 'image/webp'
    else:
        asset = root / 'public/art/spells' / ('ability-' + entry['id'] + '-art.webp')
        mime = 'image/webp'
    encoded = base64.b64encode(asset.read_bytes()).decode('ascii')
    cards.append(f'<article class="tactical-card"><img src="data:{mime};base64,{encoded}" alt="" loading="lazy"><div><small>{label}</small><h3>{escape(entry["name"])}</h3><p>{escape(entry["desc"])}</p></div></article>')
css = '''
.tactical-magic{max-width:1500px;margin:auto;padding:20px 6% 44px}.tactical-magic h2{margin-top:10px}.tactical-magic>.tactical-note{max-width:850px}.tactical-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.tactical-card{display:grid;grid-template-columns:96px minmax(0,1fr);align-items:start;padding:18px;gap:16px}.tactical-card img{width:96px;height:96px;aspect-ratio:1/1;object-fit:contain;object-position:center}.tactical-card div{padding:0}.tactical-card h3{font:600 24px/1.15 Georgia,serif;color:#eed39a;margin:7px 0 10px}.tactical-card p{max-width:none;margin:0;font-size:15px}.tactical-tide{margin:18px 0 0;padding:20px}.tactical-tide p{max-width:850px;margin:8px 0 0}@media(max-width:720px){.tactical-cards{grid-template-columns:1fr}.tactical-card{grid-template-columns:72px minmax(0,1fr);padding:12px;gap:12px}.tactical-card img{width:72px;height:72px}.tactical-card h3{font-size:21px}}
'''
section = '<section id="tactical-magic-preview" class="tactical-magic" aria-label="Новые умения народов"><small>Готовящееся обновление</small><h2>Четыре народа — четыре тактики</h2><p class="tactical-note">Новые национальные умения проходят испытания. Точные числовые значения будут закреплены после проверки баланса. Действующие правила пока не заменены.</p><div class="tactical-cards">' + ''.join(cards) + '</div><article class="tactical-tide"><strong>Прилив</strong><p>Преобразует камни одного цвета в другой, кроме обсидиана. Преобразованные камни участвуют в комбинациях, но не пополняют запас маны. Каскады заклинания не приносят эликсиров и свитков.</p></article></section>'
result = text.replace('</style>', css + '</style>').replace('</main>', section + '</main>')
assert result.replace(css, '', 1).replace(section, '', 1) == text
output.write_text(result, encoding='utf-8')
print(f"PSR_PROMO_CANDIDATE_OK {output}")
