const formatCurrency = (value) => `$${Number(value).toFixed(2)}`;

function parseOrderItems(items) {
  try {
    if (Array.isArray(items)) return items;
    if (typeof items === 'string' && items.trim()) return JSON.parse(items);
  } catch (error) {
    console.error('Failed to parse order items', error);
  }
  return [];
}

function updateCustomerIdentity() {
  const user = JSON.parse(localStorage.getItem('restaurant_user') || 'null');
  const customerName = document.getElementById('customer-name');
  const customerEmail = document.getElementById('customer-email');

  if (customerName) customerName.textContent = user?.name || 'Guest';
  if (customerEmail) customerEmail.textContent = user?.email || 'guest@example.com';
}

async function loadHistory() {
  const historyList = document.getElementById('order-history-list');
  const totalOrders = document.getElementById('stat-total-orders');
  const totalSpent = document.getElementById('stat-total-spent');
  const mostRecent = document.getElementById('stat-most-recent');

  if (!historyList) return;

  const token = localStorage.getItem('restaurant_token');
  if (!token) {
    historyList.innerHTML = `
      <div class="rounded-3xl border border-dashed border-white/10 bg-stone-950/70 p-5">
        <p class="text-lg font-semibold text-amber-200">Sign in to see your order history</p>
        <p class="mt-2 text-sm text-stone-300">Your past meals, totals, and order status will appear here once you sign in.</p>
        <div class="mt-4 flex gap-2">
          <a href="/login.html" class="rounded-full bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950">Sign in</a>
          <a href="/order.html" class="rounded-full border border-white/20 px-4 py-2 text-xs font-bold text-white">Order now</a>
        </div>
      </div>
    `;
    if (totalOrders) totalOrders.textContent = '0';
    if (totalSpent) totalSpent.textContent = '$0.00';
    if (mostRecent) mostRecent.textContent = '—';
    return;
  }

  const response = await fetch('/api/orders/history', {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!response.ok) {
    historyList.innerHTML = `
      <div class="rounded-3xl border border-dashed border-red-400/40 bg-red-500/10 p-5 text-sm text-red-100">
        Unable to load order history right now. Please try again.
      </div>
    `;
    return;
  }

  const orders = await response.json();
  const totalOrderCount = orders.length;
  const totalSpend = orders.reduce((sum, order) => sum + Number(order.total), 0);
  const newestOrder = orders[0];

  if (totalOrders) totalOrders.textContent = String(totalOrderCount);
  if (totalSpent) totalSpent.textContent = formatCurrency(totalSpend);
  if (mostRecent) mostRecent.textContent = newestOrder ? new Date(newestOrder.created_at).toLocaleDateString() : '—';

  if (!orders.length) {
    historyList.innerHTML = `
      <div class="rounded-3xl border border-dashed border-white/10 bg-stone-950/70 p-5">
        <p class="text-lg font-semibold text-amber-200">No orders yet</p>
        <p class="mt-2 text-sm text-stone-300">Your recent orders will show up here once you place one.</p>
        <div class="mt-4">
          <a href="/order.html" class="inline-flex rounded-full bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950">Start ordering</a>
        </div>
      </div>
    `;
    return;
  }

  historyList.innerHTML = orders.map(order => {
    const items = parseOrderItems(order.items);
    return `
      <article class="rounded-3xl border border-white/10 bg-stone-950/90 p-4">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm font-semibold text-amber-200">Order #${order.id}</p>
            <p class="mt-1 text-xs text-stone-400">${new Date(order.created_at).toLocaleString()}</p>
          </div>
          <span class="rounded-full bg-amber-400/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-100">${order.status}</span>
        </div>

        <div class="mt-3 space-y-2">
          ${items.map(item => `
            <div class="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-sm text-stone-200">
              <div>
                <p class="font-medium">${item.name}</p>
                <p class="text-xs text-stone-400">Qty ${item.quantity || 1}</p>
              </div>
              <span class="font-semibold text-amber-300">${formatCurrency(item.price * (item.quantity || 1))}</span>
            </div>
          `).join('')}
        </div>

        <div class="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <div>
            <p class="text-xs uppercase tracking-wide text-stone-400">Payment</p>
            <p class="mt-1 text-sm font-medium text-stone-200">${order.payment_method}</p>
          </div>
          <div class="text-right">
            <p class="text-xs uppercase tracking-wide text-stone-400">Total</p>
            <p class="mt-1 text-lg font-bold text-amber-300">${formatCurrency(order.total)}</p>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

window.addEventListener('DOMContentLoaded', () => {
  updateCustomerIdentity();
  loadHistory();
});
