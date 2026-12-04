# Lokale prod-server met echte AI/Evolution-credentials uit het credentials-dir (niet in repo). Gebruik: python3 tests/serve.py
import os,subprocess,re
env=dict(os.environ); cd='/home/deploy/.hermes/profiles/multichoiceagency/credentials/'
for f in ['hermes-freshchoi-ai.env','freshchoi-evolution.env']:
    for l in open(cd+f):
        m=re.match(r'^(\w+)=(.*)$',l.strip())
        if m: env[m.group(1)]=m.group(2).strip('"\'')
env.update(NUXT_ALLOW_DEMO_SEND='1',NUXT_ALLOW_DEMO_RESET='1',PORT='3417',NUXT_DEV_SHOW_CODE='1',NUXT_SECRET_KEY='testkey',TZ='Europe/Amsterdam',DATABASE_URL='file:'+os.getcwd()+'/prisma/dev.db',
 NUXT_AI_BASE_URL='http://172.18.0.1:8655/v1',NUXT_AI_API_KEY=env['FRESHCHOI_AI_API_KEY'],NUXT_AI_MODEL='freshchoi-ai',
 NUXT_EVOLUTION_URL=env['EVOLUTION_URL'],NUXT_EVOLUTION_API_KEY=env['EVOLUTION_API_KEY'],NUXT_EVOLUTION_INSTANCE='freshchoi',NUXT_PUBLIC_SITE_URL='https://freshchoi.kantex.nl')
_p=subprocess.Popen(['node','.output/server/index.mjs'],env=env,stdout=open('/tmp/fc.log','w'),stderr=subprocess.STDOUT,start_new_session=True); open('/tmp/fc.pid','w').write(str(_p.pid))
