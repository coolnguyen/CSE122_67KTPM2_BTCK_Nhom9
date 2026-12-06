// ==========================================================================
// js/diner-cart.js - Quản lý Giỏ món theo từng Bàn ăn (Per-Table Isolation)
// Đảm bảo giỏ món giữa các bàn không bao giờ bị xung đột hay ghi đè lẫn nhau.
// ==========================================================================

function resolveCartTableCode(tableCode) {
  const fallback = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  return String(tableCode || fallback || 'A01').trim().toUpperCase() || 'A01';
}

function getTableCart(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);

  // Di trú an toàn 1 lần duy nhất nếu trình duyệt chỉ có key menumind:cart cũ chưa chuyển sang menumind:carts
  const rawCarts = localStorage.getItem('menumind:carts');
  if (rawCarts === null) {
    const legacyCart = getStore('cart', null);
    const initialCarts = {};
    if (Array.isArray(legacyCart) && legacyCart.length > 0) {
      initialCarts[code] = legacyCart;
    }
    setStore('carts', initialCarts, true);
    localStorage.removeItem('menumind:cart');
    return Array.isArray(initialCarts[code]) ? [...initialCarts[code]] : [];
  }

  const carts = getStore('carts', {});
  if (carts && typeof carts === 'object' && Array.isArray(carts[code])) {
    return [...carts[code]];
  }
  return [];
}

function setTableCart(cartItems, tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const normalized = Array.isArray(cartItems) ? cartItems : [];
  const carts = getStore('carts', {}) || {};
  carts[code] = normalized;
  localStorage.removeItem('menumind:cart');
  setStore('carts', carts);
  try {
    localStorage.setItem(`menumind:cart:${code}`, JSON.stringify(normalized));
  } catch {
    // Bỏ qua nếu bộ nhớ đầy
  }
  updateCartCount();
  if (typeof renderFloatingCartBar === 'function') renderFloatingCartBar();
}

function getCartItemCount(menuId, tableCode = undefined) {
  const targetId = String(menuId || '');
  if (!targetId) return 0;
  return getTableCart(tableCode)
    .filter(item => String(item.menuId ?? item.id ?? '') === targetId)
    .reduce((sum, item) => sum + Math.max(1, Number.parseInt(item.qty, 10) || 1), 0);
}

function updateCartCount() {
  const cart = getTableCart();
  const count = (Array.isArray(cart) ? cart : []).reduce(
    (total, item) => total + Math.max(1, Number.parseInt(item?.qty, 10) || 1),
    0
  );

  document.querySelectorAll('#cart-count').forEach(element => {
    element.textContent = count;
  });
  if (typeof renderFloatingCartBar === 'function') renderFloatingCartBar();
  return count;
}

function addToCart(id, quantity = 1, note = '', tableOverride = undefined) {
  const tableCode = resolveCartTableCode(tableOverride);
  if (paymentLocksOrdering(undefined, tableCode)) {
    toast(orderingLockMessage(undefined, tableCode), 'error');
    return false;
  }

  const tables = getStore('tables', appData.tables || []);
  const tableObj = tables.find(t => t.id === tableCode);
  if (tableObj && tableObj.status === 'cleaning') {
    toast(`Bàn ${tableCode} đang được nhân viên dọn dẹp. Vui lòng chọn bàn khác.`, 'error');
    return false;
  }

  const menuId = String(id || '');
  const requestedQty = Math.min(10, Math.max(1, Number.parseInt(quantity, 10) || 1));
  const normalizedNote = String(note || '').trim();
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const menuItem = menuItems.find(item => String(item.id) === menuId && item.available);

  if (!menuItem) {
    toast('Món này hiện đã tạm hết hoặc ngừng phục vụ', 'error');
    return false;
  }

  const cart = getTableCart(tableCode);
  const existingItem = cart.find(item =>
    String(item.menuId ?? item.id ?? '') === menuId &&
    String(item.note || '').trim() === normalizedNote
  );

  let actualAdded = requestedQty;
  if (existingItem) {
    const prevQty = Math.max(1, Number.parseInt(existingItem.qty, 10) || 1);
    if (prevQty >= 10) {
      toast(`Món "${menuItem.name}" đã đạt tối đa 10 phần trong giỏ`, 'info');
      return false;
    }
    existingItem.menuId = menuId;
    delete existingItem.id;
    existingItem.qty = Math.min(10, prevQty + requestedQty);
    actualAdded = existingItem.qty - prevQty;
  } else {
    cart.push({ menuId, qty: requestedQty, note: normalizedNote });
  }

  setTableCart(cart, tableCode);
  toast(`Đã thêm ${actualAdded} × ${menuItem.name} vào giỏ Bàn ${tableCode}`);
  return true;
}

function stepCartDish(id, delta, tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  if (paymentLocksOrdering(undefined, code)) {
    toast(orderingLockMessage(undefined, code), 'error');
    return false;
  }
  const menuId = String(id || '');
  const step = Number.parseInt(delta, 10) || 0;
  if (!menuId || step === 0) return false;

  const cart = getTableCart(code);

  if (step > 0) {
    const currentTotalForDish = getCartItemCount(menuId, code);
    if (currentTotalForDish >= 10) {
      toast('Mỗi món tối đa 10 phần trong một lần gọi', 'info');
      return false;
    }
    // Ưu tiên cộng vào dòng không ghi chú hoặc dòng cùng món gần nhất của bàn
    const targetLine =
      cart.find(item => String(item.menuId ?? item.id ?? '') === menuId && !String(item.note || '').trim()) ||
      [...cart].reverse().find(item => String(item.menuId ?? item.id ?? '') === menuId);

    if (targetLine) {
      const prev = Math.max(1, Number.parseInt(targetLine.qty, 10) || 1);
      targetLine.qty = Math.min(10, prev + Math.min(step, 10 - currentTotalForDish));
      setTableCart(cart, code);
      return true;
    }
    return addToCart(menuId, step, '', code);
  }

  // Giảm số lượng tuần tự từ dòng cuối cùng của món đó trong giỏ
  let remainingToRemove = Math.abs(step);
  let changed = false;
  for (let i = cart.length - 1; i >= 0 && remainingToRemove > 0; i--) {
    if (String(cart[i].menuId ?? cart[i].id ?? '') === menuId) {
      const cur = Math.max(1, Number.parseInt(cart[i].qty, 10) || 1);
      if (cur <= remainingToRemove) {
        remainingToRemove -= cur;
        cart.splice(i, 1);
      } else {
        cart[i].qty = cur - remainingToRemove;
        remainingToRemove = 0;
      }
      changed = true;
    }
  }
  if (changed) {
    setTableCart(cart, code);
  }
  return changed;
}

window.getTableCart = getTableCart;
window.setTableCart = setTableCart;
window.getCartItemCount = getCartItemCount;
window.stepCartDish = stepCartDish;
window.addEventListener('pageshow', updateCartCount);
window.addEventListener('storage', event => {
  if (event.key && (event.key === 'menumind:carts' || event.key.startsWith('menumind:cart:'))) {
    updateCartCount();
  }
});
