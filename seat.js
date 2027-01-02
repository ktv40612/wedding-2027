// 座位查詢：輸入姓名（或分校名稱）→ 顯示那一桌的座位通知圖。
// seat-data.js 只有「姓名雜湊 → 圖檔代號」，不含姓名；norm() 的規則要跟 tools/build_seat_data.py 一致。
(function () {
  const SALT = 'tachenghailey-2027-seat:';
  const base = (document.currentScript.getAttribute('src') || '').replace(/seat\.js.*$/, '');
  const norm = s => s.normalize('NFKC').toLowerCase().replace(/[\s·・．.\-_,，、'’]+/g, '');

  async function hash(key) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + key));
    return Array.from(new Uint8Array(buf).slice(0, 6), b => b.toString(16).padStart(2, '0')).join('');
  }

  // 一個名字：整串先找；再試去掉「徐薇英文」的寫法、用空白隔開的每一段
  async function lookupOne(raw) {
    const data = window.SEAT_DATA || {};
    const whole = norm(raw);
    const tries = [whole, whole.replace(/^徐薇(英文|英語)?/, '')].concat(raw.trim().split(/\s+/).map(norm));
    for (const k of tries) {
      if (k.length < 2) continue;
      const hit = data[await hash(k)];
      if (hit) return hit;
    }
    return null;
  }

  // 可以一次輸入幾個名字，用頓號、逗號、斜線隔開；「和」「與」「跟」「及」只在整段查不到時才當分隔
  // （有人的名字裡就有這些字）
  async function lookup(raw) {
    const ok = s => norm(s).length >= 2;
    const out = [];
    for (const part of raw.split(/[、，,;；\/／&＆+＋]/).map(s => s.trim()).filter(ok)) {
      const id = await lookupOne(part);
      if (id) { out.push({ name: part, id }); continue; }
      let pair = null;      // 在某一個「和／與／跟／及」切開，兩邊都查得到才算
      for (let i = 1; i < part.length - 1 && !pair; i++) {
        if (!'和與跟及'.includes(part[i])) continue;
        const a = part.slice(0, i).trim(), b = part.slice(i + 1).trim();
        if (!ok(a) || !ok(b)) continue;
        const ia = await lookupOne(a), ib = await lookupOne(b);
        if (ia && ib) pair = [{ name: a, id: ia }, { name: b, id: ib }];
      }
      if (pair) out.push(...pair); else out.push({ name: part, id: null });
    }
    return out.length ? out : [{ name: raw, id: null }];
  }

  const label = id => id === 'g' ? '第 9、17、25、27 桌，當天由招待為您帶位' : (id === 'main' ? '主桌' : '第 ' + id + ' 桌');

  function setup(root) {
    const form = root.querySelector('.seat-form'), input = form.querySelector('input'), out = root.querySelector('.seat-result');
    const say = text => { const p = document.createElement('p'); p.className = 'seat-miss'; p.textContent = text; out.append(p); };
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const raw = input.value.trim();
      out.textContent = '';
      if (norm(raw).length < 2) return say('請輸入中文全名。');
      let hits;
      try { hits = await lookup(raw); } catch (e) { return say('查詢暫時無法使用，請洽官方 LINE。'); }
      const many = hits.length > 1, shown = [];
      for (const h of hits) {
        if (!h.id) { say('找不到「' + h.name + '」，請輸入中文全名再試一次。'); continue; }
        if (h.id === '?') { say('有不只一位賓客叫「' + h.name + '」，請輸入中文全名。'); continue; }
        if (shown.includes(h.id)) continue;
        shown.push(h.id);
      }
      for (const id of shown) {
        if (many && shown.length > 1) {      // 幾個人不同桌：每張圖上面標是誰
          const p = document.createElement('p'); p.className = 'seat-who';
          p.textContent = hits.filter(h => h.id === id).map(h => h.name).join('、');
          out.append(p);
        }
        const img = new Image();
        img.className = 'seat-card';
        img.alt = '您的座位在' + label(id);
        img.src = base + 'assets/seat/' + id + '.jpg?v=5';   // 換圖時把數字加 1，手機才不會看到暫存的舊圖
        out.append(img);
      }
      if (shown.length) input.blur();
    });
  }

  document.querySelectorAll('.seat-finder').forEach(setup);
})();
