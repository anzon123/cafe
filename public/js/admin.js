const adminToken = () => localStorage.getItem('restaurant_admin_token');

function showAdminToast(message, type = 'success') {
  const container = document.getElementById('admin-toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const tone = type === 'error'
    ? 'border-red-400/40 bg-red-500/15 text-red-100'
    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-50';

  toast.className = `pointer-events-auto rounded-2xl border px-4 py-3 text-sm shadow-lg ${tone}`;
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3200);
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${adminToken()}`
  };
}

async function fetchWithAuth(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {})
    }
  });

  if (response.status === 401 || response.status === 403) {
    localStorage.removeItem('restaurant_admin_token');
    window.location.reload();
    throw new Error('Authentication required');
  }

  return response;
}

function renderMenuCards(menu) {
  const container = document.getElementById('admin-menu-list');
  container.innerHTML = menu.map((item) => `
    <div class="rounded-2xl border border-white/10 bg-stone-950 p-4">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="font-semibold">${item.name}</p>
          <p class="text-sm text-stone-400">${item.category_name}</p>
          <p class="mt-2 text-sm text-stone-300">${item.description || 'No description'}</p>
        </div>
        <div class="text-right">
          <p class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">$${Number(item.price).toFixed(2)}</p>
          <p class="mt-2 text-xs text-stone-400">${item.available ? 'Available' : 'Unavailable'}</p>
        </div>
      </div>
      <div class="mt-3 flex gap-2">
        <button class="edit-menu rounded-full bg-white px-3 py-2 text-xs font-semibold text-stone-950" data-id="${item.id}" data-category="${item.category_id}" data-name="${item.name}" data-description="${item.description}" data-price="${item.price}" data-image="${item.image_url}" data-featured="${item.featured}" data-available="${item.available}">Edit</button>
        <button class="delete-menu rounded-full border border-red-400 px-3 py-2 text-xs font-semibold text-red-200" data-id="${item.id}">Delete</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.edit-menu').forEach((button) => {
    button.addEventListener('click', () => fillMenuForm(button.dataset));
  });

  container.querySelectorAll('.delete-menu').forEach((button) => {
    button.addEventListener('click', async () => {
      const confirmed = window.confirm('Delete this menu item?');
      if (!confirmed) return;
      const response = await fetchWithAuth(`/api/admin/menu/${button.dataset.id}`, { method: 'DELETE' });
      if (response.ok) {
        showAdminToast('Menu item deleted');
      } else {
        showAdminToast('Failed to delete menu item', 'error');
      }
      refreshCustomerMenuViews();
      await loadAdminDashboard();
    });
  });
}

function renderOrders(orders) {
  const container = document.getElementById('admin-order-list');
  container.innerHTML = orders.map((order) => `
    <div class="rounded-2xl border border-white/10 bg-stone-950 p-4">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="font-semibold">${order.customer_name}</p>
          <p class="text-sm text-stone-400">${order.customer_email}</p>
          <p class="mt-2 text-xs text-stone-300">${order.payment_method}</p>
        </div>
        <div class="text-right">
          <span class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">${order.status}</span>
          <p class="mt-2 text-sm font-semibold">$${Number(order.total).toFixed(2)}</p>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <select class="order-status rounded-xl bg-stone-900 border border-white/10 px-3 py-2 text-sm" data-id="${order.id}" value="${order.status}">
          <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
          <option value="preparing" ${order.status === 'preparing' ? 'selected' : ''}>Preparing</option>
          <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Completed</option>
          <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
        </select>
        <button class="update-order rounded-full bg-amber-400 px-3 py-2 text-xs font-semibold text-stone-950" data-id="${order.id}">Update</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.update-order').forEach((button) => {
    button.addEventListener('click', async () => {
      const select = container.querySelector(`.order-status[data-id="${button.dataset.id}"]`);
      const response = await fetchWithAuth(`/api/admin/orders/${button.dataset.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: select.value })
      });
      if (response.ok) {
        showAdminToast(`Order ${button.dataset.id} status updated`);
      } else {
        showAdminToast('Failed to update order status', 'error');
      }
      await loadAdminDashboard();
    });
  });
}

function renderReservations(reservations) {
  const container = document.getElementById('admin-reservation-list');
  container.innerHTML = reservations.map((reservation) => `
    <div class="rounded-2xl border border-white/10 bg-stone-950 p-4">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="font-semibold">${reservation.name}</p>
          <p class="text-sm text-stone-400">${reservation.email}</p>
          <p class="mt-2 text-xs text-stone-300">${reservation.reservation_date} • ${reservation.reservation_time} • ${reservation.guests} guests</p>
        </div>
        <span class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">${reservation.status}</span>
      </div>
      <div class="mt-3 flex items-center gap-2">
        <select class="reservation-status rounded-xl bg-stone-900 border border-white/10 px-3 py-2 text-sm" data-id="${reservation.id}" value="${reservation.status}">
          <option value="pending" ${reservation.status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="confirmed" ${reservation.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
          <option value="cancelled" ${reservation.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
        </select>
        <button class="update-reservation rounded-full bg-amber-400 px-3 py-2 text-xs font-semibold text-stone-950" data-id="${reservation.id}">Update</button>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('.update-reservation').forEach((button) => {
    button.addEventListener('click', async () => {
      const select = container.querySelector(`.reservation-status[data-id="${button.dataset.id}"]`);
      const response = await fetchWithAuth(`/api/admin/reservations/${button.dataset.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: select.value })
      });
      if (response.ok) {
        showAdminToast(`Reservation ${button.dataset.id} status updated`);
      } else {
        showAdminToast('Failed to update reservation status', 'error');
      }
      await loadAdminDashboard();
    });
  });
}

