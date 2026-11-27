/* Shared sample data and chart helpers for the three mockup options.
   Figures agree across all six pages. "Today" is Friday 27 November 2026. */

const STAGES = [
  { key: 'new', name: 'New', prob: 10, bg: '#CDD8DB', fg: '#073B4C' },
  { key: 'qualified', name: 'Qualified', prob: 25, bg: '#118AB2', fg: '#FFFFFF' },
  { key: 'proposal', name: 'Proposal', prob: 50, bg: '#FFC145', fg: '#073B4C' },
  { key: 'negotiation', name: 'Negotiation', prob: 75, bg: '#F78C6B', fg: '#073B4C' },
  { key: 'won', name: 'Won', prob: 100, bg: '#06D6A0', fg: '#073B4C' },
  { key: 'lost', name: 'Lost', prob: 0, bg: '#073B4C', fg: '#FFFFFF' },
];
const stage = (k) => STAGES.find((s) => s.key === k);

const MONTHS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const REVENUE_WON = [9600, 17800, 21400, 38200, 24700, 31500];
const DEALS_WON = [1, 2, 2, 3, 2, 3];

const SUMMARY = {
  openValue: 329000,
  expected: 153405,
  openCount: 30,
  wonRevenue: 143200,
  wonCount: 13,
  late: 4,
  avgDeal: 10967,
};

const FUNNEL = [
  { stage: 'new', count: 43, value: 472200 },
  { stage: 'qualified', count: 36, value: 430900 },
  { stage: 'proposal', count: 28, value: 354100 },
  { stage: 'negotiation', count: 20, value: 241700 },
  { stage: 'won', count: 13, value: 143200 },
];

