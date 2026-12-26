# Makes assets/fonts/: the game's fonts, served with the game instead of by Google.
#
# usage: python tools/make_fonts.py <work-folder>      (needs: pip install fonttools brotli, and node)
#        Run it again when the game's text gets a character it never had (npm test says so), then commit assets/fonts.
#        <work-folder> keeps what it fetches from Google Fonts, about 40 MB, for the next time.
#
# The letters are Google's, unchanged. A Japanese font comes from there in some 120 pieces, by the characters in them: the menu
# fetched 211 files. Here, for each font:
#   latin, kana   the pieces with the letters and the kana, byte for byte: spacing between letters is within a piece
#   game          every other character of the game's text (tools/game_text.mjs), cut from the same font as one file
#   ja-zh         what only the Japanese and Chinese texts add: fetched when such a text is shown
#   rest/         Google's other pieces, for what a player types: one is fetched when a character of it is shown
# fonts.css names the first four, fonts_rest.css the rest. No character is in two of a font's files (fonts of three weights
# aside, which are one file), so it does not matter when the second arrives.
import glob, hashlib, io, json, os, re, shutil, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from fontTools import subset
from fontTools.ttLib import TTFont

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(REPO, 'assets', 'fonts')
GF = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
# family, its folder here, its folder at Google's, the weights the page asks for, what is made of it
FONTS = [
    dict(family='Bebas Neue', dir='bebas-neue', ofl='bebasneue', weights=[400], packs=[], rest=True),
    dict(family='Noto Sans JP', dir='noto-sans-jp', ofl='notosansjp', weights=[400, 700, 900], packs=['game', 'ja-zh'], rest=True, full='notosansjp/NotoSansJP%5Bwght%5D.ttf'),
    dict(family='Reggae One', dir='reggae-one', ofl='reggaeone', weights=[400], packs=['game', 'ja-zh'], rest=True),
    # (the brush: only the big ornaments, kanji of the game's own; nothing typed or translated is set in it)
    dict(family='Yuji Boku', dir='yuji-boku', ofl='yujiboku', weights=[400], packs=['game'], rest=False),
]
# (what Google leaves in its pieces of the rules for setting text)
FEATURES = 'ccmp cjct frac halt kern liga locl mark mkmk palt vert vhal vkrn vpal vrt2'.split()
NEW = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
OLD = 'Mozilla/4.0'  # (a browser from before woff2: it is sent the whole font)


def get(url, to, ua=NEW):
    if not (os.path.exists(to) and os.path.getsize(to)):
        os.makedirs(os.path.dirname(to), exist_ok=True)
        data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': ua}), timeout=120).read()
        with open(to, 'wb') as f: f.write(data)
    return to


def css(font, work, ua, name):
    fam = font['family'].replace(' ', '+') + (':wght@' + ';'.join(map(str, font['weights'])) if len(font['weights']) > 1 else '')
    text = open(get(f'https://fonts.googleapis.com/css2?family={fam}&display=swap', os.path.join(work, font['dir'], name), ua), encoding='utf8').read()
    out = []
    for b in re.findall(r'@font-face \{(.*?)\}', text, re.S):
        r = re.search(r'unicode-range: (.*?);', b)
        out.append((int(re.search(r'font-weight: (\d+);', b)[1]), re.search(r'url\((.*?)\)', b)[1], codes(r[1]) if r else None))
    return out


def codes(text):
    s = set()
    for part in text.split(','):
        a, _, z = part.strip()[2:].partition('-')
        s.update(range(int(a, 16), int(z or a, 16) + 1))
    return s


def ranges(s):
    out, s = [], sorted(s)
    i = 0
    while i < len(s):
        k = i
        while k + 1 < len(s) and s[k + 1] == s[k] + 1: k += 1
        out.append(f'U+{s[i]:X}' + (f'-{s[k]:X}' if k > i else ''))
        i = k + 1
    return ','.join(out)


def cut(source, want, like):
    """The characters `want` of a whole font, as a woff2; the tables that say how to draw at small sizes as in Google's pieces."""
    o = subset.Options(flavor='woff2', layout_features=FEATURES, name_IDs=['*'], notdef_outline=True, recalc_bounds=False, recalc_timestamp=False, glyph_names=False, hinting=True)
    o.drop_tables += ['DSIG']
    f = subset.load_font(source, o)
    s = subset.Subsetter(o); s.populate(unicodes=want); s.subset(f)
    g = TTFont(like)
    for t in ('prep', 'gasp'):
        if t in g: f[t] = g[t]
        elif t in f: del f[t]
    b = io.BytesIO(); f.flavor = 'woff2'; f.save(b)
    return b.getvalue()


