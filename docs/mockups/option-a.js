/* Option A: render shell + page */
(function () {
  const page = document.body.dataset.page;
  const side = `<aside class="side"><div class="brand">Accountable</div><div class="tagline">Know where every deal stands</div>${nav(NAV_ITEMS, page === 'dashboard' ? 'Dashboard' : 'Pipeline')}</aside>`;

  const t = (lbl, num, sub, cls) => `<div class="tile ${cls || ''}"><div class="lbl">${lbl}</div><div class="num">${num}</div><div class="sub">${sub}</div></div>`;

  function dashboard() {
    return `<div class="title-row"><div><h1>Dashboard</h1><div class="date">Friday 27 November 2026</div></div></div>
    <div class="tiles">
      ${t('Open pipeline', usd(SUMMARY.openValue), SUMMARY.openCount + ' open deals')}
      ${t('Expected revenue', usd(SUMMARY.expected), 'Value x probability')}
      ${t('Won, last 6 months', usd(SUMMARY.wonRevenue), 'Jun to Nov')}
      ${t('Deals won', SUMMARY.wonCount, 'Last 6 months')}
      ${t('Late deals', SUMMARY.late, 'Past their close date', 'alert')}
    </div>
    <div class="grid2">
      <div class="panel"><h2>Revenue won by month</h2><div class="cap">Won deals by close date, last 6 months. Axis in USD.</div>${lineChart(MONTHS, REVENUE_WON, { max: 40000, step: 10000, color: '#06D6A0', label: 'Revenue won by month' })}</div>
      <div class="panel"><h2>Deals won by month</h2><div class="cap">Number of deals closed as Won, last 6 months.</div>${barChart(MONTHS, DEALS_WON, { max: 4, step: 1, color: '#118AB2', fmt: (v) => v, tip: (v) => v + ' deals', label: 'Deals won by month' })}</div>
    </div>
    <div class="grid2">
      <div class="panel"><h2>Pipeline funnel</h2><div class="cap">Deals at each stage or later. Lost deals are left out.</div>${funnelHTML()}</div>
      <div class="panel"><h2>Expected revenue by close month</h2><div class="cap">Open deals, value x probability. Axis in USD. Deals closing after April are not shown.</div>${barChart(EXPECTED_LABELS, EXPECTED_VALUES, { max: 40000, step: 10000, color: ['#EF476F', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0', '#06D6A0'], label: 'Expected revenue by close month', h: 250 })}</div>
    </div>
    <div class="grid2">
      <div class="panel"><h2>Follow-ups</h2><div class="cap">Overdue first, then upcoming.</div><ul>${followupsHTML(8)}</ul></div>
      <div class="panel"><h2>Recent activity</h2><div class="cap">Latest notes, calls, emails and stage changes.</div><ul>${activityHTML(8)}</ul></div>
    </div>`;
  }

  function pipeline() {
    const stack = STAGES.slice(0, 4).map((s) => `<div style="width:${(COLUMNS[s.key].value / SUMMARY.openValue) * 100}%;background:${s.bg}" title="${s.name}: ${usd(COLUMNS[s.key].value)}"></div>`).join('');
    const strip = `<div class="panel strip">
      <div><div class="lbl">Open value</div><div class="num mono">${usd(SUMMARY.openValue)}</div></div>
      <div><div class="lbl">Expected revenue</div><div class="num mono">${usd(SUMMARY.expected)}</div></div>
      <div><div class="lbl">Open deals</div><div class="num mono">${SUMMARY.openCount}</div></div>
      <div><div class="lbl">Average deal</div><div class="num mono">${usd(SUMMARY.avgDeal)}</div></div>
      <div><div class="lbl">Late deals</div><div class="num mono" style="color:var(--raspberry)">${SUMMARY.late}</div></div>
      <div><div class="stack">${stack}</div><div class="stack-cap">Open value by stage</div></div>
    </div>`;
    let board = boardHTML({
      header: (s, c) => `<div class="col-h"><div class="r1">${chip(s.key)}<span class="cnt">${c.count} deals</span></div>
        <div class="tot"><div>Value <b class="mono">${usd(c.value)}</b></div><div>Expected <b class="mono">${usd(c.expected)}</b></div></div></div>`,
    });
    return `<div class="title-row"><div><h1>Pipeline</h1><div class="date">Drag a card to change its stage</div></div><button class="btn">+ Add deal</button></div>${strip}<div class="board">${board}</div>`;
  }

  document.body.innerHTML = side + `<main class="main">${page === 'dashboard' ? dashboard() : pipeline()}</main>`;

  // show a card mid-drag with its drop gap (pipeline only)
  if (page === 'pipeline') {
    const body = document.querySelector('.col-proposal .col-body');
    const first = body.querySelector('.card');
    const ghost = document.querySelector('.col-qualified .card').cloneNode(true);
    ghost.classList.add('ghost');
    ghost.style.cssText = 'position:relative;z-index:2;margin:0 0 -4px 14px';
    const gap = document.createElement('div');
    gap.className = 'gap';
    body.insertBefore(gap, first.nextSibling);
    body.insertBefore(ghost, gap);
    document.querySelector('.col-qualified .col-body .card').style.opacity = '.35';
  }
})();
