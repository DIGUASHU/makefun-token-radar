/* Token Radar dashboard (model radar-2). Data comes from ../data.js as window.RADAR.
   No network: no fetch, no external resources. All data-derived text is set with
   textContent, never injected as HTML. Farm plans are generated here from each row's
   category, chains, TVL and age, with the same rules as lib/model.ts. */
(function () {
  'use strict';
  var R = window.RADAR;
  if (!R || !Array.isArray(R.rows)) {
    var cl = document.getElementById('countLine');
    if (cl) cl.textContent = 'No radar data loaded.';
    return;
  }

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function fullMoney(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function pct(v) {
    if (v === null || v === undefined) return '—';
    return (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  }
  function ageText(v) { return v === null || v === undefined ? '—' : v + 'd'; }
  function catText(c) { return c === null || c === undefined ? '—' : c; }
  /* Board rows at or above the floor are the watchlist rows: the board is the
     watchlist plus every rankable protocol below the floor, so nothing else on
     the board can sit at or above it. */
  function isWatch(row) { return row.tvl_usd >= R.floor_usd; }

  /* ---------- farm plan: same rules as lib/model.ts ---------- */
  function chainOf(row) { return row.chains.length > 0 ? row.chains[0] : 'its main chain'; }
  function capitalFor(tvl) {
    if (tvl >= 500000000) return 10000;
    if (tvl >= 150000000) return 5000;
    if (tvl >= 50000000) return 2000;
    if (tvl >= 10000000) return 1000;
    return 500;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 90;
    if (age < 90) return 30;
    if (age < 365) return 90;
    return 180;
  }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('risk curator') >= 0 || c.indexOf('curator') >= 0) return 'Deposit $' + capital + " into " + name + "'s largest vault on " + chain + '; curator vaults fill, so set a cap alert before you size up.';
    if (c.indexOf('rwa') >= 0) return 'Buy or hold $' + capital + ' of ' + name + "'s tokenised asset on " + chain + ' after reading the issuer and custodian documents.';
    if (c.indexOf('capital allocator') >= 0 || c.indexOf('allocator') >= 0) return 'Allocate $' + capital + ' to ' + name + "'s flagship vault on " + chain + ', then split a second tranche across one more strategy it runs.';
    if (c.indexOf('lend') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the health factor above 2.0 at all times.';
    if (c.indexOf('cdp') >= 0) return 'Mint $' + capital + ' of the stablecoin against over-collateral on ' + name + ' at 150% collateral or more, and hold a 10% stability-fee buffer.';
    if (c.indexOf('dex') >= 0 || c.indexOf('liquidity manager') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s highest-volume pair on " + chain + ' and harvest the fees weekly, not daily.';
    if (c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('farm') >= 0) return 'Deposit $' + capital + ' into ' + name + "'s highest net-APR vault on " + chain + '; rotate out when its APR decays 30% from entry.';
    if (c.indexOf('staking pool') >= 0) return 'Stake $' + capital + ' of the base asset through ' + name + ' on ' + chain + '; note the unbonding period and never stake funds you need inside it.';
    if (c.indexOf('restak') >= 0) return 'Restake $' + capital + ' through ' + name + ' across two operators with under 5% commission and no slashing history.';
    if (c.indexOf('basis') >= 0) return 'Open the delta-neutral leg on ' + name + ' with $' + capital + ' at no more than 2x, and exit if funding flips negative for three straight days.';
    if (c.indexOf('cedefi') >= 0) return 'Use ' + name + "'s on-ramp on " + chain + ' for $' + capital + ' after verifying its custodian and withdrawal limits.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' for the vault risk you actually hold, and keep it through the whole farming window.';
    if (c.indexOf('payment') >= 0) return 'Route one recurring payment a month through ' + name + ' on ' + chain + ' and keep a small float funded for settlement.';
    if (c.indexOf('chain') >= 0 && c.indexOf('bridge') < 0) return 'Bridge $' + capital + ' to ' + name + ' in a small test transaction first, then use its flagship app and hold the gas token.';
    if (c.indexOf('stablecoin wrapper') >= 0 || c.indexOf('stable') >= 0) return 'Wrap $' + capital + ' of the underlying stablecoin through ' + name + ' on ' + chain + ' and unwrap-test $100 before sizing up.';
    if (c.indexOf('governance') >= 0) return 'Vote on every live proposal on ' + name + ' with your position, or delegate it; participation, not balance, is the signal here.';
    if (c.indexOf('derivative') >= 0 || c.indexOf('perp') >= 0) return 'Open a small hedged position of $' + capital + ' on ' + name + ' and keep the margin ratio above 3; a liquidation wipes the farm, not just the trade.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and take one market position on ' + name + ' on ' + chain + '; keep the position small enough to hold to resolution.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app the same week.';
    return 'Deposit $' + capital + ' of USDC into ' + name + "'s flagship product on " + chain + ' and keep the position open.';
  }
  function watchFor(row) {
    var c = (row.category || '').toLowerCase();
    if (c.indexOf('risk curator') >= 0 || c.indexOf('curator') >= 0) return "Watch the vault's cap and the curator's rebalancing notes: a full vault or a strategy change is your cue to rotate.";
    if (c.indexOf('rwa') >= 0) return 'Check the underlying yield against T-bills each month and confirm the redemption window is still open.';
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Check the health factor and the liquidation ratio weekly; top up collateral before a 20% drawdown, not after.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('liquidity manager') >= 0) return 'Compare fee income against impermanent loss weekly; fees that stop covering the loss are the exit signal.';
    if (c.indexOf('restak') >= 0 || c.indexOf('staking') >= 0) return 'Check operator commission and any slashing events monthly; one slashing event is enough to move operators.';
    if (c.indexOf('basis') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('perp') >= 0) return 'Watch the funding rate daily; a funding flip that holds for three days ends the trade.';
    return "Check the protocol's TVL weekly; a 30% drop in one week is your exit trigger.";
  }
  function farmSteps(row) {
    var chain = chainOf(row);
    var capital = capitalFor(row.tvl_usd);
    var hold = holdDaysFor(row.age_days);
    var action = actionFor(row, capital, chain);
    var watch = watchFor(row);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: action, cost: '$' + capital + ' of capital and about $' + (capital >= 5000 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: watch + ' Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes; never pay to claim.", cost: 'no fee to check', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' }
    ];
  }
  /* The six steps, shown as text plus a Cost / Time line, carry exactly the
     same content board.json holds as one string per step ("<text> Cost: <cost>.
     Time: <time>."), with the same length guards the model applies. */

  /* ---------- header ---------- */
  $('asOf').textContent = R.as_of;
  $('countBoard').textContent = R.board_size;
  $('countWatch').textContent = R.watchlist_size;
  $('countEarly').textContent = R.early_size;
  $('countLive').textContent = R.live_size;
  $('modelVer').textContent = R.model_version;

  /* ---------- filter controls ---------- */
  var cats = {}, chains = {};
  R.rows.forEach(function (r) {
    if (r.category) cats[r.category] = 1;
    r.chains.forEach(function (c) { chains[c] = 1; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    $('fCategory').appendChild(el('option', null, c));
  });
  Object.keys(chains).sort().forEach(function (c) {
    $('fChain').appendChild(el('option', null, c));
  });

  var state = { q: '', category: '', chain: '', tier: '', watch: false, sort: 'rank', dir: 1, selected: null };
  var LABELS = { rank: 'Rank', name: 'Protocol', category: 'Category', chains: 'Chains', tvl: 'TVL', chg: '7d', age: 'Age', implied: 'Implied value' };

  function tierOf(tvl) {
    if (tvl >= 500000000) return 't5';
    if (tvl >= 150000000) return 't4';
    if (tvl >= 50000000) return 't3';
    if (tvl >= 10000000) return 't2';
    return 't1';
  }
  function filtered() {
    var q = state.q.toLowerCase();
    return R.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.tier && tierOf(r.tvl_usd) !== state.tier) return false;
      if (state.watch && !isWatch(r)) return false;
      return true;
    });
  }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function sorted(list) {
    var k = state.sort, d = state.dir;
    return list.slice().sort(function (a, b) {
      var r = 0;
      if (k === 'rank') r = a.rank - b.rank;
      else if (k === 'name') r = cmp(a.name.toLowerCase(), b.name.toLowerCase());
      else if (k === 'category') r = cmp(a.category || '', b.category || '');
      else if (k === 'chains') r = a.chains.length - b.chains.length || cmp(a.chains.join(), b.chains.join());
      else if (k === 'tvl') r = a.tvl_usd - b.tvl_usd;
      else if (k === 'chg') r = (a.change_7d === null ? -Infinity : a.change_7d) - (b.change_7d === null ? -Infinity : b.change_7d);
      else if (k === 'age') r = (a.age_days === null ? -1 : a.age_days) - (b.age_days === null ? -1 : b.age_days);
      else if (k === 'implied') r = a.implied_value_usd - b.implied_value_usd;
      return r * d;
    });
  }

  function renderBoard() {
    var list = sorted(filtered());
    var body = $('boardBody');
    body.textContent = '';
    list.forEach(function (r) {
      var tr = el('tr');
      if (state.selected === r.slug) tr.className = 'selected';
      tr.appendChild(el('td', 'num', String(r.rank)));
      var proto = el('td');
      proto.appendChild(el('span', 'proto-name', r.name));
      proto.appendChild(document.createTextNode(' '));
      proto.appendChild(el('span', 'proto-slug', r.slug));
      if (isWatch(r)) proto.appendChild(el('span', 'star', '★'));
      tr.appendChild(proto);
      tr.appendChild(el('td', null, catText(r.category)));
      var ch = el('td', 'chains-cell', r.chains.join(', ') || '—');
      ch.title = r.chains.join(', ');
      tr.appendChild(ch);
      tr.appendChild(el('td', 'num', money(r.tvl_usd)));
      var c7 = el('td', 'num ' + (r.change_7d === null ? 'muted' : r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), pct(r.change_7d));
      tr.appendChild(c7);
      tr.appendChild(el('td', 'num', ageText(r.age_days)));
      tr.appendChild(el('td', 'num implied', money(r.implied_value_usd)));
      tr.addEventListener('click', function () { openDetail(r.slug, true); });
      body.appendChild(tr);
    });
    $('countLine').textContent = 'Showing ' + list.length + ' of ' + R.board_size;
    document.querySelectorAll('#boardTable th.sortable').forEach(function (th) {
      var k = th.getAttribute('data-sort');
      th.textContent = LABELS[k] + (state.sort === k ? (state.dir === 1 ? ' ▲' : ' ▼') : '');
      th.classList.toggle('sorted', state.sort === k);
    });
  }

  /* ---------- detail ---------- */
  function factorRow(label, mult) {
    var row = el('div', 'factor');
    row.appendChild(el('span', 'fname', label));
    var bar = el('span', 'bar');
    var fill = el('i');
    fill.style.width = Math.max(2, Math.min(100, mult / 1.5 * 100)) + '%';
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(el('span', 'fval', '×' + mult.toFixed(4)));
    return row;
  }
  function openDetail(slug, pushHash) {
    var r = null;
    for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === slug) { r = R.rows[i]; break; }
    if (!r) return;
    state.selected = slug;
    $('detail').hidden = false;
    $('dName').textContent = r.name;
    $('dSlug').textContent = r.slug + '  ·  Rank #' + r.rank;
    $('dBadge').hidden = !isWatch(r);
    var facts = $('dFacts');
    facts.textContent = '';
    var F = [
      ['TVL', money(r.tvl_usd)], ['7d change', pct(r.change_7d)],
      ['Age', r.age_days === null ? '— (418d in model)' : r.age_days + ' days'],
      ['Chains', r.chains.length + ' — ' + (r.chains.join(', ') || '—')],
      ['Category', catText(r.category)], ['Listed', r.listed_at || '—']
    ];
    F.forEach(function (f) {
      var d = el('div');
      d.appendChild(el('dt', null, f[0]));
      d.appendChild(el('dd', null, f[1]));
      facts.appendChild(d);
    });
    $('dImplied').textContent = fullMoney(r.implied_value_usd);
    var fac = $('dFactors');
    fac.textContent = '';
    fac.appendChild(factorRow('Size', r.size_factor));
    fac.appendChild(factorRow('Growth', r.growth_multiplier));
    fac.appendChild(factorRow('Maturity', r.maturity_multiplier));
    fac.appendChild(factorRow('Chains', r.chain_multiplier));
    fac.appendChild(factorRow('Category', r.category_multiplier));
    var capital = capitalFor(r.tvl_usd), hold = holdDaysFor(r.age_days);
    $('dFarmMeta').textContent = 'Capital tier ' + fullMoney(capital) + ' · Hold window ' + hold + ' days';
    var farm = $('dFarm');
    farm.textContent = '';
    farmSteps(r).forEach(function (s) {
      var li = el('li');
      li.appendChild(document.createTextNode(s.text));
      li.appendChild(el('div', 'cost', 'Cost: ' + s.cost + ' · Time: ' + s.time));
      farm.appendChild(li);
    });
    renderBoard();
    $('detail').scrollIntoView({ block: 'nearest' });
    if (pushHash) setHash({ tab: 'board', detail: slug });
  }
  function closeDetail() {
    if (state.selected === null && $('detail').hidden) return;
    state.selected = null;
    $('detail').hidden = true;
    renderBoard();
  }
  $('dClose').addEventListener('click', function () {
    closeDetail();
    setHash({ tab: 'board' });
  });

  /* ---------- launched ---------- */
  var cal = $('calibration');
  cal.textContent = '';
  cal.appendChild(document.createTextNode('Median mcap/TVL across 129 live-token protocols with a market cap: '));
  cal.appendChild(el('b', null, R.calibration_median_mcap_tvl.toFixed(3)));
  cal.appendChild(document.createTextNode(' — the model anchors on 0.25.'));
  var liveBody = $('liveBody');
  R.live.forEach(function (p) {
    var tr = el('tr');
    var proto = el('td');
    proto.appendChild(el('span', 'proto-name', p.name));
    proto.appendChild(document.createTextNode(' '));
    proto.appendChild(el('span', 'proto-slug', p.slug));
    tr.appendChild(proto);
    tr.appendChild(el('td', null, catText(p.category)));
    var ch = el('td', 'chains-cell', p.chains.join(', ') || '—');
    ch.title = p.chains.join(', ');
    tr.appendChild(ch);
    tr.appendChild(el('td', 'num', money(p.tvl_usd)));
    tr.appendChild(el('td', 'num', p.mcap_usd === null ? '—' : money(p.mcap_usd)));
    tr.appendChild(el('td', 'num', p.mcap_tvl === null ? '—' : p.mcap_tvl.toFixed(3)));
    tr.appendChild(el('td', 'num ' + (p.change_7d === null ? 'muted' : p.change_7d > 0 ? 'pos' : p.change_7d < 0 ? 'neg' : ''), pct(p.change_7d)));
    liveBody.appendChild(tr);
  });

  /* ---------- appendix ---------- */
  var sus = $('suspects');
  R.appendix.parent_suspects.forEach(function (s) { sus.appendChild(el('li', null, s)); });
  var ex = $('excludedBody');
  Object.keys(R.appendix.excluded_by_reason).sort(function (a, b) {
    return R.appendix.excluded_by_reason[b] - R.appendix.excluded_by_reason[a] || cmp(a, b);
  }).forEach(function (reason) {
    var tr = el('tr');
    tr.appendChild(el('td', null, reason));
    tr.appendChild(el('td', 'num', String(R.appendix.excluded_by_reason[reason])));
    ex.appendChild(tr);
  });
  $('rankableNote').textContent = R.appendix.rankable_total + ' protocols were rankable in the snapshot; ' +
    R.appendix.parent_suspects.length + ' of them sit in the parent-suspect list above.';

  /* ---------- tabs + hash ---------- */
  function showTab(tab) {
    ['board', 'launched', 'appendix'].forEach(function (t) {
      $('tab-' + t).hidden = t !== tab;
      $('tabBtn' + t.charAt(0).toUpperCase() + t.slice(1)).classList.toggle('active', t === tab);
    });
  }
  document.querySelectorAll('.tab').forEach(function (btn) {
    btn.addEventListener('click', function () { setHash({ tab: btn.getAttribute('data-tab') }); });
  });
  function setHash(parts) {
    var h = Object.keys(parts).map(function (k) {
      return k + '=' + encodeURIComponent(parts[k]);
    }).join('&');
    if (location.hash.slice(1) === h) { applyHash(); return; }
    location.hash = h;
  }
  function applyHash() {
    var params = {};
    location.hash.slice(1).split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0]) params[kv[0]] = decodeURIComponent(kv[1] || '');
    });
    var tab = params.tab === 'launched' || params.tab === 'appendix' ? params.tab : 'board';
    showTab(tab);
    if (params.filter) {
      if (params.filter === 'watchlist') { state.watch = true; $('fWatch').checked = true; }
      else if (params.filter.indexOf('category:') === 0) {
        state.category = params.filter.slice(9);
        $('fCategory').value = state.category;
      }
    }
    renderBoard();
    if (params.detail) openDetail(params.detail, false);
    else { closeDetail(); window.scrollTo(0, 0); }
  }
  window.addEventListener('hashchange', applyHash);

  /* ---------- toolbar events ---------- */
  $('q').addEventListener('input', function (e) { state.q = e.target.value; renderBoard(); });
  $('fCategory').addEventListener('change', function (e) { state.category = e.target.value; renderBoard(); });
  $('fChain').addEventListener('change', function (e) { state.chain = e.target.value; renderBoard(); });
  $('fTier').addEventListener('change', function (e) { state.tier = e.target.value; renderBoard(); });
  $('fWatch').addEventListener('change', function (e) { state.watch = e.target.checked; renderBoard(); });
  document.querySelectorAll('#boardTable th.sortable').forEach(function (th) {
    th.addEventListener('click', function () {
      var k = th.getAttribute('data-sort');
      if (state.sort === k) state.dir = -state.dir;
      else { state.sort = k; state.dir = 1; }
      renderBoard();
    });
  });

  applyHash();
})();
