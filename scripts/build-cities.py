"""Builds dist/api/cities.json from GeoNames (https://www.geonames.org, CC BY 4.0).

Usage: python3 scripts/build-cities.py cities15000.txt arabic-names.txt

arabic-names.txt is the lines of alternateNamesV2.txt whose language is "ar".
Kept: capitals, regional capitals, cities of 50,000 or more, and everything in
the source file (15,000 or more) for the countries in SMALL.
"""
import collections, json, re, sys, unicodedata

SMALL = set('EG SD SA YE OM AE QA BH KW IQ SY JO PS LB LY TN DZ MA MR SO DJ KM '
            'TR IR PK AF BD ID MY BN MV UZ TM TJ KG KZ AZ AL XK BA '
            'SN ML NE TD NG GM GN SL BF ER ET RW UG TZ KE BI SS'.split())
ARAB = set('EG SD SA YE OM AE QA BH KW IQ SY JO PS LB LY TN DZ MA MR SO DJ KM'.split())
ARABIC = re.compile(r"^[ء-غف-ي](?:[ء-غف-يًٌٍَُِّْ\- ]*[ء-غف-يّ])?$")


# GeoNames' Arabic entry for El Obeid is cut short (الأبي). This is its other listed spelling.
FIXED = {'379003': 'الابيض'}


def clean(text):
    # GeoNames has a few entries with extra letters at the start, such as "ااالخرطوم".
    return re.sub('^اا+', 'ا', re.sub('[ً-ْـ]', '', text)).strip()


def pick(preferred, listed, country):
    """One Arabic name, always a spelling that GeoNames lists for that place."""
    known = {clean(name) for name in listed if ARABIC.match(clean(name))} | set(preferred)
    if not preferred:
        # Listed names mix Arabic with Persian and Urdu, so trust them only in Arab countries.
        preferred = [clean(n) for n in listed if ARABIC.match(clean(n)) and not n.endswith('ه')] if country in ARAB else []
    if not preferred:
        return 0
    name = preferred[0]
    bare = re.sub('^(إمارة|محافظة|ولاية) ', '', name)
    name = bare if bare in known else name
    return 'ال' + name if 'ال' + name in known else name


names = collections.defaultdict(list)
for line in open(sys.argv[2], encoding='utf-8'):
    f = (line.rstrip('\n').split('\t') + [''] * 10)[:10]
    name = clean(f[3])
    # Skip colloquial and historic names, and ones that are no longer used.
    if f[6] == '1' or f[7] == '1' or f[9] or not ARABIC.match(name):
        continue
    names[f[1]].append((f[4] != '1', name))

cities, zones = [], {}
rows = [line.rstrip('\n').split('\t') for line in open(sys.argv[1], encoding='utf-8')]
for f in sorted(rows, key=lambda f: -int(f[14])):
    if f[7] in ('PPLX', 'PPLH', 'PPLQ', 'PPLW'):
        continue
    if not (f[7] in ('PPLC', 'PPLA') or int(f[14]) >= 50000 or f[8] in SMALL):
        continue
    options = sorted(names[f[0]], key=lambda option: option[0])
    zone = zones.setdefault(f[17], len(zones))
    cities.append([f[1], FIXED.get(f[0]) or pick([name for _, name in options], f[3].split(','), f[8]), round(float(f[4]), 2), round(float(f[5]), 2), f[8], zone])

with open('dist/api/cities.json', 'w', encoding='utf-8') as out:
    out.write('{"zones":' + json.dumps(list(zones)) + ',\n"cities":[\n')
    out.write(',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in cities) + '\n]}\n')
print(len(cities), 'cities,', sum(1 for c in cities if c[1]), 'with an Arabic name,', len(zones), 'zones')
