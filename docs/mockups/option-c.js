/* Option C: render shell + page */
(function () {
  const page = document.body.dataset.page;
  const side = `<aside class="side"><div class="brand"><i></i>Accountable</div>${nav(NAV_ITEMS, page === 'dashboard' ? 'Dashboard' : 'Pipeline')}<div class="foot">Know where every deal stands</div></aside>`;

  function dashboard() {
    const li = (l, v, c) => `<li><span class="l">${l}</span><span class="v mono ${c || ''}">${v}</span></li>`;
    return `<div class="title-row"><div><h1>Dashboard</h1><div class="muted">Friday 27 November 2026</div></div></div>
    <div class="layout">
      <div class="stackv">
        <div class="panel"><h2>Follow-ups</h2><div class="cap">3 overdue, 5 coming up. Tick a row when it is done.</div><ul>${followupsHTML(8)}</ul></div>
        <div class="two">
          <div class="panel"><h2>Revenue won by month</h2><div class="cap">Won deals by close date. Axis in USD.</div>${lineChart(MONTHS, REVENUE_WON, { max: 40000, step: 10000, color: '#06D6A0', label: 'Revenue won by month', h: 210 })}</div>
          <div class="panel"><h2>Deals won by month</h2><div class="cap">Number of Won deals per month.</div>${barChart(MONTHS, DEALS_WON, { max: 4, step: 1, color: '#F78C6B', fmt: (v) => v, tip: (v) => v + ' deals', label: 'Deals won by month', h: 210 })}</div>
        </div>
        <div class="panel"><h2>Expected revenue by close month</h2><div class="cap">Open deals, value x probability. Axis in USD. Deals closing after April are not shown.</div>${barChart(EXPECTED_LABELS, EXPECTED_VALUES, { max: 40000, step: 10000, color: ['#EF476F', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0'], label: 'Expected revenue by close month', h: 240 })}</div>
      </div>
      <div class="stackv">
        <div class="panel"><h2>Key figures</h2><ul class="figlist" style="margin-top:8px">
          ${li('Open pipeline', usd(SUMMARY.openValue))}${li('Expected revenue', usd(SUMMARY.expected))}${li('Won, last 6 months', usd(SUMMARY.wonRevenue))}${li('Deals won, last 6 months', SUMMARY.wonCount)}${li('Late deals', SUMMARY.late, 'late')}</ul></div>
        <div class="panel"><h2>Pipeline funnel</h2><div class="cap">Deals at each stage or later. Lost deals are left out.</div>${funnelHTML()}</div>
        <div class="panel"><h2>Recent activity</h2><div class="cap">Latest 8 entries.</div><ul>${activityHTML(8)}</ul></div>
      </div>
    </div>`;
  }

  function pipeline() {
    const board = boardHTML({
      header: (s, c) => `<div class="col-h"><div class="nm"><span class="dot"></span>${s.name}<span class="c">${c.count}</span></div><div class="v mono">${usd(c.value)}</div><div class="e mono">Expected ${usd(c.expected)}</div></div>`,
    });
    return `<div class="title-row"><div><h1>Pipeline</h1><div class="muted">Drag a card to change its stage. Totals update straight away.</div></div><button class="btn">+ Add deal</button></div>
      <div class="headline">
        <div><span class="n mono">${usd(SUMMARY.openValue)}</span><span class="l">open value</span></div>
        <div><span class="n mono">${usd(SUMMARY.expected)}</span><span class="l">expected revenue</span></div>
        <div><span class="n mono">${SUMMARY.openCount}</span><span class="l">open deals</span></div>
        <div><span class="n mono" style="color:var(--raspberry)">${SUMMARY.late}</span><span class="l">late</span></div>
      </div><div class="board">${board}</div>`;
  }

  document.body.innerHTML = side + `<main class="main">${page === 'dashboard' ? dashboard() : pipeline()}</main>`;

  if (page === 'pipeline') {
    const body = document.querySelector('.col-won .col-body');
    const ghost = document.querySelector('.col-negotiation .card').cloneNode(true);
    ghost.classList.add('ghost');
    ghost.style.cssText = 'position:relative;z-index:2;margin:0 0 -4px 10px';
    const gap = document.createElement('div');
    gap.className = 'gap';
    body.insertBefore(gap, body.firstChild);
    body.insertBefore(ghost, gap);
    document.querySelector('.col-negotiation .col-body .card').style.opacity = '.35';
  }
})();
