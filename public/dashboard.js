// Sổ tiền — vẽ các thẻ từ GET /api/users/:id/insights/monthly/dashboard.
// Mọi dữ liệu đều chèn bằng textContent (không innerHTML) vì nội dung có thể đến từ AI/user.
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const app = $('#app');
  const form = $('#lookup');
  const userInput = $('#userId');
  const monthInput = $('#month');
  const submitBtn = form.querySelector('button');

  const PERSONA_LABEL = { STUDENT: 'Sinh viên', OFFICE_WORKER: 'Dân công sở', SAVER: 'Người tiết kiệm' };
  const STATUS = {
    EXCEEDED: { text: 'Đã vượt', tone: 'danger' },
    WARNING: { text: 'Sắp chạm', tone: 'warning' },
    OK: { text: 'Trong hạn mức', tone: 'ok' },
  };
  const SOURCE_LABEL = { mock: 'Nhận xét tự động (bản thử)', fallback: 'Nhận xét tự động (dự phòng)' };

  /** Tạo phần tử: h('p', { class: 'x' }, 'chữ', child) */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v);
    }
    for (const c of children.flat()) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, ...children) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    children.forEach((c) => el.append(c instanceof Node ? c : document.createTextNode(String(c))));
    return el;
  }

  /** Biểu tượng đi kèm màu trạng thái — để không phụ thuộc vào màu. */
  function statusIcon(tone) {
    const paths = {
      danger: 'M8 1.5 15 14H1z',
      warning: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.9 3h1.8v5H7.1zm0 6.2h1.8V12H7.1z',
      ok: 'M6.4 11.6 2.8 8l1.3-1.3 2.3 2.3 5.5-5.5L13.2 4.8z',
    };
    return svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, svg('path', { d: paths[tone], fill: 'currentColor' }));
  }

  function currentVnMonth() {
    const vn = new Date(Date.now() + 7 * 3600 * 1000);
    return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  const monthText = (m) => `tháng ${m.slice(5, 7)}/${m.slice(0, 4)}`;

  // ---------- Thẻ ----------

  function headlineBlock(card) {
    return h('section', { class: 'block' },
      h('h2', null, 'Nhận xét'),
      h('ul', { class: 'points' }, card.insights.map((t) => h('li', null, t))));
  }

  function summaryBlock(card) {
    const net = card.net.amount;
    return h('section', { class: 'block' },
      h('h2', null, card.title),
      card.spentPercentOfIncome === null || card.expense.amount === 0 ? null
        : h('p', { class: 'block-sub' }, `Bạn đã chi ${card.spentPercentOfIncome}% thu nhập.`),
      h('dl', { class: 'ledger' },
        h('div', null, h('dt', null, 'Thu'), h('dd', { class: 'num' }, card.income.display)),
        h('div', null, h('dt', null, 'Chi'), h('dd', { class: 'num' }, card.expense.display)),
        h('div', null, h('dt', null, net < 0 ? 'Thiếu hụt' : 'Còn lại'),
          h('dd', { class: net < 0 ? 'num negative' : 'num' }, card.net.display))));
  }

  function budgetsBlock(card) {
    return h('section', { class: 'block' },
      h('h2', null, card.title),
      h('ul', { class: 'budget-list' }, card.items.map((b) => {
        const s = STATUS[b.status];
        const over = b.remaining.amount < 0;
        return h('li', { class: 'budget' },
          h('div', { class: 'budget-head' },
            h('span', null,
              h('span', { class: 'budget-name' }, b.label), ' ',
              h('span', { class: 'budget-amount num' }, `${b.spent.display} / ${b.limit.display}`)),
            h('span', { class: 'status', 'data-tone': s.tone }, statusIcon(s.tone), s.text)),
          h('div', {
            class: 'track', role: 'progressbar', 'aria-label': `Ngân sách ${b.label}`,
            'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(b.progress),
            title: `${b.label}: đã dùng ${b.percentUsed}% (${b.spent.display} / ${b.limit.display})`,
          }, h('div', { class: 'fill', 'data-tone': s.tone, style: `width:${b.progress}%` })),
          h('div', { class: 'budget-foot' },
            h('span', { class: 'num' }, `${b.percentUsed}% đã dùng`),
            h('span', { class: 'num' }, over ? `Vượt ${b.remaining.display.replace('-', '')}` : `Còn ${b.remaining.display}`)));
      })));
  }

  function breakdownBlock(card) {
    const max = Math.max(...card.items.map((i) => i.amount.amount), 1);
    return h('section', { class: 'block' },
      h('h2', null, card.title),
      h('ul', { class: 'bar-list' }, card.items.map((i) =>
        h('li', { class: 'bar-row', title: `${i.label}: ${i.amount.display}, ${i.percent}% tổng chi` },
          h('span', { class: 'bar-label' }, i.label),
          h('div', { class: 'bar-track', 'aria-hidden': 'true' },
            h('div', { class: 'bar', style: `width:${Math.max((i.amount.amount / max) * 100, 1)}%` })),
          h('span', { class: 'bar-value num' }, i.amount.display, h('small', null, `${i.percent}%`))))));
  }

  function savingGoalBlock(card) {
    const r = 40;
    const c = 2 * Math.PI * r;
    const ring = svg('svg', { class: 'ring', viewBox: '0 0 100 100', role: 'img', 'aria-label': `Đạt ${card.percent}% mục tiêu` },
      svg('circle', { class: 'ring-track', cx: 50, cy: 50, r }),
      svg('circle', { class: 'ring-fill', cx: 50, cy: 50, r, 'stroke-dasharray': `${(card.progress / 100) * c} ${c}` }),
      svg('text', { x: 50, y: 57, 'text-anchor': 'middle' }, `${card.percent}%`));
    return h('section', { class: 'block' },
      h('h2', null, card.title),
      h('div', { class: 'goal' }, ring,
        h('div', null,
          h('p', { class: 'big num' }, `${card.saved.display} / ${card.target.display}`),
          h('p', null, card.achieved
            ? 'Bạn đã đạt mục tiêu để dành tháng này.'
            : `Cần để dành thêm ${formatGap(card)} để đạt mục tiêu.`))));
  }

  function formatGap(card) {
    const gap = card.target.amount - card.saved.amount;
    return `${String(gap).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
  }

  function recommendationsBlock(card) {
    return h('section', { class: 'block' },
      h('h2', null, card.title),
      h('ul', { class: 'tips' }, card.items.map((t) => h('li', null, t))));
  }

  const RENDER = {
    headline: headlineBlock,
    summary: summaryBlock,
    budgets: budgetsBlock,
    breakdown: breakdownBlock,
    saving_goal: savingGoalBlock,
    recommendations: recommendationsBlock,
  };

  // ---------- Trang ----------

  function renderReport(dash, chat) {
    const headline = dash.cards.find((c) => c.type === 'headline');
    const hero = h('section', { class: 'hero' },
      h('div', null,
        h('div', { class: 'meta' },
          h('span', { class: 'tag' }, PERSONA_LABEL[dash.persona] || dash.persona),
          h('span', { class: 'tag' }, monthText(dash.month)),
          h('span', { class: 'tag' }, SOURCE_LABEL[dash.generatedBy] || `Nhận xét bởi ${dash.generatedBy}`)),
        h('h1', { class: 'verdict', 'data-tone': headline ? headline.tone : 'neutral' },
          headline ? headline.text : `Báo cáo ${monthText(dash.month)}`)),
      chat ? h('figure', { class: 'chat' },
        h('figcaption', null, 'Tin nhắn gửi cho bạn'),
        h('div', { class: 'bubble' }, chat.text)) : null);

    const blocks = h('div', { class: 'blocks' },
      dash.cards.map((card) => (RENDER[card.type] ? RENDER[card.type](card) : null)));
    app.replaceChildren(hero, blocks);
  }

  function renderError(title, detail) {
    app.replaceChildren(h('div', { class: 'notice', role: 'alert' }, h('strong', null, title), h('p', null, detail)));
  }

  async function getJson(url) {
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = body && body.message ? [].concat(body.message).join('; ') : `Lỗi ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  async function load(userId, month) {
    submitBtn.disabled = true;
    app.replaceChildren(h('p', { class: 'loading' }, 'Đang tải báo cáo…'));
    const base = `/api/users/${encodeURIComponent(userId)}/insights/monthly`;
    const q = `?month=${encodeURIComponent(month)}`;
    try {
      const [dash, chat] = await Promise.all([
        getJson(`${base}/dashboard${q}`),
        getJson(`${base}/chat${q}`).catch(() => null),
      ]);
      renderReport(dash, chat);
      try { localStorage.setItem('so-tien:user', userId); } catch (_) { /* không có storage: bỏ qua */ }
    } catch (err) {
      if (err.status === 404) {
        renderError('Không tìm thấy người dùng này.', 'Kiểm tra lại mã người dùng. Mã có dạng ee739b5e-160d-4b19-…, lấy bằng lệnh $u.id trong PowerShell.');
      } else if (err.status === 400) {
        renderError('Dữ liệu chưa hợp lệ.', err.message);
      } else if (err.status) {
        renderError('Server báo lỗi.', `${err.message}. Xem cửa sổ đang chạy npm run dev để biết chi tiết.`);
      } else {
        renderError('Không kết nối được server.', 'Kiểm tra cửa sổ npm run dev còn đang chạy, rồi bấm Xem báo cáo lần nữa.');
      }
    } finally {
      submitBtn.disabled = false;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const userId = userInput.value.trim();
    const month = monthInput.value || currentVnMonth();
    if (!userId) return;
    const params = new URLSearchParams({ user: userId, month });
    history.replaceState(null, '', `?${params}`);
    load(userId, month);
  });

  // Khởi động: lấy user/tháng từ URL, hoặc user đã xem lần trước
  const params = new URLSearchParams(location.search);
  let saved = null;
  try { saved = localStorage.getItem('so-tien:user'); } catch (_) { /* bỏ qua */ }
  userInput.value = params.get('user') || saved || '';
  monthInput.value = params.get('month') || currentVnMonth();
  if (userInput.value) load(userInput.value, monthInput.value);
})();
