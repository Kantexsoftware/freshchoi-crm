export default defineEventHandler(async (e) => {
  const kind = getRouterParam(e, 'kind')!, q = getQuery(e), id = +(q.id as string) || 0, dag = String(q.dag || todayStr())
  let buf: Buffer, name: string
  if (kind === 'picklijst') { buf = await pdfPicklist(dag); name = `picklijst-${dag}` }
  else if (kind === 'uitdraai') { buf = await pdfUitdraai(dag); name = `uitdraai-${dag}` }
  else if (kind === 'pakbon') { buf = await pdfPakbon(id); name = `pakbon-${id}` }
  else if (kind === 'bevestiging') { buf = await pdfBevestiging(id); name = `orderbevestiging-${id}` }
  else if (kind === 'bon') { buf = await pdfBon(id); name = `bon-${id}` }
  else throw createError({ statusCode: 404, statusMessage: 'Onbekend documenttype' })
  setHeader(e, 'content-type', 'application/pdf')
  setHeader(e, 'content-disposition', `${q.download ? 'attachment' : 'inline'}; filename="${name}.pdf"`)
  return buf
})
