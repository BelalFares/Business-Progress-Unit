/* Minimal, dependency-free .xlsx reader.
   Reads the zip container (stored or deflate entries) with the browser's DecompressionStream,
   then parses workbook / shared strings / worksheets with DOMParser.
   Returns cached cell values. For formula cells that is the last value the spreadsheet saved;
   the finance engine recomputes everything from the input cells anyway. */
(function () {
  'use strict';

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read .xlsx files (no DecompressionStream). Use a recent Chrome or Edge.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder();
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a valid .xlsx file.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupted .xlsx file (central directory).');
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commLen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nameLen));
      files[name] = { method, csize, off };
      p += 46 + nameLen + extraLen + commLen;
    }
    return {
      has: (name) => !!files[name],
      async text(name) {
        const f = files[name];
        if (!f) return null;
        const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
        const data = u8.subarray(start, start + f.csize);
        if (f.method === 0) return td.decode(data);
        if (f.method === 8) return td.decode(await inflateRaw(data));
        throw new Error('Unsupported compression in .xlsx file.');
      },
    };
  }

  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
  const textOf = (node) => all(node, 't').map((t) => t.textContent).join('');

  function colToIdx(letters) { let n = 0; for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }
  function idxToCol(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

  async function read(buffer) {
    const zip = unzip(buffer);
    const wbXml = await zip.text('xl/workbook.xml');
    if (!wbXml) throw new Error('Not an Excel workbook (xl/workbook.xml missing).');
    const wbDoc = xml(wbXml);
    const pr = all(wbDoc, 'workbookPr')[0];
    const date1904 = !!pr && /^(1|true)$/i.test(pr.getAttribute('date1904') || '');

    const rels = {};
    const relXml = await zip.text('xl/_rels/workbook.xml.rels');
    if (relXml) all(xml(relXml), 'Relationship').forEach((r) => { rels[r.getAttribute('Id')] = r.getAttribute('Target'); });

    const shared = [];
    const ssXml = await zip.text('xl/sharedStrings.xml');
    if (ssXml) all(xml(ssXml), 'si').forEach((si) => shared.push(textOf(si)));

    const sheets = {};
    for (const sh of all(wbDoc, 'sheet')) {
      const name = sh.getAttribute('name');
      const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let target = rels[rid];
      if (!target) continue;
      target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
      const sx = await zip.text(target);
      if (!sx) continue;
      const cells = {};
      let maxRow = 0, maxCol = 0;
      for (const c of all(xml(sx), 'c')) {
        const ref = c.getAttribute('r');
        if (!ref) continue;
        const t = c.getAttribute('t');
        const vNode = all(c, 'v')[0];
        const v = vNode ? vNode.textContent : null;
        let val = null;
        if (t === 's') val = v != null ? shared[+v] ?? null : null;
        else if (t === 'inlineStr') val = textOf(c);
        else if (t === 'str') val = v;
        else if (t === 'b') val = v === '1';
        else if (t === 'e') val = null;
        else if (v != null && v !== '') val = Number(v);
        if (val === null || val === '') continue;
        cells[ref] = val;
        const m = /^([A-Z]+)(\d+)$/.exec(ref);
        if (m) { maxRow = Math.max(maxRow, +m[2]); maxCol = Math.max(maxCol, colToIdx(m[1])); }
      }
      sheets[name] = {
        name, cells, maxRow, maxCol,
        get: (col, row) => cells[(typeof col === 'number' ? idxToCol(col) : col) + row] ?? null,
      };
    }
    return { sheets, date1904 };
  }

  /** Excel serial date → ISO 'YYYY-MM-DD'. */
  function serialToISO(serial, date1904) {
    if (typeof serial !== 'number' || !isFinite(serial)) return '';
    const ms = Date.UTC(1899, 11, 30) + (Math.floor(serial) + (date1904 ? 1462 : 0)) * 864e5;
    return new Date(ms).toISOString().slice(0, 10);
  }

  window.XLSXLite = { read, serialToISO, colToIdx, idxToCol };
})();