const EXPECTED_LABELS = ['Late', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'];
const EXPECTED_VALUES = [14200, 31800, 38600, 27400, 19900, 12300, 9205];

const COLUMNS = {
  new: { count: 7, value: 41300, expected: 4130 },
  qualified: { count: 8, value: 76800, expected: 19200 },
  proposal: { count: 8, value: 112400, expected: 56200 },
  negotiation: { count: 7, value: 98500, expected: 73875 },
  won: { count: 13, value: 143200, expected: 143200 },
  lost: { count: 7, value: 52900, expected: 0 },
};

// Cards shown on the board. [name, organization, contact initials, value, probability, close date, days late]
const CARDS = {
  new: [
    ['Spring gift set order', 'Linden & Larch Gifts', 'MO', 6200, 10, 'Dec 18'],
    ['Private-label bar run', 'Tidewater Wholesale', 'JB', 12400, 10, 'Jan 12'],
    ['Hotel amenity trial', 'The Alder Hotel', 'TR', 5800, 10, 'Nov 20', 7],
    ['Café hand soap refill', 'Corner Press Café', 'AS', 3100, 10, 'Dec 5'],
  ],
  qualified: [
    ['Spa amenity kit', 'Harbour Spa', 'PN', 14600, 25, 'Dec 14'],
    ['Seasonal gift sets', 'Marlow & Finch', 'LK', 9800, 25, 'Dec 22'],
    ['Wholesale reorder', 'Greenfield Grocers', 'DW', 11200, 25, 'Nov 15', 12],
    ['Wellness studio range', 'Still Water Studio', 'EH', 7400, 25, 'Jan 9'],
  ],
  proposal: [
    ['Hotel group supply', 'Alder Hotel Group', 'TR', 28500, 50, 'Dec 10'],
    ['Online launch bundle', 'Pebble & Pine Online', 'RC', 16900, 50, 'Dec 3'],
    ['Deli counter soap', 'Fairview Deli', 'GM', 6300, 50, 'Nov 22', 5],
    ['Private-label run', 'Northgate Wholesale', 'JB', 21000, 50, 'Jan 20'],
  ],
  negotiation: [
    ['Spa chain rollout', 'Harbour Spa', 'PN', 32400, 75, 'Nov 30'],
    ['Holiday gift sets', 'Linden & Larch Gifts', 'MO', 18700, 75, 'Dec 8'],
    ['Restaurant group refills', 'Corner Press Café', 'AS', 9600, 75, 'Nov 18', 9],
    ['Wholesale annual order', 'Greenfield Grocers', 'DW', 24300, 75, 'Dec 19'],
  ],
  won: [
    ['Autumn gift sets', 'Marlow & Finch', 'LK', 11800, 100, 'Nov 24'],
    ['Boutique bar order', 'Linden & Larch Gifts', 'MO', 8600, 100, 'Nov 19'],
    ['Guest room refills', 'The Alder Hotel', 'TR', 11100, 100, 'Nov 12'],
  ],
  lost: [
    ['Café starter pack', 'Corner Press Café', 'AS', 2900, 0, 'Nov 14'],
    ['Spa trial order', 'Still Water Studio', 'EH', 4800, 0, 'Nov 2'],
    ['Private-label run', 'Northgate Wholesale', 'JB', 15200, 0, 'Oct 21'],
  ],
};

const FOLLOWUPS = [
  { text: 'Send revised quote', on: 'Hotel group supply', date: 'Nov 21', late: 6 },
  { text: 'Call back about samples', on: 'Maya Okafor', date: 'Nov 24', late: 3 },
  { text: 'Confirm delivery date', on: 'Autumn gift sets', date: 'Nov 26', late: 1 },
  { text: 'Check contract terms', on: 'Spa chain rollout', date: 'Nov 30' },
  { text: 'Email price list', on: 'Tom Reyes', date: 'Dec 2' },
  { text: 'Book tasting visit', on: 'Fairview Deli', date: 'Dec 4' },
  { text: 'Send gift set photos', on: 'Pebble & Pine Online', date: 'Dec 9' },
  { text: 'Review annual order', on: 'Wholesale annual order', date: 'Dec 11' },
];

const ACTIVITY = [
  { type: 'stage', text: 'Moved from Proposal to Negotiation', on: 'Spa chain rollout', when: 'Today, 09:12' },
  { type: 'call', text: 'Call about unscented options', on: 'Maya Okafor', when: 'Nov 26' },
  { type: 'email', text: 'Sent revised quote', on: 'Hotel group supply', when: 'Nov 26' },
  { type: 'stage', text: 'Moved from Negotiation to Won', on: 'Autumn gift sets', when: 'Nov 24' },
  { type: 'note', text: 'Wants refill pouches for guest rooms', on: 'Tom Reyes', when: 'Nov 24' },
  { type: 'email', text: 'Shared sample catalogue', on: 'Still Water Studio', when: 'Nov 23' },
  { type: 'call', text: 'Intro call, asked for pricing', on: 'Dana Whitfield', when: 'Nov 22' },
  { type: 'stage', text: 'Moved from New to Qualified', on: 'Spa amenity kit', when: 'Nov 21' },
];

const TYPE_LABEL = { stage: 'Stage', call: 'Call', email: 'Email', note: 'Note' };

/* ---------- formatting ---------- */
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US') + ' USD';
const usdShort = (n) => '$' + Math.round(n).toLocaleString('en-US');
const kfmt = (n) => (n >= 1000 ? n / 1000 + 'k' : String(n));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function chip(key, label) {
  const s = stage(key);
  return `<span class="chip" style="background:${s.bg};color:${s.fg}">${label || s.name}</span>`;
}

/* ---------- SVG charts ---------- */
function lineChart(labels, values, o) {
  const W = 560, H = o.h || 230, L = 52, R = 16, T = 14, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const x = (i) => L + (iw * i) / (values.length - 1);
  const y = (v) => T + ih - (ih * v) / o.max;
  let g = '';
  for (let v = 0; v <= o.max; v += o.step) {
    g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E3EAEC"/>`;
    g += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${kfmt(v)}</text>`;
  }
  labels.forEach((l, i) => (g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="ax">${l}</text>`));
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `${x(0)},${y(0)} ${pts} ${x(values.length - 1)},${y(0)}`;
  const dots = values
    .map(
      (v, i) =>
        `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#fff" stroke="${o.color}" stroke-width="3"><title>${labels[i]}: ${usd(v)}</title></circle>`
    )
    .join('');
  const last = values.length - 1;
  const lab = `<text x="${x(last) - 4}" y="${y(values[last]) - 12}" text-anchor="end" class="axv">${usdShort(values[last])}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${o.label}">${g}<polygon points="${area}" fill="${o.color}" fill-opacity="0.14"/><polyline points="${pts}" fill="none" stroke="${o.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${dots}${lab}</svg>`;
}

