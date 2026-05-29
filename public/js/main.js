const API_BASE = '';

const formatCurrency = (value) => `$${Number(value).toFixed(2)}`;

async function loadFeaturedMenu() {
  const response = await fetch('/api/menu?featured=true');
  const menu = await response.json();
  const container = document.getElementById('featured-menu');
  if (container) {
    container.innerHTML = menu.slice(0, 3).map(item => `
      <article class="rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
        <img src="${item.image_url}" alt="${item.name}" class="h-48 w-full object-cover" />
        <div class="p-5">
          <div class="flex items-center justify-between">
            <h3 class="text-xl font-bold">${item.name}</h3>
            <span class="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200">${item.category_name}</span>
          </div>
          <p class="mt-2 text-sm text-stone-300">${item.description}</p>
          <div class="mt-4 flex items-center justify-between">
            <p class="text-lg font-bold text-amber-300">${formatCurrency(item.price)}</p>
            <a href="/order.html" class="rounded-full bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950">Order now</a>
          </div>
        </div>
      </article>
    `).join('');
  }
}

async function loadMenuPage() {
  const menuGrid = document.getElementById('menu-grid');
  if (!menuGrid) return;

  const searchInput = document.getElementById('menu-search');
  const categoryButtons = document.querySelectorAll('[data-category]');
  let categoryId = '';
  let search = '';

  async function renderMenu() {
    const response = await fetch(`/api/menu?search=${encodeURIComponent(search)}${categoryId ? `&category_id=${categoryId}` : ''}`);
    const menu = await response.json();
    menuGrid.innerHTML = menu.map(item => `
      <article class="menu-card rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
        <img src="${item.image_url}" alt="${item.name}" class="h-48 w-full object-cover" />
        <div class="p-5">
          <div class="flex items-center justify-between">
            <h3 class="text-xl font-bold">${item.name}</h3>
            <span class="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200">${item.category_name}</span>
          </div>
          <p class="mt-2 text-sm text-stone-300">${item.description}</p>
          <div class="mt-4 flex items-center justify-between">
            <p class="text-lg font-bold text-amber-300">${formatCurrency(item.price)}</p>
            <button class="add-to-cart rounded-full bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950" data-name="${item.name}" data-price="${item.price}">Add</button>
          </div>
        </div>
      </article>
    `).join('');

    document.querySelectorAll('.add-to-cart').forEach(button => {
      button.addEventListener('click', () => addToCart({ name: button.dataset.name, price: Number(button.dataset.price) }));
    });
  }

  searchInput.addEventListener('input', (event) => {
    search = event.target.value;
    renderMenu();
  });

  categoryButtons.forEach(button => {
    button.addEventListener('click', () => {
      categoryId = button.dataset.category;
      categoryButtons.forEach(btn => btn.classList.remove('bg-amber-400', 'text-stone-950'));
      button.classList.add('bg-amber-400', 'text-stone-950');
      renderMenu();
    });
  });

  renderMenu();
}

function getCart() {
  return JSON.parse(localStorage.getItem('golden_spoon_cart') || '[]');
}

function saveCart(cart) {
  localStorage.setItem('golden_spoon_cart', JSON.stringify(cart));
}

function addToCart(item) {
  const cart = getCart();
  const existing = cart.find((entry) => entry.name === item.name);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...item, quantity: 1 });
  }
  saveCart(cart);
  renderCart();
}

function renderCart() {
  const cartItems = document.getElementById('cart-items');
  if (cartItems) {
    const cart = getCart();
    if (!cart.length) {
      cartItems.innerHTML = '<p class="text-stone-400">Your cart is empty.</p>';
      updateCartSummary([]);
      return;
    }

    cartItems.innerHTML = cart.map(item => `
      <div class="rounded-2xl border border-white/10 bg-stone-950 p-3">
        <div class="flex items-center justify-between">
          <div>
            <p class="font-semibold">${item.name}</p>
            <p class="text-xs text-stone-400">Qty ${item.quantity}</p>
          </div>
          <p class="font-bold text-amber-300">${formatCurrency(item.price * item.quantity)}</p>
        </div>
      </div>
    `).join('');
    updateCartSummary(cart);
  }

  const orderMenu = document.getElementById('order-menu');
  if (orderMenu) {
    fetch('/api/menu')
      .then((response) => response.json())
      .then((menu) => {
        orderMenu.innerHTML = menu.map(item => `
          <article class="order-card rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
            <img src="${item.image_url}" alt="${item.name}" class="h-40 w-full object-cover" />
            <div class="p-5">
              <div class="flex items-center justify-between">
                <h3 class="text-xl font-bold">${item.name}</h3>
                <span class="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200">${item.category_name}</span>
              </div>
              <p class="mt-2 text-sm text-stone-300">${item.description}</p>
              <div class="mt-4 flex items-center justify-between">
                <p class="text-lg font-bold text-amber-300">${formatCurrency(item.price)}</p>
                <button class="add-to-cart rounded-full bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950" data-name="${item.name}" data-price="${item.price}">Add to cart</button>
              </div>
            </div>
          </article>
        `).join('');

        document.querySelectorAll('.add-to-cart').forEach(button => {
          button.addEventListener('click', () => addToCart({ name: button.dataset.name, price: Number(button.dataset.price) }));
        });
      });
  }
}

