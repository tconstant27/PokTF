"""
Convertit des cartes de Pokémon Essentials (RPG Maker XP) en cartes Tiled pour le jeu web.

  python scripts/convert-essentials.py "C:/chemin/vers/Pokemon Essentials v22"

Prérequis : pip install pillow rubymarshal

Ce que fait le script :
  - lit Data/MapXXX.rxdata, Tilesets.rxdata et map_connections.dat ;
  - découpe chaque tileset en images de 1024 tuiles max (limite des navigateurs mobiles)
    et pré-calcule les 48 variantes de chaque autotile (eau, sable, fleurs…) ;
  - écrit public/maps/<id>.json (format Tiled) avec les calques sol / decor / dessus,
    un calque "collisions" calculé avec les règles de RPG Maker, les portes (warp),
    les PNJ (npc) et les décors animés (deco : portes, arbres coupables…) ;
  - écrit les raccords entre cartes (bords de route) dans public/maps/connections.json ;
  - copie les planches de personnages utilisées dans public/characters/.

La liste MAPS ci-dessous choisit les cartes à convertir et leur identifiant dans le jeu.
ATTENTION : relancer le script ÉCRASE les cartes .json correspondantes.
"""
import json
import os
import shutil
import struct
import sys

from PIL import Image
from rubymarshal.reader import load

# Essentials map id -> (identifiant du jeu, nom affiché)
MAPS = {
    2: ('bourg-depart', 'Bourg-Départ'),
    3: ('maison-joueur', 'Maison'),
    4: ('labo', 'Laboratoire'),
    8: ('maison-voisine', 'Maison voisine'),
    5: ('route-1', 'Route 1'),
    6: ('maison-route-1', 'Maison de la Route 1'),
    7: ('ville-cedolan', 'Cédolan'),
    9: ('centre-pokemon', 'Centre Pokémon'),
    10: ('arene-cedolan', 'Arène de Cédolan'),
}

# PNJ à ajouter sur les cartes converties : (nom de l'objet npc, x, y). Leur comportement
# (dresseur, répliques…) est décrit dans src/data/maps/<carte>.js
EXTRA_NPCS = {
    'route-1': [('momo', 14, 13), ('vincc', 26, 12)],
}
# Planches à copier en plus de celles utilisées par les cartes (joueur, dresseurs du jeu…)
EXTRA_CHARACTERS = ['trainer_POKEMONTRAINER_Red', 'boy_run', 'trainer_YOUNGSTER', 'trainer_COOLTRAINER_M',
                    'trainer_ROCKETBOSS', 'NPC 01', 'NPC 12']

T = 32
CHUNK = 1024  # tuiles par image de tileset
TERRAIN_GRASS = {2, 10}
TERRAIN_LEDGE = 1

# Table officielle de RPG Maker XP : quarts de tuile (1..48) pour chacun des 48 motifs d'autotile
AUTOTILE_TABLE = [
    [27, 28, 33, 34], [5, 28, 33, 34], [27, 6, 33, 34], [5, 6, 33, 34],
    [27, 28, 33, 12], [5, 28, 33, 12], [27, 6, 33, 12], [5, 6, 33, 12],
    [27, 28, 11, 34], [5, 28, 11, 34], [27, 6, 11, 34], [5, 6, 11, 34],
    [27, 28, 11, 12], [5, 28, 11, 12], [27, 6, 11, 12], [5, 6, 11, 12],
    [25, 26, 31, 32], [25, 6, 31, 32], [25, 26, 31, 12], [25, 6, 31, 12],
    [15, 16, 21, 22], [15, 16, 21, 12], [15, 16, 11, 22], [15, 16, 11, 12],
    [29, 30, 35, 36], [29, 30, 11, 36], [5, 30, 35, 36], [5, 30, 11, 36],
    [39, 40, 45, 46], [5, 40, 45, 46], [39, 6, 45, 46], [5, 6, 45, 46],
    [25, 30, 31, 36], [15, 16, 45, 46], [13, 14, 19, 20], [13, 14, 19, 12],
    [17, 18, 23, 24], [17, 18, 11, 24], [41, 42, 47, 48], [5, 42, 47, 48],
    [37, 38, 43, 44], [37, 6, 43, 44], [13, 18, 19, 24], [13, 14, 43, 44],
    [37, 42, 43, 48], [17, 18, 47, 48], [13, 18, 43, 48], [1, 2, 7, 8],
]
DIRS = {2: 'down', 4: 'left', 6: 'right', 8: 'up'}


def s(v):
    return v.decode('utf-8', 'replace') if isinstance(v, bytes) else str(v)


