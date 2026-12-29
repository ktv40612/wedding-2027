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

  // 整串先找；再試去掉「徐薇英文」的寫法、用空白隔開的每一段
  async function lookup(raw) {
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

  function setup(root) {
    const form = root.querySelector('.seat-form'), input = form.querySelector('input'), out = root.querySelector('.seat-result');
    const say = text => { const p = document.createElement('p'); p.className = 'seat-miss'; p.textContent = text; out.append(p); };
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const raw = input.value.trim();
      out.textContent = '';
      if (norm(raw).length < 2) return say('請輸入中文全名。');
      let id;
      try { id = await lookup(raw); } catch (e) { return say('查詢暫時無法使用，請洽官方 LINE。'); }
      if (!id) return say('找不到「' + raw + '」，請輸入中文全名再試一次。');
      if (id === '?') return say('有不只一位賓客叫「' + raw + '」，請輸入中文全名。');
      const img = new Image();
      img.className = 'seat-card';
      img.alt = id === 'g' ? '您的座位在第 9、17、25、27 桌，當天由招待為您帶位' : '您的座位在' + (id === 'main' ? '主桌' : '第 ' + id + ' 桌');
      img.src = base + 'assets/seat/' + id + '.jpg';
      out.append(img);
      input.blur();
    });
  }

  document.querySelectorAll('.seat-finder').forEach(setup);
})();
