/* Option B: render shell + page */
(function () {
  const page = document.body.dataset.page;
  const top = `<header class="top"><div class="brand"><i></i>Accountable</div><nav class="nav">${nav(NAV_ITEMS, page === 'dashboard' ? 'Dashboard' : 'Pipeline')}</nav><div class="sp"></div><button class="btn">+ Add deal</button></header>`;
  const openStack = STAGES.slice(0, 4).map((s) => `<div style="width:${(COLUMNS[s.key].value / SUMMARY.openValue) * 100}%;background:${s.bg}" title="${s.name}: ${usd(COLUMNS[s.key].value)}"></div>`).join('');

  function dashboard() {
    const mini = (l, n, c) => `<div class="mini ${c || ''}"><div class="lbl">${l}</div><div class="n">${n}</div></div>`;
    return `<div class="wrap">
      <div class="hello">Good morning, here is where things stand</div>
      <div class="sub-hello">Friday 27 November 2026. ${SUMMARY.late} deals are late and 3 follow-ups are overdue.</div>
      <div class="g12">
        <div class="hero s7">
          <div><div class="lbl">Open pipeline</div><div class="big">${usd(SUMMARY.openValue)}</div></div>
          <div><div class="pair"><div><div class="lbl">Expected revenue</div><div class="n">${usd(SUMMARY.expected)}</div></div><div><div class="lbl">Open deals</div><div class="n">${SUMMARY.openCount}</div></div></div>
          <div class="stack">${openStack}</div><div class="sc">Open value by stage: New, Qualified, Proposal, Negotiation</div></div>
        </div>
        <div class="minis s5">
          ${mini('Won, last 6 months', usd(SUMMARY.wonRevenue))}
          ${mini('Deals won', SUMMARY.wonCount)}
          ${mini('Average open deal', usd(SUMMARY.avgDeal))}
          ${mini('Late deals', SUMMARY.late, 'alert')}
        </div>
      </div>
      <div class="g12">
        <div class="panel s7"><h2>Revenue won by month</h2><div class="cap">Won deals by close date. Axis in USD.</div>${lineChart(MONTHS, REVENUE_WON, { max: 40000, step: 10000, color: '#06D6A0', label: 'Revenue won by month', h: 250 })}</div>
        <div class="panel s5"><h2>Deals won by month</h2><div class="cap">Number of Won deals per month.</div>${barChart(MONTHS, DEALS_WON, { max: 4, step: 1, color: '#FFC145', fmt: (v) => v, tip: (v) => v + ' deals', label: 'Deals won by month', h: 250 })}</div>
      </div>
      <div class="g12">
        <div class="panel s5"><h2>Pipeline funnel</h2><div class="cap">Deals at each stage or later. Lost deals are left out.</div>${funnelHTML()}</div>
        <div class="panel s7"><h2>Expected revenue by close month</h2><div class="cap">Open deals, value x probability. Axis in USD. Deals closing after April are not shown.</div>${barChart(EXPECTED_LABELS, EXPECTED_VALUES, { max: 40000, step: 10000, color: ['#EF476F', '#118AB2', '#118AB2', '#118AB2', '#118AB2', '#118AB2', '#118AB2'], label: 'Expected revenue by close month', h: 260 })}</div>
      </div>
      <div class="g12">
        <div class="panel s6"><h2>Follow-ups</h2><div class="cap">Overdue first, then upcoming.</div><ul>${followupsHTML(8)}</ul></div>
        <div class="panel s6"><h2>Recent activity</h2><div class="cap">Latest notes, calls, emails and stage changes.</div><ul>${activityHTML(8)}</ul></div>
      </div>
    </div>`;
  }

  function pipeline() {
    const board = boardHTML({
      header: (s, c) => `<div class="col-h"><div class="nm">${s.name}<span>${c.count} deals</span></div><div class="v mono">${usd(c.value)}</div><div class="e mono">Expected ${usd(c.expected)}</div></div>`,
    });
    return `<div class="wrap"><div class="pl-head"><div><h1>Pipeline</h1><div class="muted">Drag a card to another column to change its stage.</div></div>
      <div class="figs"><div><div class="lbl">Open value</div><div class="n mono">${usd(SUMMARY.openValue)}</div></div><div><div class="lbl">Expected revenue</div><div class="n mono">${usd(SUMMARY.expected)}</div></div><div><div class="lbl">Open deals</div><div class="n mono">${SUMMARY.openCount}</div></div><div><div class="lbl">Late</div><div class="n mono" style="color:var(--raspberry)">${SUMMARY.late}</div></div></div></div>
      <div class="board">${board}</div></div>`;
  }

  document.body.innerHTML = top + (page === 'dashboard' ? dashboard() : pipeline());

  if (page === 'pipeline') {
    const body = document.querySelector('.col-negotiation .col-body');
    const ghost = document.querySelector('.col-proposal .card').cloneNode(true);
    ghost.classList.add('ghost');
    ghost.style.cssText = 'background:#fff;position:relative;z-index:2;margin:0 0 -4px 10px';
    const gap = document.createElement('div');
    gap.className = 'gap';
    body.insertBefore(gap, body.children[1]);
    body.insertBefore(ghost, gap);
    document.querySelector('.col-proposal .col-body .card').style.opacity = '.35';
  }
})();
