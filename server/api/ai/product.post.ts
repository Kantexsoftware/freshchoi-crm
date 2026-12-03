export default defineEventHandler(async (e) => {
  const st = await aiStatus()
  if (!st.product) throw createError({ statusCode: 400, statusMessage: 'AI productfunctie is niet geconfigureerd of uitgeschakeld' })
  const parts = await readMultipartFormData(e); const text = parts?.find(p => p.name === 'text')?.data.toString() || ''; const f = parts?.find(p => p.name === 'file' && p.filename)
  const img = f ? { mime: f.type || 'image/jpeg', b64: f.data.toString('base64') } : undefined
  const out = await aiComplete('Je helpt een Nederlandse groothandel in Aziatische groenten een product in te voeren. Antwoord ALLEEN met JSON: {"name","synonyms" (komma-gescheiden NL/EN/CN/pinyin schrijfwijzen),"category","origin" ("EIGEN"|"IMPORT"),"country","unit" (standaard "doos (5 kg)"),"location" (suggestie als K-xx-xx)}.', `Product: ${text || '(zie foto)'}`, img)
  let j: any; try { j = parseJson(out); if (typeof j.name !== 'string' || !j.name.trim()) throw new Error('schema') } catch { throw createError({ statusCode: 502, statusMessage: 'AI-antwoord niet leesbaar' }) }
  return { product: { name: j.name || '', synonyms: j.synonyms || '', category: j.category || '', origin: j.origin === 'IMPORT' ? 'IMPORT' : 'EIGEN', country: j.origin === 'IMPORT' ? j.country || '' : 'Nederland', unit: j.unit || 'doos (5 kg)', location: j.location || '' } }
})
