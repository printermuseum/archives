// The small part of Markdown the guides use: headings, paragraphs, lists (also with code or lists inside), tables,
// code blocks, links, bold and `code`. Everything is escaped first: HTML in a guide shows as text.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const anchor = (s) => s.toLowerCase().replace(/[`*]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

export function inline(s) {
  const codes = [];
  return esc(s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|[/#][^\s)]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

const ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
export function markdown(text) {
  const L = text.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  const blank = (l) => l === undefined || !l.trim();
  while (i < L.length) {
    const l = L[i];
    let m;
    if (blank(l)) i++;
    else if ((m = l.match(/^\s*```\s*(\w*)/))) {
      const code = [];
      for (i++; i < L.length && !/^\s*```/.test(L[i]); i++) code.push(L[i]);
      i++;
      out.push(`<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`);
    } else if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {
      out.push(`<h${m[1].length} id="${anchor(m[2])}">${inline(m[2])}</h${m[1].length}>`);
      i++;
    } else if (/^\|/.test(l) && /^\|[\s:|-]+\|$/.test((L[i + 1] || '').trim())) {
      const row = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, '|')));
      const head = row(l);
      const rows = [];
      for (i += 2; /^\|/.test(L[i] || ''); i++) rows.push(row(L[i]));
      out.push(`<div class="scroll" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if ((m = l.match(ITEM))) {
      const depth = m[1].length;
      const num = /\d/.test(m[2]);
      const items = [];
      while (i < L.length) {
        const it = L[i].match(ITEM);
        if (!it || it[1].length !== depth || /\d/.test(it[2]) !== num) break;
        const pad = L[i].length - it[3].length;
        const inner = [it[3]];
        for (i++; i < L.length; i++) {
          if (blank(L[i])) {
            const next = L.slice(i).find((x) => !blank(x));
            if (next === undefined || next.match(/^\s*/)[0].length <= depth) break;
            inner.push('');
          } else if (L[i].match(/^\s*/)[0].length > depth) inner.push(L[i].slice(Math.min(pad, L[i].match(/^\s*/)[0].length)));
          else break;
        }
        const html = markdown(inner.join('\n'));
        items.push(`<li>${html.replace(/^<p>([\s\S]*?)<\/p>/, '$1')}</li>`);
        const save = i;
        while (i < L.length && blank(L[i])) i++;
        const nx = (L[i] || '').match(ITEM);
        if (!nx || nx[1].length !== depth) { i = save; break; }
      }
      out.push(num ? `<ol${+m[2].slice(0, -1) > 1 ? ` start="${+m[2].slice(0, -1)}"` : ''}>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    } else {
      const p = [];
      for (; i < L.length && !blank(L[i]) && !/^\s*```|^#{1,4}\s|^\|/.test(L[i]) && !(p.length && ITEM.test(L[i])); i++) p.push(L[i].trim());
      if (!p.length) p.push(L[i++]);
      out.push(`<p>${inline(p.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}
