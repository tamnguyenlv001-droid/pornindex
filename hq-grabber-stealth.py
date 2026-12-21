#!/usr/bin/env python3
"""HQporner link grabber on Stealth (Fountain Valley PC).
Same rules as hq-grabber 1.0.6: titles/thumbs/links + pornstar/distributor,
skip teen/school/leaked, save after every video. Muse runs/updates this.
Usage: hq-grabber-stealth.py [--count=20] [--query=casting]
"""
import json, pathlib, re, sys, time
sys.path.insert(0, '/home/hatch/workspace/stealth-v4-review')
import detect5

ROOT = pathlib.Path.home() / 'workspace/pornindex'
OUT_JSON = ROOT / 'hq-links-stealth.json'
OUT_CSV = ROOT / 'hq-links-stealth.csv'
BAD = re.compile(r'teen|underage|schoolgirl|school|leaked', re.I)
DIST = re.compile(r'\b(Evil Angel|BangBros|Brazzers|Reality Kings|Naughty America|Blacked|Tushy|Vixen|Digital Playground|New Sensations|Jules Jordan|BackroomCastingCouch(?:\.com)?|Public Agent|Private|Marc Dorcel|Dorcel|Wicked|Adam & Eve|Adult Time|TeamSkeet|MYLF|Perv Mom|Step Siblings)\b', re.I)
count = int(next((a.split('=')[1] for a in sys.argv if a.startswith('--count=')), '20'))
query = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--query=')), 'casting')
repair = '--repair' in sys.argv

detect5.RELAY_HOST = '100.119.14.75'

def api(path, method='GET', data=None):
    detect5.CDP_PORT = 8861
    return detect5.http_json(path, method=method, data=data)

def save(out):
    OUT_JSON.write_text(json.dumps(out, indent=2))
    rows = ['site,title,url,thumb,pornstar,distributor,alive']
    for x in out:
        rows.append(','.join('"' + str(x.get(k, '')).replace('"', '""') + '"'
                             for k in ['site', 'title', 'url', 'thumb', 'pornstar', 'distributor', 'alive']))
    OUT_CSV.write_text('\n'.join(rows))

# find or create the HQ profile (no proxy = home IP, LA timezone)
r = api('/api/v2/profiles')
profiles = r if isinstance(r, list) else r.get('profiles', r.get('data', []))
prof = next((p for p in profiles if p.get('name') == 'HQporner grab'), None)
if not prof:
    r = api('/api/v2/profiles', method='POST', data={
        'name': 'HQporner grab',
        'fingerprint_config': {'timezone': 'America/Los_Angeles'},
        'open_urls': ['https://hqporner.com/'],
        'open_urls_switch': '1',
        'notes': 'HQporner link grabber for Pornindex. Muse runs this.',
    })
    prof = r.get('data', r)
    print('created profile', prof.get('id'), flush=True)
pid = prof['id']
print('profile', pid, prof.get('name'), flush=True)

try:
    api(f'/api/v2/browsers/{pid}', method='POST', data={})
except Exception:
    print('browser already running', flush=True)
time.sleep(6)
api('/cdp-target', method='POST', data={'profileId': pid})
detect5.CDP_PORT = 8862
tgt = detect5.get_page_target()
tid = tgt['id']
print('browser up, tab:', tgt.get('url'), flush=True)

def refresh_tab():
    global tid
    detect5.CDP_PORT = 8862
    tgt = detect5.get_page_target()
    if tgt:
        tid = tgt['id']
    return tid

def blocked():
    try:
        return bool(detect5.eval_js(tid, "/security verification|verifying|just a moment/i.test(document.title+' '+(document.body?document.body.innerText.slice(0,500):''))"))
    except Exception:
        return False

def wait_clear(label):
    for i in range(20):  # up to ~60s, Stealth usually passes alone
        if not blocked():
            return True
        if i == 0:
            print('CHECK at', label, '- waiting for Stealth to pass...', flush=True)
        time.sleep(3)
    print('BLOCKED at', label, flush=True)
    return False

out = []
if OUT_JSON.exists():
    try:
        out = json.loads(OUT_JSON.read_text())
    except Exception:
        out = []
seen = {x['url'] for x in out}
start = len(out)
if repair:
    todo = [x for x in out if not x.get('pornstar') or not x.get('thumb')]
    print(f'repairing {len(todo)} missing pornstar names', flush=True)
    for x in todo:
        try:
            refresh_tab()
            detect5.navigate(tid, 'https://hqporner.com/?q=' + re.sub(r'\s+', '+', x['title']))
            time.sleep(3.5)
            if wait_clear('repair search'):
                vid = (re.search(r'hdporn/(\d+)', x['url']) or [None, ''])[1]
                tile = detect5.eval_js(tid, f"""(()=>{{const a=[...document.querySelectorAll('a[href*="/hdporn/"]')].find(x=>x.href.includes('/{vid}-')||x.href.includes('/{vid}/'));if(!a)return null;const m=a.innerHTML.match(/fastporndelivery\\.hqporner\\.com\\/imgs\\/[^"']+_main\\.jpg/);const card=a.closest('article,div');const dm=(card?card.innerText:'').match(/\\b\\d+:\\d{{2}}(?::\\d{{2}})?\\b/);a.click();return{{thumb:m?'https://'+m[0]:'',dur:dm?dm[0]:''}}}})()""")
                if tile:
                    if tile.get('thumb'): x['thumb'] = tile['thumb']
                    if tile.get('dur'): x['dur'] = tile['dur']
                    time.sleep(4.5)
                    if wait_clear('repair video'):
                        info = detect5.eval_js(tid, """(()=>{const txt=document.body.innerText;const f=txt.match(/featuring\\s+([^\\n]+)/i);const imgs=[...document.images].map(i=>(i.alt||'')+' '+(i.src||'')).join(' ');return{pornstar:f?f[1].trim():'',text:txt.slice(0,4000),imgs}})()""") or {}
                        x['pornstar'] = info.get('pornstar', '')
                        m = DIST.search((info.get('text', '') + ' ' + info.get('imgs', '')))
                        if m:
                            x['distributor'] = m.group(1)
            save(out)
            print(x['title'], '|', x.get('pornstar') or '?', '|', x.get('distributor') or 'unknown', flush=True)
            time.sleep(2.5)
        except Exception as e:
            print('  repair skip:', type(e).__name__, flush=True)
            try: refresh_tab()
            except Exception: pass
    count = 0
