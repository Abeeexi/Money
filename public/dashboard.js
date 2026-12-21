// Sổ tiền — trang chính kiểu app quản lý tiền: thẻ số dư, tiền đi đâu, trợ lý nhận xét, ghi nhanh.
// Mọi dữ liệu chèn bằng textContent (không innerHTML) vì nội dung có thể đến từ AI hoặc người dùng.
(function () {
  'use strict';

  // ---------- Hằng số ----------
  const CATS = [
    ['FOOD', 'Ăn uống'], ['TRANSPORT', 'Đi lại'], ['SHOPPING', 'Mua sắm'], ['BILLS', 'Hóa đơn'],
    ['HOUSING', 'Nhà ở'], ['ENTERTAINMENT', 'Giải trí'], ['HEALTH', 'Sức khỏe'], ['EDUCATION', 'Học tập'],
    ['TRANSFER', 'Chuyển khoản'], ['SALARY', 'Lương, thu nhập'], ['SAVING', 'Để dành'], ['OTHER', 'Khác'],
    ['UNCATEGORIZED', 'Chưa phân loại'],
  ];
  const LABEL = Object.fromEntries(CATS);
  const BUDGETABLE = CATS.filter(([c]) => !['SALARY', 'SAVING', 'UNCATEGORIZED'].includes(c));
  const CHIP_CATS = ['FOOD', 'TRANSPORT', 'SHOPPING', 'BILLS', 'SALARY', 'SAVING'];
  const PERSONA = { STUDENT: 'sinh viên', OFFICE_WORKER: 'dân công sở', SAVER: 'người tiết kiệm' };
  const PERSONA_ICON = { STUDENT: ['EDUCATION', 'Sinh viên'], OFFICE_WORKER: ['BILLS', 'Đi làm'], SAVER: ['SALARY', 'Tiết kiệm'] };
  /** Màu + icon riêng cho từng nhóm (giống các app ví / quản lý chi tiêu). */
  const CAT_STYLE = {
    FOOD: ['#f2711c', 'food'], TRANSPORT: ['#1c7ed6', 'transport'], SHOPPING: ['#e64980', 'shopping'],
    BILLS: ['#7950f2', 'bills'], HOUSING: ['#e8890c', 'home'], ENTERTAINMENT: ['#15aabf', 'fun'],
    HEALTH: ['#fa5252', 'health'], EDUCATION: ['#4c6ef5', 'book'], TRANSFER: ['#12b886', 'transfer'],
    SALARY: ['#2fb344', 'coin'], SAVING: ['#d99a00', 'piggy'], OTHER: ['#868e96', 'dots'], UNCATEGORIZED: ['#adb5bd', 'question'],
  };
  const STATUS = {
    EXCEEDED: { text: 'đã vượt', tone: 'danger', icon: 'warn' },
    WARNING: { text: 'sắp chạm', tone: 'warning', icon: 'alert' },
    OK: { text: 'trong hạn mức', tone: 'ok', icon: 'check' },
  };
  const TOKEN_KEY = 'so-tien:token';

  const $ = (id) => document.getElementById(id);
  const el = {
    whoami: $('whoami'), topActions: $('topActions'), monthLabel: $('monthLabel'),
    report: $('report'), thread: $('thread'), composer: $('composer'), quickText: $('quickText'),
    chips: $('chips'), budgets: $('budgets'), transactions: $('transactions'), txTitle: $('txTitle'),
    auth: $('auth'), app: $('app'), topbar: $('topbar'),
  };

  const state = {
    token: null, userId: null, user: null, month: currentMonth(),
    dash: null, chat: null, txs: [],
    editing: null, // { kind: 'budget'|'budget-new'|'tx'|'tx-del', key }
    chip: null,
  };

  // ---------- Tiện ích DOM ----------
  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'style') node.style.cssText = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  const ICONS = {
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    food: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-1 1-1.5 1-3M14 7c0-1 1-1.5 1-3"/>',
    transport: '<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 17v3M16 17v3"/><path d="M8 14h.01M16 14h.01"/>',
    shopping: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    bills: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    fun: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10.5v4M6 12.5h4"/><path d="M15.5 11.5h.01M17.5 13.5h.01"/>',
    health: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>',
    transfer: '<path d="M4 8h15l-3-3M20 16H5l3 3"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.3c-.4-.8-1.3-1.3-2.5-1.3-1.5 0-2.5.8-2.5 1.9 0 2.7 5 1.4 5 4.1 0 1.1-1 2-2.5 2-1.3 0-2.2-.6-2.6-1.5M12 6.5V8M12 16v1.5"/>',
    dots: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>',
    piggy: '<path d="M19 11c0-3.3-3.1-6-7-6-1 0-2 .2-2.8.5L7 4v2.6A5.8 5.8 0 0 0 5.2 9H3v4h2.2c.5 1.2 1.4 2.2 2.8 2.9V19h3v-2h2v2h3v-3.1c1.8-1 3-2.8 3-4.9z"/><path d="M15.5 10h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8h.01"/>',
  };
  function icon(name) {
    // Chuỗi SVG cố định do trang tự định nghĩa (không chứa dữ liệu người dùng)
    const wrap = document.createElement('span');
    wrap.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    return wrap.firstChild;
  }
  const avatar = () => h('span', { class: 'avatar', 'aria-hidden': 'true' }, icon('sparkle'));
  const catColor = (cat) => (CAT_STYLE[cat] || CAT_STYLE.OTHER)[0];
  function catIcon(cat, small) {
    const [color, name] = CAT_STYLE[cat] || CAT_STYLE.OTHER;
    return h('span', { class: 'cat-icon' + (small ? ' sm' : ''), style: `--c:${color}`, 'aria-hidden': 'true' }, icon(name));
  }

  // ---------- Tiền, ngày ----------
  const fmtVnd = (n) => `${n < 0 ? '−' : ''}${String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;

  function currentMonth() {
    const vn = new Date(Date.now() + 7 * 3600e3);
    return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  function shiftMonth(month, delta) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  const monthText = (m) => `tháng ${m.slice(5, 7)}/${m.slice(0, 4)}`;

  /** ISO -> các phần theo giờ VN */
  function vnParts(iso) {
    const vn = new Date(new Date(iso).getTime() + 7 * 3600e3);
    const p = (n) => String(n).padStart(2, '0');
    const ymd = `${vn.getUTCFullYear()}-${p(vn.getUTCMonth() + 1)}-${p(vn.getUTCDate())}`;
    return { ymd, hm: `${p(vn.getUTCHours())}:${p(vn.getUTCMinutes())}`, short: `${p(vn.getUTCDate())}/${p(vn.getUTCMonth() + 1)}` };
  }
  const nowTime = () => vnParts(new Date().toISOString()).hm;

  /** "2.500.000", "2500000", "2,5tr", "500k" -> số nguyên đồng; không đọc được -> null */
  function parseLimit(text) {
    const s = String(text).trim().toLowerCase().replace(/\s+/g, '').replace(/đ$/, '');
    const m = s.match(/^(\d+(?:[.,]\d+)?)(k|tr|triệu|nghìn)$/);
    if (m) {
      const mult = m[2] === 'k' || m[2] === 'nghìn' ? 1e3 : 1e6;
      const v = Math.round(Number(m[1].replace(',', '.')) * mult);
      return v > 0 ? v : null;
    }
    if (!/^[\d.,]+$/.test(s)) return null;
    const v = Number(s.replace(/[.,]/g, ''));
    return Number.isSafeInteger(v) && v > 0 ? v : null;
  }

  // ---------- Gọi API ----------
  async function api(method, path, body) {
    let res;
    try {
      const headers = body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json' };
      if (state.token) headers.authorization = `Bearer ${state.token}`;
      res = await fetch(`/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (_) {
      const err = new Error('Không kết nối được server. Kiểm tra mạng (hoặc cửa sổ npm run dev) rồi thử lại.');
      err.status = 0;
      throw err;
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    // Đang đăng nhập mà server báo 401 -> phiên hết hạn: quay về màn hình đăng nhập.
    if (res.status === 401 && state.token) {
      signOut('Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé.');
    }
    if (!res.ok) {
      const err = new Error(data && data.message ? [].concat(data.message).join('; ') : `Lỗi ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }
  const userPath = (rest) => `/users/${encodeURIComponent(state.userId)}${rest}`;

  // ---------- Đăng nhập / đăng ký ----------
  function field(label, input, full) {
    return h('label', { class: 'field' + (full ? ' full' : '') }, label, input);
  }

  function showScreen(signedIn) {
    el.auth.hidden = signedIn;
    el.topbar.hidden = el.app.hidden = !signedIn;
  }

  /** Cột trái màn hình đăng nhập: giới thiệu + thẻ minh họa (số liệu mẫu, không phải dữ liệu thật). */
  function authHero() {
    const perk = (name, text) => h('li', null, h('span', { class: 'flow-icon', 'aria-hidden': 'true' }, icon(name)), text);
    const sample = [['FOOD', 38], ['HOUSING', 27], ['TRANSPORT', 15], ['SHOPPING', 12], ['OTHER', 8]];
    return h('section', { class: 'auth-hero' },
      h('div', { class: 'auth-brand' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, icon('wallet')), 'Sổ tiền'),
      h('h1', { class: 'auth-title' }, 'Biết tiền mình đi đâu, mỗi ngày nhẹ nhàng hơn.'),
      h('p', { class: 'auth-lead' }, 'Ghi chi tiêu nhanh như nhắn tin. Trợ lý tự xếp nhóm, nhắc ngân sách và gợi ý cách để dành.'),
      h('ul', { class: 'perks' },
        perk('sparkle', 'Gõ "45k cơm trưa" là xong'),
        perk('chart', 'Thấy ngay tiền đi đâu trong tháng'),
        perk('shield', 'Dữ liệu chỉ mình bạn xem được')),
      h('div', { class: 'preview', 'aria-hidden': 'true' },
        h('span', { class: 'preview-label' }, 'Ví dụ: còn lại tháng này'),
        h('span', { class: 'preview-amount' }, '3.250.000đ'),
        h('div', { class: 'preview-bar' }, sample.map(([c, w]) => h('span', { style: `flex:${w};background:${catColor(c)}` })))));
  }

  function renderWelcome(errorText, mode) {
    mode = mode || 'login';
    const isRegister = mode === 'register';
    showScreen(false);
    el.thread.replaceChildren();

    const email = h('input', { type: 'email', autocomplete: 'email', required: true, spellcheck: 'false', placeholder: 'ban@email.com' });
    const password = h('input', {
      type: 'password', required: true, minlength: isRegister ? '8' : null,
      autocomplete: isRegister ? 'new-password' : 'current-password',
    });
    const name = isRegister ? h('input', { autocomplete: 'given-name', maxlength: '100', placeholder: 'Vd: An' }) : null;
    const income = isRegister ? h('input', { inputmode: 'numeric', placeholder: 'Vd: 8tr' }) : null;
    const goal = isRegister ? h('input', { inputmode: 'numeric', placeholder: 'Vd: 2tr' }) : null;

    // Chọn kiểu người dùng bằng 3 nút có icon thay cho ô select
    let persona = 'STUDENT';
    const personaPicker = isRegister ? h('div', { class: 'persona-picker', role: 'group', 'aria-label': 'Bạn là' }) : null;
    function renderPersona() {
      personaPicker.replaceChildren(...Object.entries(PERSONA_ICON).map(([value, [cat, text]]) =>
        h('button', { type: 'button', class: 'persona-option', 'aria-pressed': String(persona === value),
          onclick: () => { persona = value; renderPersona(); } }, catIcon(cat), text)));
    }
    if (isRegister) renderPersona();

    const err = h('p', { class: 'form-error', role: 'alert', hidden: !errorText }, errorText || '');
    const fail = (m) => { err.hidden = false; err.textContent = m; };
    const submit = h('button', { type: 'submit', class: 'btn' }, isRegister ? 'Tạo tài khoản' : 'Đăng nhập');

    const form = h('form', {
      class: 'edit-form auth-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const body = { email: email.value, password: password.value };
        if (isRegister) {
          if (password.value.length < 8) return fail('Mật khẩu cần ít nhất 8 ký tự.');
          body.name = name.value.trim() || null;
          body.persona = persona;
          for (const [key, input] of [['monthlyIncome', income], ['monthlySavingGoal', goal]]) {
            if (!input.value.trim()) continue;
            const v = parseLimit(input.value);
            if (!v) return fail('Số tiền chưa đúng. Ví dụ: 8.000.000 hoặc 8tr');
            body[key] = v;
          }
        }
        submit.disabled = true;
        try {
          const result = await api('POST', isRegister ? '/auth/register' : '/auth/login', body);
          await startSession(result.token, result.user);
        } catch (e2) {
          fail(e2.status === 409 ? 'Email này đã có tài khoản. Bấm "Đăng nhập" bên dưới nhé.' : e2.message);
        } finally {
          submit.disabled = false;
        }
      },
    },
      isRegister ? field('Tên gọi', name, true) : null,
      isRegister ? h('div', { class: 'field full' }, 'Bạn là', personaPicker) : null,
      field('Email', email, true),
      field(isRegister ? 'Mật khẩu (ít nhất 8 ký tự)' : 'Mật khẩu', password, true),
      isRegister ? field('Thu nhập mỗi tháng', income) : null,
      isRegister ? field('Muốn để dành / tháng', goal) : null,
      err,
      h('div', { class: 'form-actions' }, submit));

    const switcher = h('p', { class: 'hint' },
      isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? ',
      h('button', { type: 'button', class: 'text-btn', onclick: () => renderWelcome(null, isRegister ? 'login' : 'register') },
        isRegister ? 'Đăng nhập' : 'Tạo tài khoản miễn phí'));

    el.auth.replaceChildren(authHero(), h('section', { class: 'auth-panel' },
      h('div', { class: 'auth-card' },
        h('h2', null, isRegister ? 'Tạo sổ mới' : 'Chào mừng trở lại 👋'),
        h('p', { class: 'sub' }, isRegister ? 'Chỉ mất một phút. Thu nhập và mục tiêu có thể bỏ trống.' : 'Đăng nhập để xem sổ tiền của bạn.'),
        form, switcher)));
    (isRegister ? name : email).focus();
  }

  async function startSession(token, user) {
    state.token = token;
    state.user = user;
    state.userId = user.id;
    try { localStorage.setItem(TOKEN_KEY, token); } catch (_) { /* không có storage: bỏ qua */ }
    history.replaceState(null, '', `?${new URLSearchParams({ month: state.month })}`);
    const p = user.profile;
    el.whoami.textContent = `${user.name || 'Bạn'} · ${PERSONA[p.persona] || p.persona}`;
    showScreen(true);
    el.thread.replaceChildren();
    renderChips();
    await refresh();
  }

  /** Mở lại phiên cũ bằng token đã lưu. */
  async function resume(token) {
    state.token = token;
    el.auth.hidden = false;
    el.auth.replaceChildren(h('p', { class: 'loading', style: 'margin:auto' }, 'Đang mở sổ…'));
    try {
      await startSession(token, await api('GET', '/auth/me'));
    } catch (err) {
      if (err.status === 0) {
        // Mất mạng: giữ token đã lưu, tải lại trang khi có mạng là vào thẳng.
        state.token = null;
        renderWelcome(err.message);
      } else if (state.token) {
        signOut();
      }
    }
  }

  function signOut(message) {
    try { localStorage.removeItem(TOKEN_KEY); } catch (_) { /* bỏ qua */ }
    state.token = state.userId = state.user = null;
    state.editing = null;
    state.settingsOpen = false;
    history.replaceState(null, '', location.pathname);
    renderWelcome(message);
  }

  async function refresh() {
    el.monthLabel.textContent = `Tháng ${state.month.slice(5, 7)}/${state.month.slice(0, 4)}`;
    el.txTitle.textContent = `Giao dịch ${monthText(state.month)}`;
    const q = `?month=${state.month}`;
    try {
      const [dash, chat, txs] = await Promise.all([
        api('GET', userPath(`/insights/monthly/dashboard${q}`)),
        api('GET', userPath(`/insights/monthly/chat${q}`)).catch(() => null),
        api('GET', userPath(`/transactions${q}`)),
      ]);
      Object.assign(state, { dash, chat, txs: txs.transactions });
      renderReport();
      renderBudgets();
      renderTransactions();
    } catch (err) {
      if (!state.token) return; // đã đăng xuất (phiên hết hạn) — màn hình đăng nhập đang hiện
      el.report.replaceChildren(h('div', { class: 'card', role: 'alert' },
        h('p', { style: 'margin:0 0 10px' }, err.message),
        h('button', { type: 'button', class: 'pill', onclick: refresh }, 'Thử lại')));
    }
  }

  // ---------- Bong bóng báo cáo ----------
  function statusLine(b) {
    const s = STATUS[b.status];
    return h('span', { class: 'status', 'data-tone': s.tone }, icon(s.icon), `${b.percentUsed}%, ${s.text}`);
  }
  function track(progress, tone) {
    return h('div', { class: 'track', 'aria-hidden': 'true' }, h('div', { class: 'fill', 'data-tone': tone, style: `width:${progress}%` }));
  }

  function renderReport() {
    const cards = Object.fromEntries(state.dash.cards.map((c) => [c.type, c]));
    const greeting = state.chat ? state.chat.text.split('\n')[0] : null;
    const summary = cards.summary;
    const empty = !summary || (summary.expense.amount === 0 && summary.income.amount === 0);
    const net = summary ? summary.net.amount : 0;
    const name = state.user && state.user.name;

    // 1. Thẻ số dư
    const flow = (cls, iconName, label, value) => h('div', { class: `flow ${cls}` },
      h('span', { class: 'flow-icon', 'aria-hidden': 'true' }, icon(iconName)),
      h('span', null, h('span', { class: 'flow-label' }, label), h('span', { class: 'flow-value num' }, value)));
    const goal = cards.saving_goal;
    const hero = h('section', { class: 'hero', 'aria-label': 'Tổng quan tháng' },
      h('p', { class: 'hero-greet' }, `Xin chào${name ? `, ${name}` : ''} 👋`),
      h('p', { class: 'hero-label' }, net < 0 ? `Chi nhiều hơn thu ${monthText(state.month)}` : `Còn lại ${monthText(state.month)}`),
      h('p', { class: 'hero-amount num' }, summary ? summary.net.display : '0đ'),
      h('div', { class: 'hero-flows' },
        flow('in', 'down', 'Tiền vào', summary ? summary.income.display : '0đ'),
        flow('out', 'up', 'Tiền ra', summary ? summary.expense.display : '0đ'),
        summary && summary.saved && summary.saved.amount > 0 ? flow('save', 'piggy', 'Để dành', summary.saved.display) : null),
      net < 0 ? h('span', { class: 'hero-note' }, icon('alert'), 'Thử giảm bớt vài khoản nhỏ nhé') : null,
      goal ? h('div', { class: 'goal' },
        h('div', { class: 'goal-head' }, h('span', null, goal.achieved ? '🎉 Đã đạt mục tiêu để dành' : '🎯 Mục tiêu để dành'),
          h('span', { class: 'num' }, `${goal.saved.display} / ${goal.target.display}`)),
        h('div', { class: 'track', 'aria-hidden': 'true' }, h('div', { class: 'fill', style: `width:${goal.progress}%` })),
        goal.estimated ? h('p', { class: 'goal-note' }, 'Ước tính từ thu − chi. Ghi khoản để dành để theo dõi chính xác.') : null) : null,
      h('div', { class: 'hero-actions' },
        h('button', { type: 'button', class: 'hero-btn', onclick: startSaving }, icon('piggy'), 'Ghi khoản để dành'),
        h('button', { type: 'button', class: 'hero-btn ghost', onclick: () => openSettings() },
          icon('gear'), state.user && state.user.profile.monthlySavingGoal ? 'Sửa mục tiêu' : 'Đặt mục tiêu')));

    // 2. Tiền đi đâu
    let breakdown = null;
    if (cards.breakdown && cards.breakdown.items.length) {
      const items = cards.breakdown.items;
      breakdown = h('section', { class: 'card', 'aria-labelledby': 'bdTitle' },
        h('div', { class: 'card-head' }, h('h2', { id: 'bdTitle' }, cards.breakdown.title || 'Tiền đi đâu')),
        h('div', { class: 'stack', 'aria-hidden': 'true' },
          items.map((i) => h('span', { style: `flex:${Math.max(i.percent, 2)};--c:${catColor(i.category)}` }))),
        h('ul', { class: 'legend' }, items.slice(0, 6).map((i) => h('li', null, catIcon(i.category, true),
          h('div', { class: 'legend-main' },
            h('div', { class: 'legend-top' }, h('span', null, i.label), h('span', { class: 'num' }, i.amount.display)),
            h('div', { class: 'legend-sub' }, `${i.percent}% tổng chi`))))));
    }

    // 3. Trợ lý nhận xét
    const watch = cards.budgets ? cards.budgets.items.filter((b) => b.status !== 'OK') : [];
    const more = [];
    if (cards.headline && cards.headline.insights.length) {
      more.push(h('div', null, h('h3', null, 'Nhận xét'), h('ul', null, cards.headline.insights.map((t) => h('li', null, t)))));
    }
    if (cards.recommendations && cards.recommendations.items.length > 1) {
      more.push(h('div', null, h('h3', null, 'Gợi ý khác'), h('ul', null, cards.recommendations.items.slice(1).map((t) => h('li', null, t)))));
    }
    const assistant = h('section', { class: 'card', 'aria-label': 'Trợ lý nhận xét' },
      h('div', { class: 'assistant-head' }, avatar(),
        h('span', null, h('span', { class: 'assistant-name' }, 'Trợ lý của bạn'),
          h('span', { class: 'assistant-sub' }, greeting || `Nhận xét ${monthText(state.month)}`))),
      h('p', { class: 'verdict' }, empty ? 'Bắt đầu ghi khoản đầu tiên nhé!' : (cards.headline ? cards.headline.text : `Báo cáo ${monthText(state.month)}`)),
      watch.length ? h('div', { class: 'alerts' }, watch.map((b) => h('div', null,
        h('div', { class: 'alert-row' }, catIcon(b.category, true),
          h('div', { class: 'legend-main' }, h('div', { class: 'legend-top' }, h('span', null, b.label), statusLine(b)))),
        track(b.progress, b.tone)))) : null,
      empty ? h('p', { class: 'tip' }, icon('bulb'), h('span', null, 'Gõ vào ô bên dưới như nhắn tin, ví dụ: 45k cơm trưa')) : null,
      !empty && cards.recommendations ? h('p', { class: 'tip' }, icon('bulb'), h('span', null, cards.recommendations.items[0])) : null,
      more.length ? h('details', { class: 'more' }, h('summary', null, 'Xem thêm phân tích'), h('div', { class: 'more-body' }, more)) : null);

    el.report.replaceChildren(...(state.settingsOpen ? [renderSettings()] : []), hero, assistant, breakdown || '');
  }

  // ---------- Để dành & cài đặt ----------
  /** Chọn sẵn nhóm "Để dành" rồi đưa con trỏ vào ô ghi nhanh. */
  function startSaving() {
    state.chip = 'SAVING';
    renderChips();
    el.quickText.placeholder = 'Vd: bỏ heo 500k, gửi tiết kiệm 2tr';
    el.quickText.focus();
    el.composer.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  function openSettings() {
    state.settingsOpen = true;
    renderReport();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderSettings() {
    const p = state.user.profile;
    const name = h('input', { value: state.user.name || '', maxlength: '100', placeholder: 'Vd: An' });
    const money = (v) => (v ? fmtVnd(v).replace('đ', '') : '');
    const income = h('input', { inputmode: 'numeric', value: money(p.monthlyIncome), placeholder: 'Bỏ trống nếu không muốn khai' });
    const goal = h('input', { inputmode: 'numeric', value: money(p.monthlySavingGoal), placeholder: 'Vd: 2tr' });
    let persona = p.persona;
    const picker = h('div', { class: 'persona-picker', role: 'group', 'aria-label': 'Bạn là' });
    const drawPicker = () => picker.replaceChildren(...Object.entries(PERSONA_ICON).map(([value, [cat, text]]) =>
      h('button', { type: 'button', class: 'persona-option', 'aria-pressed': String(persona === value),
        onclick: () => { persona = value; drawPicker(); } }, catIcon(cat), text)));
    drawPicker();
    const err = h('p', { class: 'form-error', role: 'alert', hidden: true });
    const fail = (m) => { err.hidden = false; err.textContent = m; };
    const close = () => { state.settingsOpen = false; renderReport(); };

    const form = h('form', {
      class: 'edit-form settings-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const body = { name: name.value.trim() || null, persona };
        for (const [key, input] of [['monthlyIncome', income], ['monthlySavingGoal', goal]]) {
          if (!input.value.trim()) { body[key] = null; continue; }
          const v = parseLimit(input.value);
          if (!v) return fail('Số tiền chưa đúng. Ví dụ: 8.000.000 hoặc 8tr');
          body[key] = v;
        }
        try {
          state.user = await api('PATCH', userPath('/profile'), body);
          el.whoami.textContent = `${state.user.name || 'Bạn'} · ${PERSONA[state.user.profile.persona] || state.user.profile.persona}`;
          state.settingsOpen = false;
          await refresh();
        } catch (e2) { fail(e2.message); }
      },
    },
      h('div', { class: 'field full' }, 'Tên gọi', name),
      h('div', { class: 'field full' }, 'Bạn là', picker),
      h('label', { class: 'field' }, 'Thu nhập mỗi tháng', income),
      h('label', { class: 'field' }, 'Mục tiêu để dành mỗi tháng', goal),
      err,
      h('div', { class: 'form-actions' },
        h('button', { type: 'submit', class: 'btn' }, 'Lưu'),
        h('button', { type: 'button', class: 'btn secondary', onclick: close }, 'Hủy')));
    setTimeout(() => goal.focus());
    return h('section', { class: 'card', 'aria-labelledby': 'settingsTitle' },
      h('div', { class: 'card-head' }, h('h2', { id: 'settingsTitle' }, 'Cài đặt của bạn')),
      h('p', { class: 'hint', style: 'text-align:left;margin:0 0 4px' },
        'Bỏ trống mục tiêu nếu chưa muốn đặt. Tiến độ tính theo các khoản bạn ghi vào nhóm "Để dành".'),
      form);
  }

  // ---------- Ghi nhanh ----------
  function renderChips() {
    const chip = (cat, text) => h('button', {
      type: 'button', class: 'chip' + (cat ? '' : ' plain'), 'aria-pressed': String(state.chip === cat),
      onclick: () => { state.chip = cat; renderChips(); },
    }, cat ? catIcon(cat) : null, text);
    el.chips.replaceChildren(chip(null, 'Tự đoán nhóm'), ...CHIP_CATS.map((c) => chip(c, LABEL[c])));
  }

  el.composer.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = el.quickText.value.trim();
    if (!text) return;
    const send = el.composer.querySelector('.send-btn');
    send.disabled = true;

    const userMsg = h('li', { class: 'msg user' }, h('div', { class: 'bubble' }, text), h('span', { class: 'msg-time' }, nowTime()));
    const replyBubble = h('div', { class: 'bubble' }, h('p', { class: 'loading' }, 'Đang ghi…'));
    const replyMsg = h('li', { class: 'msg' }, avatar(), replyBubble);
    el.thread.append(userMsg, replyMsg);

    try {
      const result = await api('POST', userPath('/transactions/quick'), { text, category: state.chip || undefined });
      el.quickText.value = '';
      state.chip = null;
      renderChips();
      renderReply(replyBubble, result);
      if (result.month !== state.month) state.month = result.month;
      await refresh();
    } catch (err) {
      replyBubble.classList.add('error');
      replyBubble.replaceChildren(h('p', null, err.message));
    } finally {
      send.disabled = false;
      el.quickText.focus();
      replyMsg.scrollIntoView({ block: 'end', behavior: 'smooth' });
    }
  });

  function renderReply(bubble, result) {
    const tx = result.transaction;
    const text = h('p', null, result.reply);
    const actions = h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'pill', onclick: () => showRecategorize() }, 'Đổi nhóm'),
      h('button', { type: 'button', class: 'pill', onclick: undo }, 'Hoàn tác'));
    bubble.replaceChildren(text, actions);

    function showRecategorize() {
      const select = h('select', { 'aria-label': 'Nhóm mới' },
        CATS.map(([c, l]) => h('option', { value: c, selected: c === tx.category }, l)));
      const err = h('p', { class: 'form-error', role: 'alert', hidden: true });
      actions.replaceChildren(
        h('label', { class: 'field' }, 'Chuyển sang nhóm', select),
        h('button', { type: 'button', class: 'btn', onclick: async () => {
          try {
            const updated = await api('PATCH', userPath(`/transactions/${tx.id}`), { category: select.value });
            tx.category = updated.category;
            text.textContent = `${result.reply} Đã chuyển sang nhóm ${LABEL[updated.category].toLowerCase()}.`;
            renderReply(bubble, { ...result, reply: text.textContent });
            await refresh();
          } catch (e) { err.hidden = false; err.textContent = e.message; }
        } }, 'Lưu'),
        h('button', { type: 'button', class: 'btn secondary', onclick: () => renderReply(bubble, result) }, 'Hủy'),
        err);
      select.focus();
    }

    async function undo() {
      try {
        await api('DELETE', userPath(`/transactions/${tx.id}`));
        bubble.replaceChildren(h('p', null, 'Đã hoàn tác, khoản này không còn trong sổ.'));
        await refresh();
      } catch (e) {
        bubble.replaceChildren(text, h('p', { class: 'form-error', role: 'alert' }, e.message));
      }
    }
  }

  // ---------- Ngân sách ----------
  function renderBudgets() {
    const card = state.dash.cards.find((c) => c.type === 'budgets');
    const items = card ? card.items : [];
    const nodes = items.map((b) => {
      if (state.editing && state.editing.kind === 'budget' && state.editing.key === b.category) return budgetForm(b);
      return h('button', { type: 'button', class: 'budget-row row-btn', 'aria-label': `Sửa ngân sách ${b.label}`, onclick: () => edit('budget', b.category) },
        h('span', { class: 'row' },
          catIcon(b.category),
          h('span', { class: 'row-main' },
            h('span', { class: 'row-top' }, h('span', { class: 'row-title' }, b.label), statusLine(b)),
            h('span', { class: 'row-sub num' }, b.remaining.amount > 0
              ? `${b.spent.display} / ${b.limit.display} · còn ${b.remaining.display}`
              : `${b.spent.display} / ${b.limit.display}`))),
        track(b.progress, b.tone));
    });
    if (state.editing && state.editing.kind === 'budget-new') nodes.push(budgetForm(null, items));
    if (!items.length && !nodes.length) nodes.push(h('p', { class: 'empty-note' }, 'Chưa có ngân sách. Bấm "+ Thêm" để đặt hạn mức cho một nhóm, trợ lý sẽ nhắc khi sắp chạm.'));
    el.budgets.replaceChildren(...nodes);
  }

  function budgetForm(budget, existing) {
    const used = new Set((existing || []).map((b) => b.category));
    const select = budget ? null : h('select', { 'aria-label': 'Nhóm' },
      BUDGETABLE.filter(([c]) => !used.has(c)).map(([c, l]) => h('option', { value: c }, l)));
    const limit = h('input', { inputmode: 'numeric', value: budget ? budget.limit.display.replace('đ', '') : '', placeholder: '2.000.000 hoặc 2tr' });
    const err = h('p', { class: 'form-error', role: 'alert', hidden: true });
    const fail = (m) => { err.hidden = false; err.textContent = m; };

    const form = h('form', {
      class: 'edit-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const value = parseLimit(limit.value);
        if (!value) return fail('Hạn mức chưa đúng. Ví dụ: 2.000.000 hoặc 2tr');
        const category = budget ? budget.category : select.value;
        try {
          await api('PUT', userPath(`/budgets/${category}`), { monthlyLimit: value });
          state.editing = null;
          await refresh();
        } catch (e2) { fail(e2.message); }
      },
    },
      budget ? h('p', { class: 'full row-title' }, budget.label) : h('label', { class: 'field full' }, 'Nhóm', select),
      h('label', { class: 'field full' }, 'Hạn mức mỗi tháng', limit),
      err,
      h('div', { class: 'form-actions' },
        h('button', { type: 'submit', class: 'btn' }, 'Lưu'),
        h('button', { type: 'button', class: 'btn secondary', onclick: cancelEdit }, 'Hủy'),
        h('span', { class: 'spacer' }),
        budget ? h('button', { type: 'button', class: 'text-btn', style: 'color: var(--critical-ink)', onclick: async () => {
          try {
            await api('DELETE', userPath(`/budgets/${budget.category}`));
            state.editing = null;
            await refresh();
          } catch (e2) { fail(e2.message); }
        } }, 'Xóa ngân sách') : null));
    setTimeout(() => (select || limit).focus());
    return form;
  }

  // ---------- Giao dịch ----------
  function categoryText(t) {
    if (t.category === 'UNCATEGORIZED' && t.suggestedCategory) return `${LABEL[t.suggestedCategory]} (tự đoán)`;
    return LABEL[t.category] || t.category;
  }

  function renderTransactions() {
    if (!state.txs.length) {
      el.transactions.replaceChildren(h('p', { class: 'empty-note' }, 'Chưa có giao dịch nào trong tháng này. Ghi khoản đầu tiên ở ô "Ghi nhanh" nhé.'));
      return;
    }
    el.transactions.replaceChildren(...state.txs.map((t) => {
      const ed = state.editing;
      if (ed && ed.kind === 'tx' && ed.key === t.id) return txForm(t);
      const title = t.description || LABEL[t.category] || '(không ghi chú)';
      const shownCat = t.category === 'UNCATEGORIZED' && t.suggestedCategory ? t.suggestedCategory : t.category;
      // Cả dòng là một nút: bấm để sửa (xóa nằm trong form sửa)
      const row = h('button', { type: 'button', class: 'row row-btn', 'aria-label': `Sửa ${title}`, onclick: () => edit('tx', t.id) },
        catIcon(t.direction === 'INCOME' && shownCat === 'UNCATEGORIZED' ? 'SALARY' : shownCat),
        h('span', { class: 'row-main' },
          h('span', { class: 'row-title' }, title),
          h('span', { class: 'row-sub' }, `${categoryText(t)} · ${vnParts(t.occurredAt).short}`)),
        h('span', { class: 'row-amount num' + (t.direction === 'INCOME' ? ' income' : '') },
          `${t.direction === 'INCOME' ? '+' : '−'}${fmtVnd(t.amount)}`));
      if (ed && ed.kind === 'tx-del' && ed.key === t.id) {
        return h('div', null, row, h('div', { class: 'confirm', role: 'alert' },
          h('span', null, 'Xóa khoản này khỏi sổ?'),
          h('button', { type: 'button', class: 'btn danger', onclick: async () => {
            try {
              await api('DELETE', userPath(`/transactions/${t.id}`));
              state.editing = null;
              await refresh();
            } catch (e) { alertInline(e.message); }
          } }, 'Xóa'),
          h('button', { type: 'button', class: 'btn secondary', onclick: cancelEdit }, 'Không')));
      }
      return row;
    }));
  }

  function txForm(t) {
    const p = vnParts(t.occurredAt);
    const amount = h('input', { inputmode: 'numeric', value: fmtVnd(t.amount).replace('đ', '') });
    const direction = h('select', null,
      h('option', { value: 'EXPENSE', selected: t.direction === 'EXPENSE' }, 'Chi'),
      h('option', { value: 'INCOME', selected: t.direction === 'INCOME' }, 'Thu'));
    const category = h('select', null, CATS.map(([c, l]) => h('option', { value: c, selected: c === t.category }, l)));
    const date = h('input', { type: 'date', value: p.ymd });
    const note = h('input', { value: t.description || '', placeholder: 'Ghi chú' });
    const err = h('p', { class: 'form-error', role: 'alert', hidden: true });

    const form = h('form', {
      class: 'edit-form',
      onsubmit: async (e) => {
        e.preventDefault();
        const patch = { amount: amount.value, direction: direction.value, category: category.value, description: note.value };
        if (date.value && date.value !== p.ymd) patch.timestamp = `${date.value} ${p.hm}`;
        try {
          await api('PATCH', userPath(`/transactions/${t.id}`), patch);
          state.editing = null;
          await refresh();
        } catch (e2) { err.hidden = false; err.textContent = e2.message; }
      },
    },
      h('label', { class: 'field' }, 'Số tiền', amount),
      h('label', { class: 'field' }, 'Thu hay chi', direction),
      h('label', { class: 'field' }, 'Nhóm', category),
      h('label', { class: 'field' }, 'Ngày', date),
      h('label', { class: 'field full' }, 'Ghi chú', note),
      err,
      h('div', { class: 'form-actions' },
        h('button', { type: 'submit', class: 'btn' }, 'Lưu'),
        h('button', { type: 'button', class: 'btn secondary', onclick: cancelEdit }, 'Hủy'),
        h('span', { class: 'spacer' }),
        h('button', { type: 'button', class: 'text-btn', style: 'color: var(--critical-ink)', onclick: () => edit('tx-del', t.id) }, 'Xóa giao dịch')));
    setTimeout(() => amount.focus());
    return form;
  }

  function alertInline(message) {
    el.transactions.prepend(h('p', { class: 'form-error', role: 'alert' }, message));
  }

  // ---------- Trạng thái sửa ----------
  function edit(kind, key) {
    state.editing = { kind, key };
    renderBudgets();
    renderTransactions();
  }
  function cancelEdit() {
    state.editing = null;
    renderBudgets();
    renderTransactions();
  }

  // ---------- Sự kiện thanh trên ----------
  $('prevMonth').addEventListener('click', () => changeMonth(-1));
  $('nextMonth').addEventListener('click', () => changeMonth(1));
  $('addBudget').addEventListener('click', () => edit('budget-new', null));
  $('switchUser').addEventListener('click', () => signOut());
  $('settingsBtn').addEventListener('click', () => (state.settingsOpen ? (state.settingsOpen = false, renderReport()) : openSettings()));
  function changeMonth(delta) {
    state.month = shiftMonth(state.month, delta);
    state.editing = null;
    history.replaceState(null, '', `?${new URLSearchParams({ month: state.month })}`);
    refresh();
  }

  // ---------- Bắt đầu ----------
  const params = new URLSearchParams(location.search);
  if (/^\d{4}-\d{2}$/.test(params.get('month') || '')) state.month = params.get('month');
  let saved = null;
  try { saved = localStorage.getItem(TOKEN_KEY); } catch (_) { /* bỏ qua */ }
  if (saved) resume(saved);
  else renderWelcome();
})();
