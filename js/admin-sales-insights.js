/**
 * ============================================================================
 * MENUMIND - MODULE BÁO CÁO DOANH SỐ & THỐNG KÊ THỜI GIAN THỰC (S13)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

function formatShortDate(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function shortWeekdayLabel(daysAgo) {
  if (daysAgo === 0) return 'H.Nay';
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const map = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return map[d.getDay()] || 'T?';
}

function getBaseSalesData() {
  return {
    'this-week': {
      label: '7 ngày gần nhất (Trực tiếp)',
      kicker: 'Chu kỳ 7 ngày gần nhất + Doanh thu phiên hiện tại',
      baseRevenueVnd: 48600000,
      baseOrders: 326,
      revenueTrend: '+12,4%',
      ordersTrend: '+8,1%',
      aovTrend: '+3,2%',
      waitTrend: '−2 phút',
      days: [
        { day: shortWeekdayLabel(6), date: formatShortDate(6), rev: 6200000, orders: 42 },
        { day: shortWeekdayLabel(5), date: formatShortDate(5), rev: 7800000, orders: 53 },
        { day: shortWeekdayLabel(4), date: formatShortDate(4), rev: 5400000, orders: 38 },
        { day: shortWeekdayLabel(3), date: formatShortDate(3), rev: 8800000, orders: 60 },
        { day: shortWeekdayLabel(2), date: formatShortDate(2), rev: 7200000, orders: 49 },
        { day: shortWeekdayLabel(1), date: formatShortDate(1), rev: 9600000, orders: 65 },
        { day: 'H.Nay', date: formatShortDate(0), rev: 3600000, orders: 19, isLiveToday: true }
      ]
    },
    'last-week': {
      label: 'Tuần trước',
      kicker: 'Chu kỳ 7 ngày trước đó',
      baseRevenueVnd: 43200000,
      baseOrders: 301,
      revenueTrend: '+5,2%',
      ordersTrend: '+4,0%',
      aovTrend: '+1,5%',
      waitTrend: '0 phút',
      days: [
        { day: shortWeekdayLabel(13), date: formatShortDate(13), rev: 5500000, orders: 38 },
        { day: shortWeekdayLabel(12), date: formatShortDate(12), rev: 6400000, orders: 44 },
        { day: shortWeekdayLabel(11), date: formatShortDate(11), rev: 5100000, orders: 35 },
        { day: shortWeekdayLabel(10), date: formatShortDate(10), rev: 7300000, orders: 51 },
        { day: shortWeekdayLabel(9), date: formatShortDate(9), rev: 6800000, orders: 47 },
        { day: shortWeekdayLabel(8), date: formatShortDate(8), rev: 8200000, orders: 58 },
        { day: shortWeekdayLabel(7), date: formatShortDate(7), rev: 3900000, orders: 28 }
      ]
    },
    'this-month': {
      label: '30 ngày gần nhất (Trực tiếp)',
      kicker: 'Tổng hợp 4 tuần gần nhất + Phiên trực tiếp',
      baseRevenueVnd: 186400000,
      baseOrders: 1280,
      revenueTrend: '+15,8%',
      ordersTrend: '+10,2%',
      aovTrend: '+4,1%',
      waitTrend: '−1 phút',
      days: [
        { day: 'Tuần 1', date: `${formatShortDate(27)} – ${formatShortDate(21)}`, rev: 43200000, orders: 301 },
        { day: 'Tuần 2', date: `${formatShortDate(20)} – ${formatShortDate(14)}`, rev: 48600000, orders: 326 },
        { day: 'Tuần 3', date: `${formatShortDate(13)} – ${formatShortDate(7)}`, rev: 46100000, orders: 318 },
        { day: 'Tuần 4', date: `${formatShortDate(6)} – ${formatShortDate(0)}`, rev: 48500000, orders: 335, isLiveToday: true }
      ]
    }
  };
}

let currentPeriod = 'this-week';

function getLiveSessionDelta() {
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);
  const validOrders = orders.filter(o => o.status !== 'cancelled');
  const paidRevenue = payments
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const openOrdersRevenue = validOrders
    .filter(o => !['served', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  const liveRevenue = validOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  const liveOrdersCount = validOrders.length;

  const avgWait = validOrders.length
    ? Math.round(validOrders.reduce((sum, o) => sum + getOrderWait(o), 0) / validOrders.length)
    : 13;

  return { liveRevenue, paidRevenue, openOrdersRevenue, liveOrdersCount, avgWait };
}

function buildPeriodSnapshot(periodKey) {
  const salesData = getBaseSalesData();
  const base = salesData[periodKey] || salesData['this-week'];
  const { liveRevenue, paidRevenue, openOrdersRevenue, liveOrdersCount, avgWait } = getLiveSessionDelta();
  const isLivePeriod = periodKey === 'this-week' || periodKey === 'this-month';
  const currency = typeof getActiveCurrency === 'function' ? getActiveCurrency() : 'VND';

  const totalRev = base.baseRevenueVnd + (isLivePeriod ? liveRevenue : 0);
  const totalOrd = base.baseOrders + (isLivePeriod ? liveOrdersCount : 0);
  const aovVnd = totalRev / Math.max(1, totalOrd);

  const revMetric = typeof formatCompactMoney === 'function'
    ? formatCompactMoney(totalRev)
    : { main: (totalRev / 1000000).toFixed(1).replace('.', ','), unit: ' tr' };

  const aovMetric = typeof formatAovMetric === 'function'
    ? formatAovMetric(aovVnd)
    : { main: String(Math.round(aovVnd / 1000)), unit: 'k' };

  const days = base.days.map(d => {
    const rev = d.rev + (d.isLiveToday ? liveRevenue : 0);
    const ord = d.orders + (d.isLiveToday ? liveOrdersCount : 0);
    return { ...d, rev, orders: ord };
  });

  const maxRev = Math.max(...days.map(d => d.rev), 1);
  const chartDays = days.map(d => {
    const barLabel = typeof formatCompactMoney === 'function'
      ? formatCompactMoney(d.rev).inline
      : `${(d.rev / 1000000).toFixed(1)}tr`;
    return {
      day: d.day,
      date: d.date,
      rev: d.rev,
      orders: d.orders,
      val: barLabel,
      height: `${Math.max(12, Math.round((d.rev / maxRev) * 96))}%`
    };
  });

  const csvHeader = currency === 'USD'
    ? 'Giai đoạn,Ngày,Doanh thu (USD),Doanh thu gốc (VND),Số đơn'
    : 'Giai đoạn,Ngày,Doanh thu (VND),Số đơn';
  const csvRows = [
    csvHeader,
    ...chartDays.map(d => currency === 'USD'
      ? `${d.day},"${d.date}",${(d.rev / 25000).toFixed(2)},${d.rev},${d.orders}`
      : `${d.day},"${d.date}",${d.rev},${d.orders}`)
  ].join('\n');

  return {
    label: base.label,
    kicker: base.kicker,
    revMetric,
    ordersStr: totalOrd.toLocaleString('vi-VN'),
    aovMetric,
    waitStr: String(isLivePeriod ? avgWait : 15),
    revenueTrend: base.revenueTrend,
    ordersTrend: base.ordersTrend,
    aovTrend: base.aovTrend,
    waitTrend: base.waitTrend,
    paidRevenue,
    openOrdersRevenue,
    isLivePeriod,
    chartDays,
    csv: csvRows
  };
}

function renderSalesDashboard(periodKey = currentPeriod) {
  currentPeriod = periodKey;
  const snap = buildPeriodSnapshot(periodKey);

  const revEl = document.querySelector('#metric-revenue');
  const revTrend = document.querySelector('#metric-revenue-trend');
  const ordersEl = document.querySelector('#metric-orders');
  const ordersTrend = document.querySelector('#metric-orders-trend');
  const aovEl = document.querySelector('#metric-aov');
  const aovTrend = document.querySelector('#metric-aov-trend');
  const waitEl = document.querySelector('#metric-wait');
  const waitTrend = document.querySelector('#metric-wait-trend');
  const kickerEl = document.querySelector('#chart-kicker');
  const breakdownEl = document.querySelector('#revenue-breakdown-note');

  if (revEl) revEl.innerHTML = `${escapeHtml(snap.revMetric.main)}${snap.revMetric.unit ? `<small>${escapeHtml(snap.revMetric.unit)}</small>` : ''}`;
  if (revTrend) {
    revTrend.textContent = snap.revenueTrend;
    revTrend.className = 'trend-up';
  }
  if (ordersEl) ordersEl.textContent = snap.ordersStr;
  if (ordersTrend) {
    ordersTrend.textContent = snap.ordersTrend;
    ordersTrend.className = 'trend-up';
  }
  if (aovEl) aovEl.innerHTML = `${escapeHtml(snap.aovMetric.main)}${snap.aovMetric.unit ? `<small>${escapeHtml(snap.aovMetric.unit)}</small>` : ''}`;
  if (aovTrend) {
    aovTrend.textContent = snap.aovTrend;
    aovTrend.className = 'trend-up';
  }
  if (waitEl) waitEl.innerHTML = `${snap.waitStr}<small>′</small>`;
  if (waitTrend) {
    waitTrend.textContent = snap.waitTrend;
    waitTrend.className = 'down';
  }
  if (kickerEl) kickerEl.textContent = snap.kicker;
  if (breakdownEl) {
    breakdownEl.textContent = snap.isLivePeriod
      ? `Ca trực tiếp: Thực thu đã thanh toán ${money(snap.paidRevenue)} · Đơn đang phục vụ ${money(snap.openOrdersRevenue)}.`
      : 'Số liệu đã chốt kỳ trước (không cộng dồn đơn đang mở hiện tại).';
  }

  const chartEl = document.querySelector('#sales-chart');
  if (chartEl) {
    chartEl.style.gridTemplateColumns = `repeat(${snap.chartDays.length}, minmax(46px, 1fr))`;
    chartEl.innerHTML = snap.chartDays.map(d => `
      <div role="group" aria-label="${escapeHtml(d.day)} (${escapeHtml(d.date)}): ${money(d.rev)}, ${d.orders} đơn">
        <span style="height: ${d.height}" title="${escapeHtml(d.date)}: ${money(d.rev)} (${d.orders} đơn)">
          ${d.val ? `<b>${escapeHtml(d.val)}</b>` : ''}
        </span>
        <small>${escapeHtml(d.day)}</small>
      </div>
    `).join('');
  }

  renderTopDishes();
}

function renderTopDishes() {
  const ranksEl = document.querySelector('#top-dish-ranks');
  if (!ranksEl) return;

  const menuItems = getStore('menuItems', appData.menuItems || []);
  const orders = getStore('orders', appData.orders || []).filter(o => o.status !== 'cancelled');

  // Tính doanh thu thực tế theo đơn giá tại thời điểm đặt cho các đơn trực tiếp
  const liveLineMap = {};
  orders.forEach(o => {
    (o.items || []).forEach(line => {
      if (!liveLineMap[line.menuId]) liveLineMap[line.menuId] = { qty: 0, rev: 0 };
      const q = Number(line.qty) || 1;
      const unit = Number(line.unitPrice) || 0;
      liveLineMap[line.menuId].qty += q;
      liveLineMap[line.menuId].rev += q * unit;
    });
  });

  const sorted = [...menuItems].sort((a, b) => (b.orders || 0) - (a.orders || 0)).slice(0, 5);

  if (sorted.length === 0) {
    ranksEl.innerHTML = '<p class="fine-print">Chưa có dữ liệu gọi món.</p>';
    return;
  }

  ranksEl.innerHTML = sorted.map((item, index) => {
    const live = liveLineMap[item.id] || { qty: 0, rev: 0 };
    const totalOrders = Number(item.orders || 0);
    const historicalQty = Math.max(0, totalOrders - live.qty);
    const estRevenue = live.rev + historicalQty * Number(item.price || 0);
    return `
      <div class="rank-row">
        <span aria-hidden="true">${index + 1}</span>
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <small>${totalOrders} lượt gọi · ${escapeHtml(item.category || 'Món')}</small>
        </div>
        <b>${money(estRevenue)}</b>
      </div>
    `;
  }).join('');
}

function salesPage() {
  const select = document.querySelector('#period-select');
  renderSalesDashboard(select?.value || currentPeriod || 'this-week');
}

document.addEventListener('change', e => {
  if (e.target.id === 'period-select') {
    const period = e.target.value;
    renderSalesDashboard(period);
    const snap = buildPeriodSnapshot(period);
    toast(`Đã cập nhật số liệu: ${snap.label}`);
  }
});

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.action === 'export-csv' || b.id === 'btn-export-csv') {
    const snap = buildPeriodSnapshot(currentPeriod);
    const csvContent = '\uFEFF' + snap.csv;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `menumind-bao-cao-${currentPeriod}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast(`Xuất báo cáo CSV thành công (${snap.label})`);
  }
});

bootPage(salesPage);
