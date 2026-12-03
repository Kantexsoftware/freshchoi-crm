# Bootstrap-test: tweede server op kopie-DB met NUXT_BOOTSTRAP_PINS; bestaande PIN mag niet overschreven worden.
import os, shutil, sqlite3, subprocess, time, urllib.request, json, urllib.error
shutil.copy('prisma/dev.db', '/tmp/boot.db'); c = sqlite3.connect('/tmp/boot.db')
c.execute("update User set pinHash='' where email='tim@freshchoi.com'"); c.execute("update User set pinHash='s1$x$y' where email='projecten@kantex.nl'"); c.commit()
env = dict(os.environ, PORT='3431', DATABASE_URL='file:/tmp/boot.db', NUXT_SECRET_KEY='t', NUXT_BOOTSTRAP_PINS='tim@freshchoi.com:482916,projecten@kantex.nl:111111')
p = subprocess.Popen(['node', '.output/server/index.mjs'], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT); time.sleep(6)
def login(e, pin):
    r = urllib.request.Request('http://localhost:3431/api/auth/pin', json.dumps({'email': e, 'pin': pin}).encode(), {'content-type': 'application/json'})
    try: return urllib.request.urlopen(r).status
    except urllib.error.HTTPError as x: return x.code
a, b = login('tim@freshchoi.com', '482916'), login('projecten@kantex.nl', '111111')
p.terminate(); out = p.stdout.read().decode(); os.remove('/tmp/boot.db')
print([l for l in out.splitlines() if 'boot' in l])
print('PASS' if a == 200 else 'FAIL', 'bootstrap zet PIN voor gebruiker zonder PIN (login', a, ')')
print('PASS' if b == 400 else 'FAIL', 'bestaande PIN niet overschreven (login met bootstrap-PIN', b, ')')