function updateCartSummary(cart) {
  const subtotalElement = document.getElementById('cart-subtotal');
  const totalElement = document.getElementById('cart-total');
  if (subtotalElement && totalElement) {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    subtotalElement.textContent = formatCurrency(subtotal);
    totalElement.textContent = formatCurrency(subtotal);
  }
}

function refreshCustomerMenuViews() {
  loadFeaturedMenu();
  loadMenuPage();
  renderCart();
}

function parseOrderItems(items) {
  try {
    if (Array.isArray(items)) return items;
    if (typeof items === 'string' && items.trim()) return JSON.parse(items);
  } catch (error) {
    console.error('Failed to parse order items', error);
  }
  return [];
}

function decodeJwt(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch (error) {
    return null;
  }
}

function populateCustomerDetailsFromSession() {
  const nameInput = document.getElementById('order-name');
  const emailInput = document.getElementById('order-email');
  if (!nameInput || !emailInput) return;

  const storedUser = JSON.parse(localStorage.getItem('restaurant_user') || 'null');
  const token = localStorage.getItem('restaurant_token');
  const decodedToken = token ? decodeJwt(token) : null;

  if (storedUser) {
    nameInput.value = storedUser.name || '';
    emailInput.value = storedUser.email || '';
    return;
  }

  if (decodedToken) {
    nameInput.value = decodedToken.name || '';
    emailInput.value = decodedToken.email || '';
  }
}