def table(userdef):
    """RPG::Table -> (xsize, ysize, zsize, liste d'entiers)."""
    raw = bytes(userdef._private_data)
    _, xs, ys, zs, n = struct.unpack('<5i', raw[:20])
    return xs, ys, zs, list(struct.unpack(f'<{n}h', raw[20:20 + 2 * n]))


def slug(name):
    keep = ''.join(c if c.isalnum() else '-' for c in name.lower())
    return '-'.join(p for p in keep.split('-') if p)


class Converter:
    def __init__(self, ess_root, out_root):
        self.ess = ess_root
        self.out = out_root
        self.data = os.path.join(ess_root, 'Data')
        self.gfx = os.path.join(ess_root, 'Graphics')
        self.tilesets = load(open(os.path.join(self.data, 'Tilesets.rxdata'), 'rb'))
        self.ts_cache = {}
        self.characters = set()

    # ------------------------------------------------------------------ tilesets
    def tileset(self, ts_id):
        if ts_id in self.ts_cache:
            return self.ts_cache[ts_id]
        a = self.tilesets[ts_id].attributes
        name = s(a['@tileset_name'])
        key = slug(name)
        out_dir = os.path.join(self.out, 'public', 'tilesets', 'essentials')
        os.makedirs(out_dir, exist_ok=True)
        passages = table(a['@passages'])[3]
        priorities = table(a['@priorities'])[3]
        terrain = table(a['@terrain_tags'])[3]

        # Autotiles : 7 x 48 motifs
        auto = Image.new('RGBA', (8 * T, 42 * T), (0, 0, 0, 0))
        for i, an in enumerate(a['@autotile_names']):
            an = s(an)
            if not an:
                continue
            src = Image.open(os.path.join(self.gfx, 'Autotiles', an + '.png')).convert('RGBA')
            for p in range(48):
                idx = i * 48 + p
                dx, dy = (idx % 8) * T, (idx // 8) * T
                if src.height == T:  # autotile "simple" (une seule tuile, éventuellement animée)
                    auto.paste(src.crop((0, 0, T, T)), (dx, dy))
                    continue
                for q, quarter in enumerate(AUTOTILE_TABLE[p]):
                    qx, qy = ((quarter - 1) % 6) * 16, ((quarter - 1) // 6) * 16
                    auto.paste(src.crop((qx, qy, qx + 16, qy + 16)), (dx + (q % 2) * 16, dy + (q // 2) * 16))
        auto_file = f'{key}-autotiles.png'
        auto.save(os.path.join(out_dir, auto_file))

        # Tuiles normales découpées en morceaux de 1024
        img = Image.open(os.path.join(self.gfx, 'Tilesets', name + '.png')).convert('RGBA')
        total = (img.height // T) * 8
        chunks = []
        for c in range((total + CHUNK - 1) // CHUNK):
            rows = min(CHUNK, total - c * CHUNK) // 8
            part = img.crop((0, c * (CHUNK // 8) * T, 8 * T, c * (CHUNK // 8) * T + rows * T))
            fn = f'{key}-{c + 1}.png'
            part.save(os.path.join(out_dir, fn))
            chunks.append((fn, rows * 8, part.size))

        def props(tile_id):
            p = []
            if tile_id >= len(passages):
                return p
            if terrain[tile_id] in TERRAIN_GRASS:
                p.append({'name': 'herbes', 'type': 'bool', 'value': True})
            if terrain[tile_id] == TERRAIN_LEDGE:
                p.append({'name': 'corniche', 'type': 'bool', 'value': True})
            if passages[tile_id] & 0x0F == 0x0F:
                p.append({'name': 'collision', 'type': 'bool', 'value': True})
            if passages[tile_id] & 0x80:  # drapeau "comptoir" de RPG Maker
                p.append({'name': 'comptoir', 'type': 'bool', 'value': True})
            return p

        info = {
            'key': key, 'name': name, 'auto_file': auto_file, 'chunks': chunks,
            'passages': passages, 'priorities': priorities, 'terrain': terrain, 'props': props,
        }
        self.ts_cache[ts_id] = info
        return info

    def tiled_tilesets(self, ts):
        """Tilesets Tiled d'une carte + fonction id Essentials -> gid."""
        out = []
        gid = 1
        tiles = [{'id': p, 'properties': ts['props'](48 + p)} for p in range(336) if ts['props'](48 + p)]
        out.append({'firstgid': gid, 'name': f"{ts['key']}-autotiles", 'image': f"../tilesets/essentials/{ts['auto_file']}",
                    'imagewidth': 8 * T, 'imageheight': 42 * T, 'tilewidth': T, 'tileheight': T, 'columns': 8,
                    'tilecount': 336, 'margin': 0, 'spacing': 0, 'tiles': tiles})
        gid += 336
        firsts = []
        for c, (fn, count, size) in enumerate(ts['chunks']):
            firsts.append(gid)
            tiles = []
            for i in range(count):
                p = ts['props'](384 + c * CHUNK + i)
                if p:
                    tiles.append({'id': i, 'properties': p})
            out.append({'firstgid': gid, 'name': fn[:-4], 'image': f'../tilesets/essentials/{fn}',
                        'imagewidth': size[0], 'imageheight': size[1], 'tilewidth': T, 'tileheight': T,
                        'columns': 8, 'tilecount': count, 'margin': 0, 'spacing': 0, 'tiles': tiles})
            gid += count
        coll_gid = gid
        out.append({'firstgid': coll_gid, 'name': 'collision', 'image': '../tilesets/collision.png',
                    'imagewidth': T, 'imageheight': T, 'tilewidth': T, 'tileheight': T, 'columns': 1,
                    'tilecount': 1, 'margin': 0, 'spacing': 0,
                    'tiles': [{'id': 0, 'properties': [{'name': 'collision', 'type': 'bool', 'value': True}]}]})

        def to_gid(t):
            if t < 48:
                return 0
            if t < 384:
                return 1 + (t - 48)
            idx = t - 384
            return firsts[idx // CHUNK] + idx % CHUNK

        return out, to_gid, coll_gid

    # ------------------------------------------------------------------ cartes
    def convert(self, mid, game_id, title):
        m = load(open(os.path.join(self.data, f'Map{mid:03d}.rxdata'), 'rb')).attributes
        w, h = m['@width'], m['@height']
        _, _, zs, data = table(m['@data'])
        ts = self.tileset(m['@tileset_id'])
        tilesets, to_gid, coll_gid = self.tiled_tilesets(ts)
        pas, pri = ts['passages'], ts['priorities']

        layers = {}
        def put(name, i, gid):
            layers.setdefault(name, [0] * (w * h))[i] = gid
        collision = [0] * (w * h)
        for y in range(h):
            for x in range(w):
                i = y * w + x
                for z in range(zs):
                    t = data[z * w * h + i]
                    if not t:
                        continue
                    if pri[t] > 0:
                        put('dessus' if z < 2 else 'dessus2', i, to_gid(t))
                    else:
                        put(['sol', 'decor', 'decor2'][z], i, to_gid(t))
                # Règle de passage de RPG Maker XP (du calque le plus haut au plus bas)
                blocked = False
                for z in (2, 1, 0):
                    t = data[z * w * h + i]
                    if not t:
                        continue
                    if pas[t] & 0x0F == 0x0F:
                        blocked = True
                        break
                    if pri[t] == 0:
                        break
                if blocked:
                    collision[i] = coll_gid

        objects = []
        npcs = {}
        def obj(type_, name, ox, oy, **props):
            o = {'id': len(objects) + 1, 'name': name, 'type': type_, 'x': ox * T, 'y': oy * T,
                 'width': T, 'height': T, 'rotation': 0, 'visible': True}
            if props:
                o['properties'] = [{'name': k, 'type': 'bool' if isinstance(v, bool) else 'int' if isinstance(v, int) else 'string', 'value': v}
                                   for k, v in props.items()]
            objects.append(o)

        for ev_id, ev in sorted(m['@events'].items(), key=lambda kv: int(kv[0])):
            ea = ev.attributes
            page = ea['@pages'][0].attributes
            g = page['@graphic'].attributes
            cname = s(g['@character_name'])
            cmds = [(c.attributes['@code'], c.attributes['@parameters']) for c in page['@list']]
            transfers = [p for code, p in cmds if code == 201 and p[0] == 0]
            texts = [s(p[0]) for code, p in cmds if code in (101, 401)]
            ex, ey = ea['@x'], ea['@y']
            ename = s(ea['@name'])

            if len(transfers) == 1 and not texts and page['@trigger'] in (1, 2):
                _, tmap, tx, ty, tdir, _ = transfers[0]
                target = MAPS.get(tmap, (None,))[0]
                props = {'map': target or '', 'x': tx, 'y': ty}
                if tdir in DIRS:
                    props['facing'] = DIRS[tdir]
                obj('warp', ename, ex, ey, **props)
                collision[ey * w + ex] = 0  # une porte doit rester accessible

            if cname.startswith('doors') or cname.startswith('Object tree'):
                self.characters.add(cname)
                row = {2: 0, 4: 1, 6: 2, 8: 3}.get(g['@direction'], 0)
                obj('deco', ename, ex, ey, sprite=f'characters/{cname}.png', frame=row * 4 + g['@pattern'],
                    solide=cname.startswith('Object tree'))
            elif cname.startswith('NPC') or cname.startswith('trainer_') or cname == 'phone001':
                self.characters.add(cname)
                key = slug(ename) or f'pnj-{ev_id}'
                obj('npc', key, ex, ey)
                npcs[key] = {'sprite': f'characters/{cname}.png', 'facing': DIRS.get(g['@direction'], 'down'),
                             'source': ename}
            elif 'sign' in ename.lower() and texts:
                txt = ' '.join(t.replace('\\w[signskin]', '').strip() for t in texts)
                obj('sign', ename, ex, ey, texte=txt)

        for (name, nx, ny) in EXTRA_NPCS.get(game_id, []):
            obj('npc', name, nx, ny)

        tl = []
        lid = 1
        for name in ('sol', 'decor', 'decor2', 'dessus', 'dessus2'):
            if name in layers:
                tl.append({'id': lid, 'name': name, 'type': 'tilelayer', 'x': 0, 'y': 0, 'width': w, 'height': h,
                           'opacity': 1, 'visible': True, 'data': layers[name]})
                lid += 1
        tl.append({'id': lid, 'name': 'collisions', 'type': 'tilelayer', 'x': 0, 'y': 0, 'width': w, 'height': h,
                   'opacity': 0.4, 'visible': False, 'data': collision})
        tl.append({'id': lid + 1, 'name': 'objets', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
                   'opacity': 1, 'visible': True, 'objects': objects})
        tmap = {
            'compressionlevel': -1, 'type': 'map', 'version': '1.10', 'tiledversion': '1.10.2',
            'orientation': 'orthogonal', 'renderorder': 'right-down', 'infinite': False,
            'width': w, 'height': h, 'tilewidth': T, 'tileheight': T,
            'nextlayerid': lid + 2, 'nextobjectid': len(objects) + 1, 'layers': tl, 'tilesets': tilesets,
            'properties': [{'name': 'nom', 'type': 'string', 'value': title}],
        }
        os.makedirs(os.path.join(self.out, 'public', 'maps'), exist_ok=True)
        with open(os.path.join(self.out, 'public', 'maps', f'{game_id}.json'), 'w', encoding='utf-8') as f:
            json.dump(tmap, f, ensure_ascii=False)
        return {'id': game_id, 'name': title, 'npcs': npcs, 'width': w, 'height': h}

    def connections(self):
        raw = load(open(os.path.join(self.data, 'map_connections.dat'), 'rb'))
        out = []
        for c in raw:
            m1, e1, o1, m2, e2, o2 = [s(v) if isinstance(v, (bytes,)) else v for v in c]
            if m1 in MAPS and m2 in MAPS:
                out.append({'a': MAPS[m1][0], 'edgeA': str(e1), 'offA': o1, 'b': MAPS[m2][0], 'edgeB': str(e2), 'offB': o2})
        return out

    def copy_characters(self, extra=()):
        dst = os.path.join(self.out, 'public', 'characters')
        os.makedirs(dst, exist_ok=True)
        for c in sorted(self.characters | set(extra)):
            src = os.path.join(self.gfx, 'Characters', c + '.png')
            if os.path.exists(src):
                shutil.copy(src, os.path.join(dst, c + '.png'))
            else:
                print('  (planche absente)', c)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    ess = sys.argv[1]
    out = os.path.join(os.path.dirname(__file__), '..')
    conv = Converter(ess, out)
    # tuile de collision (visible seulement dans Tiled)
    os.makedirs(os.path.join(out, 'public', 'tilesets'), exist_ok=True)
    Image.new('RGBA', (T, T), (255, 0, 0, 110)).save(os.path.join(out, 'public', 'tilesets', 'collision.png'))
    summary = []
    for mid, (gid, title) in MAPS.items():
        info = conv.convert(mid, gid, title)
        summary.append(info)
        print(f'carte {gid} ({info["width"]}x{info["height"]}) — PNJ : {", ".join(info["npcs"]) or "aucun"}')
    with open(os.path.join(out, 'public', 'maps', 'connections.json'), 'w', encoding='utf-8') as f:
        json.dump(conv.connections(), f, ensure_ascii=False, indent=1)
    conv.copy_characters(EXTRA_CHARACTERS)
    with open(os.path.join(out, 'scripts', 'essentials-npcs.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)
    print('terminé')


if __name__ == '__main__':
    main()