def main(work):
    text = json.loads(subprocess.check_output(['node', os.path.join(REPO, 'tools', 'game_text.mjs')]).decode('utf8'))
    sets = {'game': {ord(c) for c in text['game']}, 'ja-zh': {ord(c) for c in text['jaZh']}}
    main_css, rest_css, none, total = [], [], [], {}
    new = OUT + '.new'
    if os.path.exists(new): shutil.rmtree(new)
    for font in FONTS:
        faces = css(font, work, NEW, 'pieces.css')
        urls = list(dict.fromkeys(u for _, u, _ in faces))
        files = [os.path.join(work, font['dir'], 'pieces', f'{i:03d}.woff2') for i in range(len(urls))]
        with ThreadPoolExecutor(6) as ex: list(ex.map(get, urls, files))
        asked = [next(r for _, u, r in faces if u == url) for url in urls]
        drawn = [set(TTFont(p).getBestCmap()) for p in files]
        # Which piece a browser takes a character from: the last one that names it and has it
        owner = {}
        for i, r in enumerate(asked):
            for c in r & drawn[i]: owner[c] = i
        latin, kana = owner[ord('A')], owner.get(ord('ア'))
        # (a character none of them has stays named with the letters or the kana: marks that join others are among them)
        for i in sorted(k for k in (latin, kana) if k is not None):
            for c in asked[i]:
                if not any(c in d for d in drawn): owner[c] = i
        own = {i: {c for c, k in owner.items() if k == i} for i in range(len(files))}
        d = os.path.join(new, font['dir']); os.makedirs(os.path.join(d, 'rest') if font['rest'] and len(files) > 2 else d)

        def rule(out, name, data, chars):
            with open(os.path.join(d, name), 'wb') as f: f.write(data)
            url = f"{font['dir']}/{name}?v={hashlib.sha1(data).hexdigest()[:8]}"
            for w in font['weights']:
                out.append(f"@font-face{{font-family:'{font['family']}';font-weight:{w};font-display:swap;src:url({url}) format('woff2');unicode-range:{ranges(chars)}}}")
            total[name.split('/')[0]] = total.get(name.split('/')[0], 0) + len(data)

        read = lambda i: open(files[i], 'rb').read()
        kept = {i for i in (latin, kana) if i is not None} if font['rest'] else set()
        packed = set()
        if font['packs']:
            whole = get(GF + font['full'], os.path.join(work, font['dir'], 'whole.ttf')) if font.get('full') else get(css(font, work, OLD, 'whole.css')[0][1], os.path.join(work, font['dir'], 'whole.ttf'), OLD)
            check(font['family'], whole, files)
        # In Google's order, the packs before the kana and the letters: Chrome closes up a Japanese full stop and the bracket after it
        # only if the file with the bracket is named before the one with the full stop
        for i in kept: packed |= own[i]
        for p in font['packs']:
            want = (sets[p] & set().union(*drawn)) - packed
            # (a browser sets a line by the first font that names the space: without it the brush kanji stood a tenth of their size aside)
            if not font['rest']: want.add(0x20)
            # (every piece also carries the font's first few letters, unnamed)
            if want: rule(main_css, p + '.woff2', cut(whole, want | set.intersection(*drawn), files[kana]), want); packed |= want
        for i in sorted(kept): rule(main_css, 'latin.woff2' if i == latin else 'kana.woff2', read(i), own[i])
        if font['rest']:
            for i in range(len(files)):
                left = own[i] - packed
                if i not in kept and left: rule(rest_css, f'rest/{i:03d}.woff2' if len(files) > 2 else 'latin-ext.woff2', read(i), left)
        if font['family'] == 'Noto Sans JP': none = sorted((sets['game'] | sets['ja-zh']) - set().union(*drawn) - own[latin] - own[kana])
        shutil.copyfile(get(f"{GF}{font['ofl']}/OFL.txt", os.path.join(work, font['dir'], 'OFL.txt')), os.path.join(d, 'OFL.txt'))
    head = '/* Made by tools/make_fonts.py: do not edit. The fonts are under the SIL Open Font License (OFL.txt beside each). */\n'
    with open(os.path.join(new, 'fonts.css'), 'w', encoding='utf8', newline='\n') as f:
        f.write(head + f'/* in the text of the game, but not in Noto Sans JP (the player\'s own fonts draw it): {ranges(none)} */\n' + '\n'.join(main_css) + '\n')
    with open(os.path.join(new, 'fonts_rest.css'), 'w', encoding='utf8', newline='\n') as f: f.write(head + '\n'.join(rest_css) + '\n')
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.rename(new, OUT)
    for n, b in total.items(): print(f'{b / 1e6:8.2f} MB  {n}')
    print('fonts.css', os.path.getsize(os.path.join(OUT, 'fonts.css')), 'bytes, fonts_rest.css', os.path.getsize(os.path.join(OUT, 'fonts_rest.css')), 'bytes')


def check(family, whole, files):
    """The whole font must be the one the pieces were cut from: the same outlines, widths and weights, letter by letter."""
    F = TTFont(whole); cm = F.getBestCmap()
    def shape(t, g):
        x = t['glyf'][g]; c, e, f = x.getCoordinates(t['glyf']) if x.numberOfContours else ([], [], [])
        v = sorted((str(sorted(v.axes.items())), str(v.coordinates)) for v in t['gvar'].variations.get(g, [])) if 'gvar' in t else None
        return [tuple(p) for p in c], list(e), [b & 1 for b in f], t['hmtx'][g], t['vmtx'][g], v
    for p in files:
        t = TTFont(p)
        for c, g in t.getBestCmap().items():
            if c not in cm or shape(t, g) != shape(F, cm[c]): sys.exit(f'{family}: U+{c:X} is not the same in the whole font and in the piece {p}')


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit('usage: python tools/make_fonts.py <work-folder>')
    main(os.path.abspath(sys.argv[1]))
