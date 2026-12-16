import re, glob

for p in sorted(glob.glob('src/content/wiki/en/**/*.mdx', recursive=True)):
    s = open(p, encoding='utf-8').read()
    fm = s.split('---')[1] if s.startswith('---') else ''

    def get(key):
        m = re.search(r'^' + key + r':\s*["\'](.*?)["\']\s*$', fm, re.M)
        return m.group(1) if m else None

    issues = []
    t = get('title')
    d = get('description')
    su = get('summary')
    if t and len(t) > 80:
        issues.append('title=%d' % len(t))
    if d and not (40 <= len(d) <= 165):
        issues.append('desc=%d' % len(d))
    if su and len(su) > 400:
        issues.append('summary=%d' % len(su))
    if issues:
        print(p.replace('src/content/wiki/en/', ''), '->', ', '.join(issues))
print('-- scan done --')
