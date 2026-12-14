import re, glob, os

# Old hex -> new hex (for raw props/strings)
hex_map = {
  '#090A0F': '#0B1C26',
  '#11131A': '#102B3A',
  '#1A1D26': '#14394D',
  '#222634': '#24506A',
  '#2A2E3C': '#24506A',
  '#F7F8F8': '#F5EEDD',
  '#D0D6E0': '#A9BDC8',
  '#8A8F98': '#A9BDC8',
  '#62666D': '#A9BDC8',
  '#10B981': '#84B3CE',
  '#F59E0B': '#E6C873',
  '#F97316': '#EE9B47',
  '#EF4444': '#EE7050',
  '#F43F5E': '#F2566A',
  '#0EA5E9': '#84B3CE',
  '#FFFFFF': '#F5EEDD',
  '#7A7FAD': '#84B3CE',
}

# Old hex -> tailwind token (for arbitrary classes like bg-[#HEX])
token_map = {
  '090A0F': 'canvas',
  '11131A': 'surface',
  '1A1D26': 'surface-2',
  '222634': 'border',
  '2A2E3C': 'border',
  'F7F8F8': 'ink',
  'D0D6E0': 'ink-muted',
  '8A8F98': 'ink-muted',
  '62666D': 'ink-muted',
  '10B981': 'risk-1',
  'F59E0B': 'risk-2',
  'F97316': 'risk-3',
  'EF4444': 'risk-4',
  'F43F5E': 'risk-5',
  '0EA5E9': 'accent',
  'FFFFFF': 'ink',
  '7A7FAD': 'accent',
}

files = []
for root, _, fs_ in os.walk('src'):
    for f in fs_:
        if f.endswith(('.tsx','.ts','.css')):
            files.append(os.path.join(root, f))

for path in files:
    with open(path, 'r', encoding='utf-8') as fh:
        s = fh.read()
    orig = s

    # 1. Replace arbitrary Tailwind classes: prefix-[#HEX] -> prefix-token
    def repl_class(m):
        prefix = m.group(1)
        hexv = m.group(2).upper()
        tok = token_map.get(hexv)
        if tok:
            return f'{prefix}-{tok}'
        return m.group(0)
    s = re.sub(r'(bg|text|border|fill|stroke)-\[#([0-9A-Fa-f]{6})\]', repl_class, s)

    # 2. Replace raw hex in props/strings (case-insensitive hex)
    for old, new in hex_map.items():
        # case-insensitive replace
        s = re.sub(re.escape(old), new, s, flags=re.IGNORECASE)

    if s != orig:
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write(s)
        print('updated:', path)

print('done')