function barChart(labels, values, o) {
  const W = 560, H = o.h || 230, L = 52, R = 16, T = 22, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const slot = iw / values.length, bw = Math.min(46, slot * 0.58);
  const y = (v) => T + ih - (ih * v) / o.max;
  let g = '';
  for (let v = 0; v <= o.max; v += o.step) {
    g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E3EAEC"/>`;
    g += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${o.fmt ? o.fmt(v) : kfmt(v)}</text>`;
  }
  values.forEach((v, i) => {
    const cx = L + slot * i + slot / 2;
    const col = Array.isArray(o.color) ? o.color[i] : o.color;
    g += `<rect x="${cx - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" rx="6" fill="${col}"><title>${labels[i]}: ${o.tip ? o.tip(v) : usd(v)}</title></rect>`;
    g += `<text x="${cx}" y="${y(v) - 6}" text-anchor="middle" class="axv">${o.fmt ? o.fmt(v) : kfmt(v)}</text>`;
    g += `<text x="${cx}" y="${H - 8}" text-anchor="middle" class="ax">${labels[i]}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${o.label}">${g}</svg>`;
}

function funnelHTML() {
  const max = FUNNEL[0].value;
  return FUNNEL.map((f) => {
    const s = stage(f.stage);
    const w = Math.max(34, (f.value / max) * 100);
    return `<div class="fn-row"><div class="fn-bar" style="width:${w}%;background:${s.bg};color:${s.fg}"><b>${s.name}</b><span>${f.count} deals</span></div><div class="fn-val mono">${usd(f.value)}</div></div>`;
  }).join('');
}

function followupsHTML(n) {
  return FOLLOWUPS.slice(0, n)
    .map(
      (f) => `<li class="fu ${f.late ? 'over' : ''}">
        <input type="checkbox" aria-label="Mark done: ${esc(f.text)}">
        <div class="fu-main"><div class="fu-t">${esc(f.text)}</div><a href="#">${esc(f.on)}</a></div>
        <div class="fu-d mono">${f.late ? f.late + (f.late === 1 ? ' day overdue' : ' days overdue') : f.date}</div>
      </li>`
    )
    .join('');
}

function activityHTML(n) {
  return ACTIVITY.slice(0, n)
    .map(
      (a) => `<li class="act"><span class="tag tag-${a.type}">${TYPE_LABEL[a.type]}</span>
        <div class="act-main"><div>${esc(a.text)}</div><a href="#">${esc(a.on)}</a></div>
        <div class="act-when mono">${a.when}</div></li>`
    )
    .join('');
}

function cardHTML(c, k) {
  const [name, org, who, val, prob, date, late] = c;
  return `<article class="card ${late ? 'is-late' : ''}">
    <a class="card-name" href="#">${esc(name)}</a>
    <div class="card-org">${esc(org)}</div>
    <div class="card-val mono">${usd(val)}</div>
    <div class="card-row"><span class="who" title="Contact">${who}</span>
      <span class="mono ${late ? 'late-text' : 'muted'}" title="${late ? late + ' days late' : ''}">${date}</span>
      ${late ? `<span class="late-pill">LATE</span>` : ''}
      <span class="mono prob">${prob}%</span></div>
  </article>`;
}

function boardHTML(opts) {
  opts = opts || {};
  return STAGES.map((s) => {
    const col = COLUMNS[s.key];
    const cards = CARDS[s.key].map((c) => cardHTML(c, s.key)).join('');
    const more = col.count - CARDS[s.key].length;
    return `<section class="col col-${s.key}" style="--sc:${s.bg};--sf:${s.fg}">
      ${opts.header(s, col)}
      <div class="col-body">${cards}${more > 0 ? `<div class="more">+ ${more} more</div>` : ''}</div>
      <button class="add-deal">+ Add deal</button>
    </section>`;
  }).join('');
}

function nav(items, active) {
  return items
    .map((n) => `<a href="#" class="nav-i ${n === active ? 'on' : ''}">${n}</a>`)
    .join('');
}
const NAV_ITEMS = ['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations'];