page_no = 1
try:
    while len(out) - start < count and page_no <= 60:
        url = 'https://hqporner.com/?q=' + query + (f'&page={page_no}' if page_no > 1 else '')
        detect5.navigate(tid, url)
        time.sleep(5)
        if not wait_clear(f'listing page {page_no}'):
            break
        tiles = detect5.eval_js(tid, """[...document.querySelectorAll('a[href*="/hdporn/"]')].map(a=>{const m=a.innerHTML.match(/fastporndelivery\\.hqporner\\.com\\/imgs\\/[^"']+_main\\.jpg/);const card=a.closest('article,div');const dm=(card?card.innerText:'').match(/\\b\\d+:\\d{2}(?::\\d{2})?\\b/);return{url:a.href,title:(a.title||a.textContent||'').trim().replace(/\\s+/g,' '),thumb:m?'https://'+m[0]:'',dur:dm?dm[0]:''}}).filter(x=>x.title.length>3)""") or []
        print(f'page {page_no}: {len(tiles)} tiles', flush=True)
        if not tiles:
            break
        for t in tiles:
            if len(out) - start >= count:
                break
            if t['url'] in seen or BAD.search(t['title']):
                continue
            seen.add(t['url'])
            pornstar = distributor = ''
            try:
                detect5.navigate(tid, 'https://hqporner.com/?q=' + re.sub(r'\s+', '+', t['title']))
                time.sleep(3.5)
                if wait_clear('search'):
                    vid = (re.search(r'hdporn/(\d+)', t['url']) or [None, ''])[1]
                    clicked = detect5.eval_js(tid, f"""(()=>{{const a=[...document.querySelectorAll('a[href*="/hdporn/"]')].find(x=>x.href.includes('/{vid}-')||x.href.includes('/{vid}/'));if(a){{a.click();return true}}return false}})()""")
                    if clicked:
                        time.sleep(4.5)
                        if wait_clear('video'):
                            info = detect5.eval_js(tid, """(()=>{const txt=document.body.innerText;const f=txt.match(/featuring\\s+([^\\n]+)/i);const imgs=[...document.images].map(i=>(i.alt||'')+' '+(i.src||'')).join(' ');return{pornstar:f?f[1].trim():'',text:txt.slice(0,4000),imgs}})()""") or {}
                            pornstar = info.get('pornstar', '')
                            m = DIST.search((info.get('text', '') + ' ' + info.get('imgs', '')))
                            distributor = m.group(1) if m else ''
            except Exception as e:
                print('  retry info:', type(e).__name__, flush=True)
                try:
                    refresh_tab()
                    detect5.navigate(tid, 'https://hqporner.com/?q=' + re.sub(r'\s+', '+', t['title']))
                    time.sleep(3.5)
                    if wait_clear('search retry'):
                        vid = (re.search(r'hdporn/(\d+)', t['url']) or [None, ''])[1]
                        clicked = detect5.eval_js(tid, f"""(()=>{{const a=[...document.querySelectorAll('a[href*="/hdporn/"]')].find(x=>x.href.includes('/{vid}-')||x.href.includes('/{vid}/'));if(a){{a.click();return true}}return false}})()""")
                        if clicked:
                            time.sleep(4.5)
                            if wait_clear('video retry'):
                                info = detect5.eval_js(tid, """(()=>{const txt=document.body.innerText;const f=txt.match(/featuring\\s+([^\\n]+)/i);const imgs=[...document.images].map(i=>(i.alt||'')+' '+(i.src||'')).join(' ');return{pornstar:f?f[1].trim():'',text:txt.slice(0,4000),imgs}})()""") or {}
                                pornstar = info.get('pornstar', '')
                                m = DIST.search((info.get('text', '') + ' ' + info.get('imgs', '')))
                                distributor = m.group(1) if m else ''
                except Exception as e2:
                    print('  skip info:', type(e2).__name__, flush=True)
            out.append({'site': 'hqporner', **t, 'pornstar': pornstar,
                        'distributor': distributor, 'alive': True,
                        'added': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
            save(out)
            print(len(out), t['title'], '|', pornstar or '?', '|', distributor or 'unknown', flush=True)
            time.sleep(2.5)
        page_no += 1
finally:
    save(out)
    try:
        api('/cdp-target', method='POST', data={'clear': True})
    except Exception:
        pass
    try:
        api(f'/api/v2/browsers/{pid}/stop', method='POST', data={})
    except Exception:
        pass
print(f'DONE grabbed {len(out)-start} new, total {len(out)} -> {OUT_JSON.name}')
