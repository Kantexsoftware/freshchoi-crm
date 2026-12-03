// Test tegen echte Hermes-AI en Evolution (server gestart met tests/serve.py). Pairt GEEN telefoon.
import { login } from './helpers.mjs'
const B='http://localhost:3417', c=await login(B), H={cookie:c,'content-type':'application/json'}
const j=async(u,b,m='POST')=>{const r=await fetch(B+u,{method:m,headers:H,body:b?JSON.stringify(b):undefined});let t=await r.text();try{t=JSON.parse(t)}catch{};return [r.status,t]}
await j('/api/settings',{'ai.intake':'1','ai.product':'1'},'PUT')
console.log('ai test',JSON.stringify(await j('/api/ai/test',{})))
const fd=new FormData(); fd.append('text','Chinese broccoli kai lan uit Thailand, doos 5 kg')
const r=await fetch(B+'/api/ai/product',{method:'POST',headers:{cookie:c},body:fd}); console.log('ai product',r.status,(await r.text()).slice(0,300))
const ing=await j('/api/inbox/simulate',{text:'Hoi, voor morgen graag 6 choisam en 3 pakasi. Groet Toko Zuidplein',channel:'WHATSAPP'}); console.log('intake',ing[0],JSON.stringify(ing[1]).slice(0,500))
const ev=async a=>JSON.stringify(await j('/api/settings/evolution',{action:a})).replace(/[A-Za-z0-9+\/=]{60,}/g,'<b64>').slice(0,220)
for (const a of ['status','create','qr','webhook','status']) console.log('evo',a,await ev(a))
