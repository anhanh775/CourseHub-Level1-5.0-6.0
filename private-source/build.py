#!/usr/bin/env python3
"""Khóa đáp án / transcript / đáp án Writing bằng mật khẩu.
Cách dùng:  python3 build.py --src <thư mục nguồn> --out <thư mục site> --password <mật khẩu>
- Nguồn: unitN.html còn dữ liệu đáp án ở dạng chữ thường (KHÔNG đưa lên GitHub/Netlify) + ảnh đáp án gốc.
- Kết quả: unitN.html đã mã hóa, config.js (có thông số khóa) và thư mục enc/ (ảnh đáp án đã mã hóa)."""
import argparse, base64, json, os, re, shutil, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ITER = 600_000
b64 = lambda b: base64.b64encode(b).decode()

def make_key(pw, salt):
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pw.encode())

def seal(key, data: bytes) -> bytes:
    iv = os.urandom(12)
    return iv + AESGCM(key).encrypt(iv, data, None)

def protect_unit(html, key, src, out):
    m = re.search(r'(window\.UNIT\s*=\s*)(\{.*?\n\})(;?\s*\n?</script>)', html, re.S)
    U = json.loads(m.group(2)); P = {}; imgs = []
    if U.get('keys'): P['keys'] = U.pop('keys'); U['lk_keys'] = 1
    w = {}
    if U.get('wkey'):
        w['wkey'] = U.pop('wkey'); imgs += [t['img'] for t in w['wkey'] if t.get('img')]
    if U.get('wpdf') and U['wpdf'].get('pages'):
        w['wpdf'] = U.pop('wpdf'); imgs += w['wpdf']['pages']
    if w: P.update(w); U['lk_w'] = 1
    tr = {}
    for a in U.get('audio', []):
        if a.get('lines'):
            tr[a['id']] = {k: a.pop(k) for k in ('lines', 'ev', 'times') if k in a}; a['lk'] = 1
    if tr: P['tr'] = tr
    U.pop('wpdf', None) if not U.get('wpdf') else None
    if P: U['enc'] = b64(seal(key, json.dumps(P, ensure_ascii=False).encode()))
    for p in imgs:
        dst = os.path.join(out, 'enc', p + '.enc'); os.makedirs(os.path.dirname(dst), exist_ok=True)
        open(dst, 'wb').write(seal(key, open(os.path.join(src, p), 'rb').read()))
    return html[:m.start(2)] + json.dumps(U, ensure_ascii=False, indent=1) + html[m.end(2):], imgs

def write_config(src, out, key, salt):
    c = open(os.path.join(src, 'config.js'), encoding='utf-8').read()
    c = re.sub(r'/\*LOCK-BEGIN\*/.*?/\*LOCK-END\*/\n?', '', c, flags=re.S)
    lock = {'salt': b64(salt), 'iter': ITER, 'chk': b64(seal(key, b'ok'))}
    c += '/*LOCK-BEGIN*/\nconst LOCK = ' + json.dumps(lock) + ';\n/*LOCK-END*/\n'
    open(os.path.join(out, 'config.js'), 'w', encoding='utf-8').write(c)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--src', required=True); ap.add_argument('--out', required=True); ap.add_argument('--password', required=True)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    salt = os.urandom(16); key = make_key(a.password, salt)
    shutil.rmtree(os.path.join(a.out, 'enc'), ignore_errors=True)
    for n in range(1, 9):
        f = os.path.join(a.src, f'unit{n}.html')
        if not os.path.exists(f): continue
        html, imgs = protect_unit(open(f, encoding='utf-8').read(), key, a.src, a.out)
        open(os.path.join(a.out, f'unit{n}.html'), 'w', encoding='utf-8').write(html)
        print(f'unit{n}: đã khóa, {len(imgs)} ảnh')
    write_config(a.src, a.out, key, salt)

if __name__ == '__main__': main()
