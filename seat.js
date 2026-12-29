// 座位查詢：輸入姓名 → 桌號＋宴會廳位置圖。
// seat-data.js 只有「姓名雜湊 → 桌號」，不含姓名；norm() 的規則要跟 tools/build_seat_data.py 一致。
(function () {
  const SALT = 'tachenghailey-2027-seat:';
  // 桌子在宴會廳的位置（舞台在上、紅毯在中間），跟排桌圖同一組座標
  const TABLES = [["main",541,259],["1",450,368],["2",641,374],["3",453,480],["5",456,589],["6",639,479],["7",363,329],["8",640,587],["9",366,441],["10",737,338],["11",369,550],["12",739,435],["13",273,295],["14",738,534],["15",274,399],["16",823,288],["17",274,500],["18",823,385],["19",275,598],["20",828,490],["21",188,243],["22",826,594],["23",189,347],["24",924,257],["25",189,449],["26",924,352],["27",190,546],["28",926,446],["30",927,553]];
  const SVG = 'http://www.w3.org/2000/svg';

  const norm = s => s.normalize('NFKC').toLowerCase().replace(/[\s·・．.\-_,，、'’]+/g, '');
  const tableName = id => id === 'main' ? '主桌' : '第 ' + id + ' 桌';

  async function hash(key) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + key));
    return Array.from(new Uint8Array(buf).slice(0, 6), b => b.toString(16).padStart(2, '0')).join('');
  }

  // 先用整串找；找不到再用空白隔開的每一段找（例如「Tony 顏毓廷」「顏毓廷 Tony」）
  async function lookup(raw) {
    const data = window.SEAT_DATA || {};
    const tries = [norm(raw)].concat(raw.trim().split(/\s+/).map(norm));
    const found = [];
    for (const k of tries) {
      if (k.length < 2) continue;
      const hit = data[await hash(k)];
      if (!hit) continue;
      for (const id of hit.split(',')) if (!found.includes(id)) found.push(id);
      if (found.length) break;
    }
    return found;
  }

  function svg(tag, attrs, text) {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  // 位置圖照排桌圖的樣子畫：桌子在中間、座位像花瓣圍一圈，不放人名
  function drawMap(ids) {
    const meta = window.SEAT_TABLES || {};
    const s = svg('svg', { viewBox: '140 122 836 524', class: 'seat-map', role: 'img', 'aria-label': '宴會廳位置圖：' + ids.map(tableName).join('、') });
    s.append(svg('rect', { x: 522, y: 290, width: 40, height: 356, class: 'sm-aisle' }));
    s.append(svg('rect', { x: 432, y: 133, width: 210, height: 70, rx: 4, class: 'sm-stage' }));
    s.append(svg('text', { x: 537, y: 177, class: 'sm-stage-t' }, '舞台'));
    const draw = ([id, x, y]) => {
      const on = ids.includes(id), m = meta[id] || [10, ''], n = Math.max(m[0], 1);
      const g = svg('g', { class: 'sm-table' + (id === 'main' ? ' main' : m[1] ? ' side-' + m[1] : '') + (on ? ' on' : '') });
      if (on) g.append(svg('circle', { cx: x, cy: y, r: 46, class: 'sm-ring' }));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2;
        g.append(svg('circle', { cx: (x + 32 * Math.cos(a)).toFixed(1), cy: (y + 32 * Math.sin(a)).toFixed(1), r: 10, class: 'sm-seat' }));
      }
      g.append(svg('circle', { cx: x, cy: y, r: 21, class: 'sm-center' }));
      g.append(svg('text', { x: x, y: y + (id === 'main' ? 5 : 7.5), class: id === 'main' ? 'sm-main' : '' }, id === 'main' ? '主桌' : id));
      s.append(g);
    };
    TABLES.filter(t => !ids.includes(t[0])).forEach(draw);
    TABLES.filter(t => ids.includes(t[0])).forEach(draw);   // 查到的那桌畫在最上層
    return s;
  }

  function setup(root) {
    const form = root.querySelector('.seat-form'), input = form.querySelector('input'), out = root.querySelector('.seat-result');
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const raw = input.value.trim();
      out.textContent = '';
      if (norm(raw).length < 2) { out.append(el('p', 'seat-miss', '請輸入完整姓名（至少兩個字）。')); return; }
      let ids;
      try { ids = await lookup(raw); }
      catch (e) { out.append(el('p', 'seat-miss', '查詢暫時無法使用，請洽現場招待。')); return; }
      if (!ids.length) {
        out.append(el('p', 'seat-miss', '找不到「' + raw + '」。'));
        out.append(el('p', 'seat-hint', '請輸入喜帖或回覆表單上的中文全名再試一次；還是找不到的話，請洽現場招待或傳訊息到官方 LINE。'));
        return;
      }
      out.append(el('p', 'seat-who', raw + '　您的座位在'));
      out.append(el('p', 'seat-table', ids.map(tableName).join('、')));
      if (ids.length > 1) out.append(el('p', 'seat-hint', '這個名字對到不只一桌，請洽現場招待確認。'));
      out.append(drawMap(ids));
      out.append(el('p', 'seat-hint', '圖的上方是舞台，標示的是您那一桌的位置；宴會廳門口也有座位表看板可以對照。'));
      input.blur();
    });
  }

  document.querySelectorAll('.seat-finder').forEach(setup);
})();
