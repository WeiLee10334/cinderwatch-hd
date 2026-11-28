#!/usr/bin/env python3
import base64
import glob
import json
from pathlib import Path
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def three_classic():
    src = open(os.path.join(ROOT, 'vendor', 'three.module.min.js'), encoding='utf-8').read()
    i = src.rfind('export{')
    j = src.rfind('}')
    body, names = src[:i], src[i + 7:j]
    pairs = []
    for item in names.split(','):
        item = item.strip()
        if not item:
            continue
        if ' as ' in item:
            local, public = item.split(' as ')
            pairs.append('%s:%s' % (public.strip(), local.strip()))
        else:
            pairs.append('%s:%s' % (item, item))
    out = 'var THREE=(function(){' + body + '\nreturn {' + ','.join(pairs) + '};})();'
    assert '</script' not in out
    return out


def audio_bank():
    folder = Path(ROOT) / 'assets' / 'audio'
    biomes = ['ashen', 'frost', 'fen', 'ember', 'dunes']
    keys = ['music/' + name for name in biomes]
    keys += ['fx/' + name for name in ['briar', 'prism', 'cannon']]
    keys += ['fx/arrival-' + name for name in biomes]
    bank = {}
    for key in keys:
        candidates = [path for path in folder.glob(key + '.*') if path.suffix.lower() in {'.ogg', '.mp3', '.m4a'}]
        if len(candidates) != 1:
            raise ValueError(f'Expected one audio file for {key}, found {len(candidates)}')
        bank[key] = base64.b64encode(candidates[0].read_bytes()).decode('ascii')
    return 'const AUDIO_BANK = ' + json.dumps(bank, separators=(',', ':')) + ';'


def hero_portraits():
    folder = Path(ROOT) / 'assets' / 'heroes'
    portraits = {}
    for hero in ('vanguard', 'mage', 'ranger', 'duelist'):
        encoded = base64.b64encode((folder / (hero + '.webp')).read_bytes()).decode('ascii')
        portraits[hero] = 'data:image/webp;base64,' + encoded
    return 'const HERO_PORTRAITS = ' + json.dumps(portraits, separators=(',', ':')) + ';'


def game():
    parts = [audio_bank(), hero_portraits()]
    for path in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js'))):
        parts.append(open(path, encoding='utf-8').read())
    code = "(function(){\n'use strict';\n" + '\n'.join(parts) + '\n})();'
    assert '</script' not in code
    return code


def license_notice():
    notices = []
    for relative in ('LICENSE', 'vendor/LICENSE-three.txt'):
        with open(os.path.join(ROOT, relative), encoding='utf-8') as f:
            content = f.read()
        # A literal double hyphen would terminate or corrupt an HTML comment.
        if '--' in content or '\x00' in content:
            raise ValueError('License is not safe to embed in an HTML comment: ' + relative)
        notices.append(relative + ':\n' + content.rstrip())
    return '<!--\n' + '\n\n'.join(notices) + '\n-->\n'


def main():
    shell = open(os.path.join(ROOT, 'src', 'shell.html'), encoding='utf-8').read()
    html = shell.replace('/*__THREE__*/', three_classic()).replace('/*__GAME__*/', game())
    doctype = '<!doctype html>'
    if not html.startswith(doctype):
        raise ValueError('Expected HTML doctype at the start of the shell')
    html = doctype + '\n' + license_notice() + html[len(doctype):].lstrip('\n')
    outs = [os.path.join(ROOT, 'index.html')] + sys.argv[1:]
    for out in outs:
        with open(out, 'w', encoding='utf-8') as f:
            f.write(html)
    print('built %d bytes -> %s' % (len(html), ', '.join(outs)))


if __name__ == '__main__':
    main()