async function loadOrderHistory() {
  const historyContainer = document.getElementById('customer-order-history');
  if (!historyContainer) return;

  const token = localStorage.getItem('restaurant_token');
  if (!token) {
    historyContainer.innerHTML = '<div class="rounded-2xl border border-dashed border-white/10 bg-stone-950/60 p-4 text-sm text-stone-300">Sign in to view your saved order history.</div>';
    return;
  }

  const response = await fetch('/api/orders/history', {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!response.ok) {
    historyContainer.innerHTML = '<div class="rounded-2xl border border-dashed border-white/10 bg-stone-950/60 p-4 text-sm text-stone-300">Unable to load order history right now.</div>';
    return;
  }

  const orders = await response.json();
  const totalSpent = orders.reduce((sum, order) => sum + Number(order.total), 0);

  if (!orders.length) {
    historyContainer.innerHTML = '<div class="rounded-2xl border border-dashed border-white/10 bg-stone-950/60 p-4 text-sm text-stone-300">No past orders yet. Place an order to see it here.</div>';
    return;
  }

  historyContainer.innerHTML = `
    <div class="mb-3 rounded-2xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-50">
      <p class="font-semibold">${orders.length} recent order${orders.length === 1 ? '' : 's'}</p>
      <p class="mt-1 text-amber-100/90">Total spent: ${formatCurrency(totalSpent)}</p>
    </div>
    ${orders.map(order => {
      const items = parseOrderItems(order.items);
      return `
        <article class="rounded-2xl border border-white/10 bg-stone-950/90 p-4">
          <div class="flex items-center justify-between gap-4">
            <div>
              <p class="text-sm font-semibold text-amber-200">Order #${order.id}</p>
              <p class="text-xs text-stone-400">${new Date(order.created_at).toLocaleString()}</p>
            </div>
            <div class="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-200">${order.status}</div>
          </div>
          <div class="mt-3 space-y-2">
            ${items.map(item => `
              <div class="flex items-center justify-between text-sm text-stone-200">
                <span>${item.name} × ${item.quantity || 1}</span>
                <span>${formatCurrency(item.price * (item.quantity || 1))}</span>
              </div>
            `).join('')}
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
            <span class="text-stone-300">Total</span>
            <span class="font-bold text-amber-300">${formatCurrency(order.total)}</span>
          </div>
        </article>
      `;
    }).join('')}
  `;
}

async function loadReviews() {
  const response = await fetch('/api/reviews');
  const reviews = await response.json();
  const reviewFeed = document.getElementById('review-feed');
  if (reviewFeed) {
    reviewFeed.innerHTML = reviews.slice(0, 3).map(review => `
      <div class="rounded-2xl border border-white/10 bg-stone-900 p-4">
        <div class="flex items-center justify-between">
          <p class="font-semibold">${review.name}</p>
          <p class="text-amber-300">${'★'.repeat(review.rating)}</p>
        </div>
        <p class="mt-2 text-sm text-stone-300">${review.comment}</p>
      </div>
    `).join('');
  }

  const reviewList = document.getElementById('review-list');
  if (reviewList) {
    reviewList.innerHTML = reviews.map(review => `
      <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div class="flex items-center justify-between">
          <p class="font-semibold">${review.name}</p>
          <p class="text-amber-300">${'★'.repeat(review.rating)}</p>
        </div>
        <p class="mt-2 text-sm text-stone-300">${review.comment}</p>
      </div>
    `).join('');
  }
}

async function handleReservation(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = Object.fromEntries(formData.entries());
  const response = await fetch('/api/reservations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  alert(`Reservation submitted! Status: ${result.status}`);
  event.target.reset();
}

async function handleContact(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = Object.fromEntries(formData.entries());
  await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  alert('Message sent successfully!');
  event.target.reset();
}

async function handleReview(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = {
    name: formData.get('name'),
    rating: Number(formData.get('rating')),
    comment: formData.get('comment')
  };
  await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  loadReviews();
  event.target.reset();
}

async function handleLogin(event) {
  event.preventDefault();
  const payload = {
    email: document.getElementById('login-email').value,
    password: document.getElementById('login-password').value
  };
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (response.ok) {
    localStorage.setItem('restaurant_token', result.token);
    localStorage.setItem('restaurant_user', JSON.stringify(result.user));
    populateCustomerDetailsFromSession();
    loadOrderHistory();
    alert('Login successful');

    if (window.location.pathname === '/login.html') {
      window.location.href = '/my-orders.html';
    }
  } else {
    alert(result.error || 'Login failed');
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const payload = {
    name: document.getElementById('register-name').value,
    email: document.getElementById('register-email').value,
    password: document.getElementById('register-password').value
  };
  const response = await fetch('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  alert(response.ok ? 'Registration successful' : (result.error || 'Registration failed'));
}

function handleCheckout() {
  const cart = getCart();
  if (!cart.length) {
    alert('Your cart is empty.');
    return;
  }

  const customerName = document.getElementById('order-name')?.value || 'Guest';
  const customerEmail = document.getElementById('order-email')?.value || 'guest@example.com';
  const paymentMethod = document.getElementById('order-payment')?.value || 'card';
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const token = localStorage.getItem('restaurant_token');

  fetch('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ customer_name: customerName, customer_email: customerEmail, items: cart, total, payment_method: paymentMethod })
  })
    .then((response) => response.json())
    .then((result) => {
      alert(`Order placed! Reference #${result.id}`);
      localStorage.removeItem('golden_spoon_cart');
      renderCart();
      loadOrderHistory();
    });
}

window.addEventListener('DOMContentLoaded', () => {
  refreshCustomerMenuViews();
  populateCustomerDetailsFromSession();
  loadOrderHistory();
  loadReviews();

  window.addEventListener('storage', (event) => {
    if (event.key === 'restaurant_menu_updated') {
      refreshCustomerMenuViews();
    }
  });

  const reservationForm = document.getElementById('reservation-form');
  if (reservationForm) reservationForm.addEventListener('submit', handleReservation);

  const contactForm = document.getElementById('contact-form');
  if (contactForm) contactForm.addEventListener('submit', handleContact);

  const reviewForm = document.getElementById('review-form');
  if (reviewForm) reviewForm.addEventListener('submit', handleReview);

  const loginForm = document.getElementById('login-form');
  if (loginForm) loginForm.addEventListener('submit', handleLogin);

  const registerForm = document.getElementById('register-form');
  if (registerForm) registerForm.addEventListener('submit', handleRegister);

  const checkoutButton = document.getElementById('checkout-button');
  if (checkoutButton) checkoutButton.addEventListener('click', handleCheckout);
});
