// Minimale, veilige markdown → HTML: eerst alles escapen, daarna alleen een vaste set opmaak toestaan (geen ruwe HTML, geen links met scripts)
export function renderMd(src: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  const inline = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  const out: string[] = []; let list: 'ul' | 'ol' | null = null
  const close = () => { if (list) { out.push(`</${list}>`); list = null } }
  for (const raw of String(src || '').split('\n')) {
    const line = raw.trimEnd(), ul = line.match(/^\s*[-*•]\s+(.*)$/), ol = line.match(/^\s*\d+[.)]\s+(.*)$/), h = line.match(/^#{1,4}\s+(.*)$/)
    if (ul) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul' } out.push(`<li>${inline(ul[1]!)}</li>`) }
    else if (ol) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol' } out.push(`<li>${inline(ol[1]!)}</li>`) }
    else { close(); if (h) out.push(`<p><strong>${inline(h[1]!)}</strong></p>`); else if (line.trim()) out.push(`<p>${inline(line)}</p>`) }
  }
  close(); return out.join('')
}
