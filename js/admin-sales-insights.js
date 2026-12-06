/**
 * ============================================================================
 * MENUMIND - MODULE BÁO CÁO DOANH SỐ & THỐNG KÊ THỜI GIAN THỰC (S13)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

const SALES_PERIOD_KEY = 'menumind:salesPeriod';
let salesPeriodRestored = false;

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

function formatMetricCompact(vndValue) {
  const num = Math.max(0, Number(vndValue) || 0);
  const currency = typeof getActiveCurrency === 'function' ? getActiveCurrency() : 'VND';
  if (currency === 'USD') {
    return typeof formatCompactMoney === 'function'
      ? formatCompactMoney(num)
      : { main: `$${Math.round(num / 25000)}`, unit: '', inline: `$${Math.round(num / 25000)}` };
  }
  if (num < 1000000) {
    const k = Math.round(num / 1000);
    return { main: k.toLocaleString('vi-VN'), unit: 'k', inline: `${k}k` };
  }
  return typeof formatCompactMoney === 'function'
    ? formatCompactMoney(num)
    : { main: (num / 1000000).toFixed(1).replace('.', ','), unit: ' tr', inline: `${(num / 1000000).toFixed(1)}tr` };
}

function getBaseSalesData() {
  return {
    'this-week': {
      label: '7 ngày gần nhất (Lịch sử + Trực tiếp)',
      kicker: 'Chu kỳ 7 ngày gần nhất (nền lịch sử mẫu + ca trực tiếp)',
      sourceType: 'Nền lịch sử mẫu + Ca trực tiếp',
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
      kicker: 'Chu kỳ 7 ngày trước đó (dữ liệu đối chiếu mẫu)',
      sourceType: 'Nền lịch sử mẫu',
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
      label: '30 ngày gần nhất (Lịch sử + Trực tiếp)',
      kicker: 'Tổng hợp 4 tuần gần nhất (nền lịch sử mẫu + ca trực tiếp)',
      sourceType: 'Nền lịch sử mẫu + Ca trực tiếp',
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

let currentPeriod = 'today';

function getLiveSessionDelta() {
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const validOrders = orders.filter(o => o.status !== 'cancelled');
  const paidPayments = payments.filter(p => p.status === 'paid');
  const pendingPayments = payments.filter(p => p.status === 'pending');

  const paidCash = paidPayments.filter(p => p.method === 'cash').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const paidTransfer = paidPayments.filter(p => p.method === 'bank_transfer').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const paidCard = paidPayments.filter(p => p.method === 'card').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const paidRevenue = paidCash + paidTransfer + paidCard;
  const paidDiscounts = paidPayments.reduce((s, p) => s + Math.max(0, Number(p.discount) || 0), 0);
  const pendingRevenue = pendingPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const openOrdersRevenue = validOrders
    .filter(o => !['served', 'cancelled'].includes(o.status))
    .reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  const liveRevenue = validOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  const liveOrdersCount = validOrders.length;

  const avgWait = validOrders.length
    ? Math.round(validOrders.reduce((sum, o) => sum + getOrderWait(o), 0) / validOrders.length)
    : 0;

  // Nhóm doanh thu thực tế theo danh mục món (giá món gốc chưa tính phí PV/VAT)
  const categoryMap = {};
  let grossDishRevenue = 0;
  validOrders.forEach(o => {
    (o.items || []).forEach(line => {
      if (line.voided) return;
      const dish = menuItems.find(m => m.id === line.menuId);
      const cat = dish?.category || 'Khác';
      if (!categoryMap[cat]) categoryMap[cat] = { rev: 0, qty: 0 };
      const q = Math.max(1, Number(line.qty) || 1);
      const unit = Number(line.unitPrice || dish?.price || 0);
      const lineTotal = q * unit;
      categoryMap[cat].rev += lineTotal;
      categoryMap[cat].qty += q;
      grossDishRevenue += lineTotal;
    });
  });

  const liveFeesAndTax = Math.max(0, liveRevenue - grossDishRevenue);
  const netLiveRevenue = Math.max(0, liveRevenue - paidDiscounts);

  return {
    liveRevenue,
    netLiveRevenue,
    grossDishRevenue,
    liveFeesAndTax,
    paidDiscounts,
    paidRevenue,
    paidCash,
    paidTransfer,
    paidCard,
    pendingRevenue,
    openOrdersRevenue,
    liveOrdersCount,
    avgWait,
    categoryMap
  };
}

function buildPeriodSnapshot(periodKey) {
  const delta = getLiveSessionDelta();
  const todayStr = formatShortDate(0);

  if (periodKey === 'today') {
    const totalRev = delta.netLiveRevenue;
    const totalOrd = delta.liveOrdersCount;
    const aovVnd = totalOrd > 0 ? totalRev / totalOrd : 0;

    const revMetric = formatMetricCompact(totalRev);
    const aovMetric = typeof formatAovMetric === 'function'
      ? formatAovMetric(aovVnd)
      : { main: String(Math.round(aovVnd / 1000)), unit: 'k' };

    const catEntries = Object.entries(delta.categoryMap)
      .sort((a, b) => b[1].rev - a[1].rev);
    const maxRev = Math.max(...catEntries.map(([, v]) => v.rev), 1);

    const chartDays = catEntries.map(([cat, stats]) => ({
      day: cat,
      date: todayStr,
      rev: stats.rev,
      orders: stats.qty,
      unitLabel: 'phần',
      val: formatMetricCompact(stats.rev).inline,
      height: `${Math.max(14, Math.round((stats.rev / maxRev) * 96))}%`
    }));

    return {
      periodKey: 'today',
      label: 'Hôm nay · Dữ liệu thực 100%',
      kicker: `Ca trực tiếp ${todayStr} · Giá món gốc theo danh mục (không cộng nền mẫu)`,
      chartTitle: 'Doanh thu thực ca hôm nay theo danh mục',
      sourceType: 'Dữ liệu thực 100%',
      revMetric,
      ordersStr: totalOrd.toLocaleString('vi-VN'),
      aovMetric,
      waitStr: String(delta.avgWait),
      revenueTrend: `Thực thu: ${money(delta.paidRevenue)}`,
      ordersTrend: `${delta.liveOrdersCount} đơn hợp lệ`,
      aovTrend: totalOrd > 0 ? 'Tính trên đơn thực' : 'Chưa có đơn',
      waitTrend: delta.avgWait <= 15 ? 'Trong ngưỡng' : 'Cần theo dõi',
      waitTrendDown: delta.avgWait > 15,
      grossDishRevenue: delta.grossDishRevenue,
      liveFeesAndTax: delta.liveFeesAndTax,
      paidDiscounts: delta.paidDiscounts,
      paidRevenue: delta.paidRevenue,
      paidCash: delta.paidCash,
      paidTransfer: delta.paidTransfer,
      paidCard: delta.paidCard,
      pendingRevenue: delta.pendingRevenue,
      openOrdersRevenue: delta.openOrdersRevenue,
      isLivePeriod: true,
      isPureToday: true,
      chartDays
    };
  }

  const salesData = getBaseSalesData();
  const base = salesData[periodKey] || salesData['this-week'];
  const isLivePeriod = periodKey === 'this-week' || periodKey === 'this-month';

  const totalRev = base.baseRevenueVnd + (isLivePeriod ? delta.liveRevenue : 0);
  const totalOrd = base.baseOrders + (isLivePeriod ? delta.liveOrdersCount : 0);
  const aovVnd = totalRev / Math.max(1, totalOrd);

  const revMetric = formatMetricCompact(totalRev);
  const aovMetric = typeof formatAovMetric === 'function'
    ? formatAovMetric(aovVnd)
    : { main: String(Math.round(aovVnd / 1000)), unit: 'k' };

  const days = base.days.map(d => {
    const rev = d.rev + (d.isLiveToday ? delta.liveRevenue : 0);
    const ord = d.orders + (d.isLiveToday ? delta.liveOrdersCount : 0);
    return { ...d, rev, orders: ord };
  });

  const maxRev = Math.max(...days.map(d => d.rev), 1);
  const chartDays = days.map(d => ({
    day: d.day,
    date: d.date,
    rev: d.rev,
    orders: d.orders,
    unitLabel: 'đơn',
    val: formatMetricCompact(d.rev).inline,
    height: `${Math.max(12, Math.round((d.rev / maxRev) * 96))}%`
  }));

  return {
    periodKey,
    label: base.label,
    kicker: base.kicker,
    chartTitle: 'Doanh thu theo ngày',
    sourceType: base.sourceType,
    revMetric,
    ordersStr: totalOrd.toLocaleString('vi-VN'),
    aovMetric,
    waitStr: String(isLivePeriod ? (delta.avgWait || 13) : 15),
    revenueTrend: base.revenueTrend,
    ordersTrend: base.ordersTrend,
    aovTrend: base.aovTrend,
    waitTrend: base.waitTrend,
    waitTrendDown: false,
    paidRevenue: delta.paidRevenue,
    paidCash: delta.paidCash,
    paidTransfer: delta.paidTransfer,
    paidCard: delta.paidCard,
    pendingRevenue: delta.pendingRevenue,
    openOrdersRevenue: delta.openOrdersRevenue,
    isLivePeriod,
    isPureToday: false,
    chartDays
  };
}

function getTopDishesData(periodKey = currentPeriod) {
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const orders = getStore('orders', appData.orders || []).filter(o => o.status !== 'cancelled');

  const liveLineMap = {};
  orders.forEach(o => {
    (o.items || []).forEach(line => {
      if (line.voided) return;
      if (!liveLineMap[line.menuId]) {
        liveLineMap[line.menuId] = {
          id: line.menuId,
          name: line.name || menuItems.find(m => m.id === line.menuId)?.name || line.menuId,
          category: menuItems.find(m => m.id === line.menuId)?.category || 'Món',
          qty: 0,
          rev: 0
        };
      }
      const q = Math.max(1, Number(line.qty) || 1);
      const dish = menuItems.find(m => m.id === line.menuId);
      const unit = Number(line.unitPrice || dish?.price || 0);
      liveLineMap[line.menuId].qty += q;
      liveLineMap[line.menuId].rev += q * unit;
    });
  });

  if (periodKey === 'today') {
    return Object.values(liveLineMap)
      .sort((a, b) => b.qty - a.qty || b.rev - a.rev)
      .slice(0, 6);
  }

  return [...menuItems]
    .sort((a, b) => (b.orders || 0) - (a.orders || 0))
    .slice(0, 5)
    .map(item => {
      const live = liveLineMap[item.id] || { qty: 0, rev: 0 };
      const totalOrders = Number(item.orders || 0);
      const historicalQty = Math.max(0, totalOrders - live.qty);
      const estRevenue = live.rev + historicalQty * Number(item.price || 0);
      return {
        id: item.id,
        name: item.name,
        category: item.category || 'Món',
        qty: totalOrders,
        rev: estRevenue
      };
    });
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
  const chartHeading = document.querySelector('.chart-card h2');
  const breakdownEl = document.querySelector('#revenue-breakdown-note');
  const pmEl = document.querySelector('#payment-method-breakdown');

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
    waitTrend.className = snap.waitTrendDown ? 'down' : 'trend-up';
  }
  if (kickerEl) kickerEl.textContent = snap.kicker;
  if (chartHeading) chartHeading.textContent = snap.chartTitle;
  if (breakdownEl) {
    if (snap.isPureToday) {
      const feePart = snap.liveFeesAndTax > 0 ? ` + Phí PV/VAT ${money(snap.liveFeesAndTax)}` : '';
      const discPart = snap.paidDiscounts > 0 ? ` − Giảm giá ${money(snap.paidDiscounts)}` : '';
      breakdownEl.textContent = `Đối soát ca hôm nay: Tiền món gốc ${money(snap.grossDishRevenue || 0)}${feePart}${discPart} · Thực thu đã chốt ${money(snap.paidRevenue)} · Chờ thanh toán ${money(snap.pendingRevenue)} · Đang chế biến ${money(snap.openOrdersRevenue)}.`;
    } else if (snap.isLivePeriod) {
      breakdownEl.textContent = `Nguồn: ${snap.sourceType}. Ca trực tiếp: Thực thu ${money(snap.paidRevenue)} · Đơn đang phục vụ ${money(snap.openOrdersRevenue)}.`;
    } else {
      breakdownEl.textContent = 'Số liệu nền đối chiếu kỳ trước (không cộng dồn đơn đang mở hiện tại).';
    }
  }

  if (pmEl) {
    if (snap.isLivePeriod) {
      pmEl.innerHTML = `
        <span>💵 Tiền mặt: <strong>${money(snap.paidCash)}</strong></span>
        <span>🏦 Chuyển khoản: <strong>${money(snap.paidTransfer)}</strong></span>
        <span>💳 Thẻ: <strong>${money(snap.paidCard)}</strong></span>
        <span>⏳ Chờ thu: <strong>${money(snap.pendingRevenue)}</strong></span>
      `;
      pmEl.hidden = false;
    } else {
      pmEl.hidden = true;
      pmEl.innerHTML = '';
    }
  }

  const chartEl = document.querySelector('#sales-chart');
  if (chartEl) {
    if (!snap.chartDays.length) {
      chartEl.style.gridTemplateColumns = '1fr';
      chartEl.innerHTML = `<div class="chart-empty-note"><p>Chưa phát sinh đơn gọi món nào trong ca hôm nay.</p></div>`;
    } else {
      chartEl.style.gridTemplateColumns = `repeat(${snap.chartDays.length}, minmax(54px, 1fr))`;
      chartEl.innerHTML = snap.chartDays.map(d => `
        <div role="group" aria-label="${escapeHtml(d.day)} (${escapeHtml(d.date)}): ${money(d.rev)}, ${d.orders} ${d.unitLabel || 'đơn'}">
          <span style="height: ${d.height}" title="${escapeHtml(d.date)}: ${money(d.rev)} (${d.orders} ${d.unitLabel || 'đơn'})">
            ${d.val ? `<b>${escapeHtml(d.val)}</b>` : ''}
          </span>
          <small>${escapeHtml(d.day)}</small>
        </div>
      `).join('');
    }
  }

  renderTopDishes(periodKey);
}

function renderTopDishes(periodKey = currentPeriod) {
  const ranksEl = document.querySelector('#top-dish-ranks');
  const scopeEl = document.querySelector('#top-dishes-scope');
  if (!ranksEl) return;

  if (scopeEl) {
    scopeEl.textContent = periodKey === 'today'
      ? 'Thực bán trong ca hôm nay (100% đơn thực)'
      : 'Lũy kế thực đơn (lịch sử mẫu + ca trực tiếp)';
  }

  const top = getTopDishesData(periodKey);
  if (top.length === 0) {
    ranksEl.innerHTML = '<p class="fine-print">Chưa có dữ liệu gọi món trong giai đoạn này.</p>';
    return;
  }

  ranksEl.innerHTML = top.map((item, index) => `
    <div class="rank-row">
      <span aria-hidden="true">${index + 1}</span>
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <small>${item.qty} phần · ${escapeHtml(item.category)}</small>
      </div>
      <b>${money(item.rev)}</b>
    </div>
  `).join('');
}

function salesPage() {
  const select = document.querySelector('#period-select');
  if (!salesPeriodRestored) {
    salesPeriodRestored = true;
    try {
      const saved = sessionStorage.getItem(SALES_PERIOD_KEY);
      if (saved && ['today', 'this-week', 'last-week', 'this-month'].includes(saved)) {
        currentPeriod = saved;
        if (select) select.value = saved;
      } else if (select) {
        select.value = currentPeriod;
      }
    } catch {}
  }
  renderSalesDashboard(select?.value || currentPeriod || 'today');
}

document.addEventListener('change', e => {
  if (e.target.id === 'period-select') {
    const period = e.target.value;
    try { sessionStorage.setItem(SALES_PERIOD_KEY, period); } catch {}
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
    const top = getTopDishesData(currentPeriod);
    const currency = typeof getActiveCurrency === 'function' ? getActiveCurrency() : 'VND';

    const rows = [
      ['PHẦN 1: DOANH THU THEO GIAI ĐOẠN', '', '', '', ''],
      ['Giai đoạn', snap.label, 'Nguồn dữ liệu', snap.sourceType, ''],
      ['Nhãn', 'Ngày / Chu kỳ', currency === 'USD' ? 'Doanh thu (USD)' : 'Doanh thu (VND)', 'Số đơn / phần', 'Ghi chú'],
      ...snap.chartDays.map(d => [
        d.day,
        d.date,
        currency === 'USD' ? (d.rev / 25000).toFixed(2) : d.rev,
        d.orders,
        snap.sourceType
      ]),
      ['', '', '', '', ''],
      ['PHẦN 2: PHÂN TÍCH PHƯƠNG THỨC THANH TOÁN (CA TRỰC TIẾP)', '', '', '', ''],
      ['Tiền mặt (VND)', snap.paidCash, '', '', ''],
      ['Chuyển khoản VietQR (VND)', snap.paidTransfer, '', '', ''],
      ['Thẻ ngân hàng (VND)', snap.paidCard, '', '', ''],
      ['Tổng thực thu đã chốt (VND)', snap.paidRevenue, '', '', ''],
      ['Đang chờ thu (VND)', snap.pendingRevenue, '', '', ''],
      ['', '', '', '', ''],
      ['PHẦN 3: TOP MÓN BÁN CHẠY', '', '', '', ''],
      ['Hạng', 'Tên món', 'Danh mục', 'Số phần', 'Doanh thu (VND)'],
      ...top.map((item, idx) => [idx + 1, item.name, item.category, item.qty, item.rev])
    ];

    if (typeof downloadCsvFile === 'function') {
      downloadCsvFile(`menumind-bao-cao-${currentPeriod}.csv`, [], rows);
    }
    toast(`Xuất báo cáo CSV thành công (${snap.label})`);
  }
});

bootPage(salesPage);