function renderFeedback(feedback) {
  const container = document.getElementById('admin-feedback-list');
  const items = [
    ...feedback.contactMessages.map((message) => ({
      title: `Contact: ${message.subject || 'General inquiry'}`,
      author: message.name,
      body: message.message,
      meta: message.email
    })),
    ...feedback.reviews.map((review) => ({
      title: `Review: ${review.rating}★`,
      author: review.name,
      body: review.comment,
      meta: 'Customer rating'
    }))
  ];

  container.innerHTML = items.slice(0, 10).map((item) => `
    <div class="rounded-2xl border border-white/10 bg-stone-950 p-4">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="font-semibold">${item.title}</p>
          <p class="text-sm text-stone-400">${item.author}</p>
          <p class="mt-2 text-sm text-stone-300">${item.body}</p>
        </div>
        <span class="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-200">${item.meta}</span>
      </div>
    </div>
  `).join('');
}

async function loadAdminDashboard() {
  try {
    const statsResponse = await fetchWithAuth('/api/admin/stats');
    const stats = await statsResponse.json();

    document.getElementById('admin-menu-items').textContent = stats.menuItems;
    document.getElementById('admin-orders').textContent = stats.orders;
    document.getElementById('admin-reservations').textContent = stats.reservations;
    document.getElementById('admin-sales').textContent = `$${Number(stats.sales).toFixed(2)}`;

    const categoriesResponse = await fetch('/api/categories');
    const categories = await categoriesResponse.json();
    const categorySelect = document.getElementById('menu-category');
    categorySelect.innerHTML = categories.map((category) => `<option value="${category.id}">${category.name}</option>`).join('');

    const menuResponse = await fetchWithAuth('/api/admin/menu');
    const menu = await menuResponse.json();
    renderMenuCards(menu);

    const ordersResponse = await fetchWithAuth('/api/admin/orders');
    const orders = await ordersResponse.json();
    renderOrders(orders);

    const reservationsResponse = await fetchWithAuth('/api/admin/reservations');
    const reservations = await reservationsResponse.json();
    renderReservations(reservations);

    const feedbackResponse = await fetchWithAuth('/api/admin/feedback');
    const feedback = await feedbackResponse.json();
    renderFeedback(feedback);
  } catch (error) {
    console.error(error);
  }
}

function fillMenuForm(item) {
  document.getElementById('menu-item-id').value = item.id || '';
  document.getElementById('menu-category').value = item.category_id || item.category || 1;
  document.getElementById('menu-name').value = item.name || '';
  document.getElementById('menu-description').value = item.description || '';
  document.getElementById('menu-price').value = item.price || '';
  document.getElementById('menu-image').value = item.image || item.image_url || '';
  document.getElementById('menu-featured').checked = item.featured === '1' || item.featured === true;
  document.getElementById('menu-available').checked = item.available === '1' || item.available === true;
}

function refreshCustomerMenuViews() {
  localStorage.setItem('restaurant_menu_updated', String(Date.now()));
}

function resetMenuForm() {
  document.getElementById('menu-item-id').value = '';
  document.getElementById('menu-form').reset();
  document.getElementById('menu-available').checked = true;
}

async function handleAdminLogin(event) {
  event.preventDefault();
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('admin-email').value,
      password: document.getElementById('admin-password').value
    })
  });

  const result = await response.json();
  if (response.ok) {
    localStorage.setItem('restaurant_admin_token', result.token);
    document.getElementById('admin-login-panel').classList.add('hidden');
    document.getElementById('admin-dashboard').classList.remove('hidden');
    document.getElementById('admin-logout').classList.remove('hidden');
    showAdminToast('Admin signed in successfully');
    await loadAdminDashboard();
  } else {
    showAdminToast(result.error || 'Admin login failed', 'error');
  }
}

async function handleMenuForm(event) {
  event.preventDefault();
  const itemId = document.getElementById('menu-item-id').value;
  const payload = {
    category_id: Number(document.getElementById('menu-category').value),
    name: document.getElementById('menu-name').value,
    description: document.getElementById('menu-description').value,
    price: Number(document.getElementById('menu-price').value),
    image_url: document.getElementById('menu-image').value,
    featured: document.getElementById('menu-featured').checked,
    available: document.getElementById('menu-available').checked
  };

  const method = itemId ? 'PUT' : 'POST';
  const url = itemId ? `/api/admin/menu/${itemId}` : '/api/admin/menu';
  const response = await fetchWithAuth(url, {
    method,
    body: JSON.stringify(payload)
  });

  if (response.ok) {
    showAdminToast(itemId ? 'Menu item updated' : 'Menu item created');
  } else {
    showAdminToast('Failed to save menu item', 'error');
  }

  refreshCustomerMenuViews();
  resetMenuForm();
  await loadAdminDashboard();
}

function logoutAdmin() {
  localStorage.removeItem('restaurant_admin_token');
  window.location.reload();
}

window.addEventListener('DOMContentLoaded', async () => {
  const token = adminToken();
  if (token) {
    document.getElementById('admin-login-panel').classList.add('hidden');
    document.getElementById('admin-dashboard').classList.remove('hidden');
    document.getElementById('admin-logout').classList.remove('hidden');
    await loadAdminDashboard();
  }

  document.getElementById('admin-login-form').addEventListener('submit', handleAdminLogin);
  document.getElementById('menu-form').addEventListener('submit', handleMenuForm);
  document.getElementById('menu-reset').addEventListener('click', resetMenuForm);
  document.getElementById('admin-logout').addEventListener('click', logoutAdmin);
});
