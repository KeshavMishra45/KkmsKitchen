const grid = document.getElementById('dishGrid');
const categoryBar = document.getElementById('categoryBar');
const searchInput = document.getElementById('searchInput');
const resultsCount = document.getElementById('resultsCount');
const emptyState = document.getElementById('emptyState');
const offerNote = document.getElementById('offerNote');
const toast = document.getElementById('toast');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const navClose = document.getElementById('navClose');
const navBackdrop = document.getElementById('navBackdrop');
const navGuest = document.getElementById('navGuest');
const navUser = document.getElementById('navUser');
const navUserAvatar = document.getElementById('navUserAvatar');
const navUserName = document.getElementById('navUserName');
const navUserEmail = document.getElementById('navUserEmail');
const navCartButton = document.getElementById('navCartButton');
const navCartCount = document.getElementById('navCartCount');
const navLogout = document.getElementById('navLogout');
const accountButton = document.getElementById('accountButton');
const accountAvatar = document.getElementById('accountAvatar');
const accountLabel = document.getElementById('accountLabel');

const cartButton = document.getElementById('cartButton');
const cartCount = document.getElementById('cartCount');
const cartDrawer = document.getElementById('cartDrawer');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const cartNote = document.getElementById('cartNote');
const cartAccount = document.getElementById('cartAccount');
const cartCheckout = document.getElementById('cartCheckout');
const cartClose = document.getElementById('cartClose');
const cartBackdrop = document.getElementById('cartBackdrop');

const authModal = document.getElementById('authModal');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const authLoginForm = document.getElementById('authLoginForm');
const authSignupForm = document.getElementById('authSignupForm');
const authLoginError = document.getElementById('authLoginError');
const authSignupError = document.getElementById('authSignupError');
const authLoginBtn = document.getElementById('authLoginBtn');
const authSignupBtn = document.getElementById('authSignupBtn');

const profileModal = document.getElementById('profileModal');
const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const profileNameInput = document.getElementById('profileNameInput');
const profilePhone = document.getElementById('profilePhone');
const profileForm = document.getElementById('profileForm');
const profileError = document.getElementById('profileError');
const profileSaveBtn = document.getElementById('profileSaveBtn');
const profileLogout = document.getElementById('profileLogout');
const profileCartText = document.getElementById('profileCartText');
const profileCartButton = document.getElementById('profileCartButton');
const addressForm = document.getElementById('addressForm');
const addressLabel = document.getElementById('addressLabel');
const addressLine1 = document.getElementById('addressLine1');
const addressLine2 = document.getElementById('addressLine2');
const addressCity = document.getElementById('addressCity');
const addressState = document.getElementById('addressState');
const addressPincode = document.getElementById('addressPincode');
const addressStatus = document.getElementById('addressStatus');
const addressError = document.getElementById('addressError');
const addressSaveBtn = document.getElementById('addressSaveBtn');

const CART_KEY = 'kkm-kitchen-cart';
const USER_TOKEN_KEY = 'kkm-user-token';
const API_BASE_URL = ((window.KKM_CONFIG && window.KKM_CONFIG.API_BASE_URL) || 'http://localhost:5050').replace(/\/+$/, '');
const WHATSAPP_NUMBER = '917209445949';

let dishes = [];
let activeCategory = 'All';
let currentUser = null;
let userToken = localStorage.getItem(USER_TOKEN_KEY) || '';
let pendingCheckout = false;
let toastTimer;
let cartSyncTimer;
let cart = loadGuestCart();

const money = (value) => `₹${Number(value).toLocaleString('en-IN')}`;
const fallbackImage = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function safeImageUrl(value) {
  const url = String(value || '');
  return /^https?:\/\//i.test(url) ? escapeHtml(url) : fallbackImage;
}

function showToast(message, error = false) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast show${error ? ' error' : ''}`;
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3000);
}

async function api(url, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (userToken) headers.Authorization = `Bearer ${userToken}`;
  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function clearUserToken() {
  userToken = '';
  localStorage.removeItem(USER_TOKEN_KEY);
}

/* ---------- Guest cart storage and server sync ---------- */

function normalizeCartItems(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry.id === 'string' && Number.isInteger(entry.qty) && entry.qty > 0)
    .slice(0, 30)
    .map((entry) => ({ id: entry.id, qty: Math.min(entry.qty, 20) }));
}

function loadGuestCart() {
  try {
    return normalizeCartItems(JSON.parse(localStorage.getItem(CART_KEY) || '[]'));
  } catch {
    return [];
  }
}

function saveGuestCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    /* storage can be unavailable in private browsing */
  }
}

function mergeCarts(first, second) {
  const merged = new Map();
  for (const entry of [...normalizeCartItems(first), ...normalizeCartItems(second)]) {
    merged.set(entry.id, Math.min((merged.get(entry.id) || 0) + entry.qty, 20));
  }
  return [...merged.entries()].map(([id, qty]) => ({ id, qty }));
}

function cartPayload() {
  return cart.map(({ id, qty }) => ({ id, qty }));
}

function queueCartSync() {
  if (!currentUser) return;
  clearTimeout(cartSyncTimer);
  const userId = currentUser.id;
  cartSyncTimer = setTimeout(async () => {
    if (!currentUser || currentUser.id !== userId) return;
    const sent = cartPayload();
    try {
      const data = await api('/api/users/cart', { method: 'PUT', body: JSON.stringify({ items: sent }) });
      if (!currentUser || currentUser.id !== userId) return;
      if (JSON.stringify(cartPayload()) === JSON.stringify(sent)) {
        cart = normalizeCartItems(data.cart);
        renderCart();
      }
    } catch (error) {
      if (error.status === 401) {
        clearUserToken();
        currentUser = null;
        saveGuestCart();
        updateAccountUI();
        renderCart();
        showToast('Your session expired. Your cart is saved on this device.', true);
      }
    }
  }, 350);
}

function persistCart() {
  if (currentUser) queueCartSync();
  else saveGuestCart();
}

/* ---------- Menu ---------- */

function renderCategories() {
  const categories = ['All', ...new Set(dishes.map((dish) => dish.category))];
  categoryBar.innerHTML = categories
    .map((category) => `<button class="category-btn${category === activeCategory ? ' active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`)
    .join('');
}

function dishCard(dish) {
  const name = escapeHtml(dish.name);
  const category = escapeHtml(dish.category);
  const description = escapeHtml(dish.description || 'Prepared fresh to order by our kitchen.');
  const hasOffer = dish.mrp > dish.price;
  const discount = hasOffer ? Math.round(((dish.mrp - dish.price) / dish.mrp) * 100) : 0;
  return `
    <article class="dish-card">
      <div class="dish-image">
        <img src="${safeImageUrl(dish.image)}" alt="${name}" loading="lazy" onerror="this.src='${fallbackImage}'" />
        ${hasOffer ? `<span class="badge">${discount}% OFF</span>` : dish.isFeatured ? '<span class="badge neutral">Chef’s pick</span>' : ''}
        <span class="diet-dot ${dish.isVeg ? 'veg' : 'nonveg'}" title="${dish.isVeg ? 'Vegetarian' : 'Non-vegetarian'}"></span>
      </div>
      <div class="dish-body">
        <span class="dish-category">${category}</span>
        <h3>${name}</h3>
        <p class="dish-description">${description}</p>
        <div class="dish-footer">
          <div class="price-block">
            <div class="price-line">
              <span class="selling-price">${money(dish.price)}</span>
              ${hasOffer ? `<span class="old-price">${money(dish.mrp)}</span>` : ''}
            </div>
            ${hasOffer ? `<span class="savings">You save ${money(dish.mrp - dish.price)}</span>` : ''}
          </div>
          <button class="add-btn" data-dish="${escapeHtml(dish.id)}">Add +</button>
        </div>
      </div>
    </article>`;
}

function renderDishes() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = dishes.filter((dish) => {
    const matchesCategory = activeCategory === 'All' || dish.category === activeCategory;
    const matchesSearch = `${dish.name} ${dish.description} ${dish.category}`.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  resultsCount.textContent = `${visible.length} dish${visible.length === 1 ? '' : 'es'}${activeCategory !== 'All' ? ` in ${activeCategory}` : ''}`;
  grid.innerHTML = visible.map(dishCard).join('');
  emptyState.hidden = visible.length > 0;
  grid.hidden = visible.length === 0;
  const offers = dishes.filter((dish) => dish.mrp > dish.price).length;
  offerNote.textContent = offers ? `${offers} limited-time offers available` : '';
}

async function loadMenu() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/dishes`);
    if (!response.ok) throw new Error();
    dishes = await response.json();
    const before = cart.length;
    cart = cart.filter((entry) => dishes.some((dish) => dish.id === entry.id));
    if (cart.length !== before) persistCart();
    renderCategories();
    renderDishes();
    renderCart();
  } catch {
    resultsCount.textContent = 'Menu unavailable';
    emptyState.hidden = false;
    emptyState.innerHTML = '<strong>Unable to load the menu</strong><p>Please refresh the page to try again.</p>';
  }
}

/* ---------- Cart ---------- */

function cartEntries() {
  return cart
    .map((entry) => ({ ...entry, dish: dishes.find((dish) => dish.id === entry.id) }))
    .filter((entry) => entry.dish);
}

function cartSubtotal(entries = cartEntries()) {
  return entries.reduce((sum, { dish, qty }) => sum + dish.price * qty, 0);
}

function changeQuantity(id, delta) {
  const entry = cart.find((item) => item.id === id);
  if (!entry) return;
  entry.qty = Math.min(entry.qty + delta, 20);
  if (entry.qty <= 0) cart = cart.filter((item) => item.id !== id);
  persistCart();
  renderCart();
}

function hasPhone(user) {
  return String(user?.phone || '').replace(/\D/g, '').length >= 10;
}

function hasAddress(user) {
  const address = user?.address;
  return Boolean(address && address.line1 && address.city && address.state && /^\d{6}$/.test(address.pincode || ''));
}

function canCheckout(user) {
  return Boolean(user && hasPhone(user) && hasAddress(user));
}

function shortAddress(user) {
  const address = user?.address;
  if (!address) return '';
  return [address.line1, address.line2, address.city, `${address.state} ${address.pincode}`]
    .filter(Boolean)
    .join(', ');
}

function cartAccountMarkup() {
  if (!currentUser) {
    return '<div class="cart-account-empty"><span>Sign in to save this cart and your delivery address.</span><button data-cart-auth>Sign in</button></div>';
  }
  const initial = escapeHtml((currentUser.name || 'K').trim().charAt(0).toUpperCase());
  let detail;
  if (!hasAddress(currentUser)) detail = 'No delivery address saved yet.';
  else if (!hasPhone(currentUser)) detail = 'Add your phone number to finish checkout.';
  else detail = `Deliver to ${escapeHtml(shortAddress(currentUser))}`;
  return `<div class="cart-account-inner"><span class="cart-account-avatar">${initial}</span><div><strong>Ordering as ${escapeHtml(currentUser.name)}</strong><span>${detail}</span></div><button class="cart-account-edit" data-cart-profile>Edit</button></div>`;
}

function renderCart() {
  const entries = cartEntries();
  const count = entries.reduce((sum, entry) => sum + entry.qty, 0);
  const subtotal = cartSubtotal(entries);
  let savings = 0;

  cartCount.textContent = count;
  navCartCount.textContent = count;
  cartButton.setAttribute('aria-label', `Open your order, ${count} item${count === 1 ? '' : 's'}`);
  cartAccount.innerHTML = cartAccountMarkup();

  if (!entries.length) {
    cartItems.innerHTML = '<div class="cart-empty"><div><strong>Your order is empty</strong>Add a dish from the menu to get started.</div></div>';
    cartTotal.textContent = money(0);
    cartNote.textContent = 'Taxes calculated at the kitchen.';
    cartCheckout.disabled = true;
    cartCheckout.textContent = currentUser ? 'Send order request' : 'Sign in to checkout';
    profileCartText.textContent = 'Your cart is empty.';
    return;
  }

  cartItems.innerHTML = entries.map(({ dish, qty }) => {
    savings += Math.max(0, dish.mrp - dish.price) * qty;
    return `
      <article class="cart-item">
        <img src="${safeImageUrl(dish.image)}" alt="${escapeHtml(dish.name)}" onerror="this.src='${fallbackImage}'" />
        <div>
          <span class="cart-item-name">${escapeHtml(dish.name)}</span>
          <span class="cart-item-price">${money(dish.price)}${dish.mrp > dish.price ? ` <s>${money(dish.mrp)}</s>` : ''}</span>
          <div class="qty-control" aria-label="Quantity for ${escapeHtml(dish.name)}">
            <button data-cart-id="${escapeHtml(dish.id)}" data-qty="-1" aria-label="Remove one">−</button>
            <span>${qty}</span>
            <button data-cart-id="${escapeHtml(dish.id)}" data-qty="1" aria-label="Add one">+</button>
          </div>
        </div>
        <span class="cart-line-total">${money(dish.price * qty)}</span>
      </article>`;
  }).join('');

  cartTotal.textContent = money(subtotal);
  cartNote.textContent = savings > 0 ? `You save ${money(savings)} on this order.` : 'Taxes calculated at the kitchen.';
  cartCheckout.disabled = false;
  cartCheckout.textContent = !currentUser
    ? 'Sign in to checkout'
    : canCheckout(currentUser)
      ? 'Send order request'
      : 'Complete profile to checkout';
  profileCartText.textContent = `${entries.reduce((sum, entry) => sum + entry.qty, 0)} item(s) · ${money(subtotal)}`;
}

function toggleCart(open) {
  cartDrawer.hidden = !open;
  if (open) renderCart();
  updateScrollLock();
}

function updateScrollLock() {
  const locked = !cartDrawer.hidden
    || !authModal.hidden
    || !profileModal.hidden
    || mainNav.classList.contains('open');
  document.body.style.overflow = locked ? 'hidden' : '';
}

/* ---------- Account UI, nav and profile ---------- */

function initials(name) {
  return String(name || 'K').trim().charAt(0).toUpperCase() || 'K';
}

function updateAccountUI() {
  const signedIn = Boolean(currentUser);
  accountButton.classList.toggle('signed-in', signedIn);
  accountLabel.textContent = signedIn ? `Hi, ${currentUser.name.split(/\s+/)[0]}` : 'Sign in';
  accountAvatar.textContent = signedIn ? initials(currentUser.name) : 'K';
  accountButton.setAttribute('aria-label', signedIn ? 'Open your profile' : 'Sign in or create account');
  navGuest.hidden = signedIn;
  navUser.hidden = !signedIn;

  if (signedIn) {
    navUserAvatar.textContent = initials(currentUser.name);
    navUserName.textContent = currentUser.name;
    navUserEmail.textContent = currentUser.email;
    profileAvatar.textContent = initials(currentUser.name);
    profileName.textContent = currentUser.name;
    profileEmail.textContent = currentUser.email;
    profileNameInput.value = currentUser.name;
    profilePhone.value = currentUser.phone || '';
  }
}

function openAuth(tab = 'login') {
  closeNav();
  setAuthTab(tab);
  authLoginError.hidden = true;
  authSignupError.hidden = true;
  authModal.hidden = false;
  updateScrollLock();
  setTimeout(() => {
    (tab === 'login' ? document.getElementById('authLoginEmail') : document.getElementById('authSignupName')).focus();
  }, 60);
}

function closeAuth() {
  authModal.hidden = true;
  if (!currentUser) pendingCheckout = false;
  updateScrollLock();
}

function setAuthTab(tab) {
  const login = tab === 'login';
  loginTab.classList.toggle('active', login);
  signupTab.classList.toggle('active', !login);
  authLoginForm.hidden = !login;
  authSignupForm.hidden = login;
  authTitle.textContent = login ? 'Welcome back' : 'Create your account';
  authSubtitle.textContent = pendingCheckout
    ? 'Sign in to finish your order and save your delivery address.'
    : login
      ? 'Sign in to save your cart and delivery address.'
      : 'Save your cart, address and reorder favourites in seconds.';
}

function fillProfile() {
  if (!currentUser) return;
  const address = currentUser.address || {};
  profileNameInput.value = currentUser.name;
  profilePhone.value = currentUser.phone || '';
  addressLabel.value = address.label || 'Home';
  addressLine1.value = address.line1 || '';
  addressLine2.value = address.line2 || '';
  addressCity.value = address.city || 'Deoghar';
  addressState.value = address.state || 'Jharkhand';
  addressPincode.value = address.pincode || '';
  profileError.hidden = true;
  addressError.hidden = true;

  if (hasAddress(currentUser)) {
    addressStatus.hidden = false;
    addressStatus.className = 'address-status';
    addressStatus.textContent = `Saving to ${shortAddress(currentUser)}`;
    addressSaveBtn.textContent = 'Update delivery address';
  } else {
    addressStatus.hidden = false;
    addressStatus.className = 'address-status empty';
    addressStatus.textContent = 'No delivery address saved yet. Add one to finish checkout.';
    addressSaveBtn.textContent = 'Save delivery address';
  }
}

function openProfile() {
  if (!currentUser) {
    pendingCheckout = false;
    openAuth();
    return;
  }
  closeNav();
  fillProfile();
  renderCart();
  profileModal.hidden = false;
  updateScrollLock();
}

function closeProfile() {
  profileModal.hidden = true;
  updateScrollLock();
}

function openNav() {
  mainNav.classList.add('open');
  navBackdrop.hidden = false;
  menuToggle.setAttribute('aria-expanded', 'true');
  updateScrollLock();
}

function closeNav() {
  mainNav.classList.remove('open');
  navBackdrop.hidden = true;
  menuToggle.setAttribute('aria-expanded', 'false');
  updateScrollLock();
}

/* ---------- Authentication ---------- */

function finishLogin(data) {
  const guest = cart;
  if (data.token) {
    userToken = data.token;
    localStorage.setItem(USER_TOKEN_KEY, userToken);
  }
  currentUser = data.user;
  cart = mergeCarts(data.cart, guest);
  localStorage.removeItem(CART_KEY);
  closeAuth();
  updateAccountUI();
  renderCart();
  if (cart.length) queueCartSync();
  showToast(`Welcome, ${currentUser.name.split(/\s+/)[0]}.`);

  if (pendingCheckout) {
    pendingCheckout = false;
    if (canCheckout(currentUser)) {
      toggleCart(true);
      showToast('You are signed in. Tap “Send order request” to confirm.');
    } else {
      openProfile();
    }
  }
}

async function submitAuth(event, mode) {
  event.preventDefault();
  const login = mode === 'login';
  const errorBox = login ? authLoginError : authSignupError;
  const button = login ? authLoginBtn : authSignupBtn;
  const defaultLabel = login ? 'Sign in' : 'Create my account';
  errorBox.hidden = true;
  button.disabled = true;
  button.textContent = login ? 'Signing in...' : 'Creating account...';

  const payload = login
    ? { email: document.getElementById('authLoginEmail').value, password: document.getElementById('authLoginPassword').value }
    : {
        name: document.getElementById('authSignupName').value,
        email: document.getElementById('authSignupEmail').value,
        password: document.getElementById('authSignupPassword').value,
      };

  try {
    const data = await api(login ? '/api/users/login' : '/api/users/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!login) authSignupForm.reset();
    finishLogin(data);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = defaultLabel;
  }
}

async function logout() {
  try {
    await api('/api/users/logout', { method: 'POST' });
  } catch {
    /* the local session is cleared regardless */
  }
  currentUser = null;
  clearUserToken();
  cart = [];
  localStorage.removeItem(CART_KEY);
  closeProfile();
  closeAuth();
  updateAccountUI();
  renderCart();
  showToast('You have been signed out.');
}

async function initUser() {
  if (!userToken) {
    currentUser = null;
    updateAccountUI();
    renderCart();
    return;
  }
  try {
    const data = await api('/api/users/session');
    const guest = cart;
    currentUser = data.user;
    cart = mergeCarts(data.cart, guest);
    localStorage.removeItem(CART_KEY);
    updateAccountUI();
    renderCart();
    if (guest.length) queueCartSync();
  } catch (error) {
    if (error.status === 401) {
      clearUserToken();
      currentUser = null;
    }
    updateAccountUI();
    renderCart();
  }
}

/* ---------- Checkout ---------- */

function sendWhatsAppOrder() {
  const entries = cartEntries();
  if (!entries.length) return;
  if (!canCheckout(currentUser)) {
    openProfile();
    showToast('Add your phone number and delivery address to finish.', true);
    return;
  }

  const lines = entries.map(({ dish, qty }) => `• ${dish.name} × ${qty} — ${money(dish.price * qty)}`);
  const subtotal = cartSubtotal(entries);
  const savings = entries.reduce((sum, { dish, qty }) => sum + Math.max(0, dish.mrp - dish.price) * qty, 0);
  const address = currentUser.address;
  const message = [
    "Hello KKM's Kitchen, I would like to place an order:",
    '',
    `Customer: ${currentUser.name}`,
    `Phone: ${currentUser.phone}`,
    `Delivery: ${[address.line1, address.line2, address.city, `${address.state} ${address.pincode}`].filter(Boolean).join(', ')}`,
    '',
    ...lines,
    '',
    `Subtotal: ${money(subtotal)}`,
    savings > 0 ? `You save: ${money(savings)}` : '',
    '',
    'Please confirm availability and delivery time. Thank you!',
  ].filter((line) => line !== '').join('\n');

  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank');
  showToast('Order summary opened in WhatsApp.');
}

/* ---------- Event wiring ---------- */

categoryBar.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  activeCategory = button.dataset.category;
  renderCategories();
  renderDishes();
});

searchInput.addEventListener('input', renderDishes);

grid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-dish]');
  if (!button) return;
  const id = button.dataset.dish;
  if (!dishes.some((item) => item.id === id)) return;
  const entry = cart.find((item) => item.id === id);
  if (entry) entry.qty = Math.min(entry.qty + 1, 20);
  else cart.push({ id, qty: 1 });
  persistCart();
  renderCart();
  toggleCart(true);
});

cartItems.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cart-id]');
  if (!button) return;
  changeQuantity(button.dataset.cartId, Number(button.dataset.qty));
});

cartAccount.addEventListener('click', (event) => {
  if (event.target.closest('[data-cart-auth]')) openAuth('login');
  if (event.target.closest('[data-cart-profile]')) openProfile();
});

cartButton.addEventListener('click', () => toggleCart(true));
cartClose.addEventListener('click', () => toggleCart(false));
cartBackdrop.addEventListener('click', () => toggleCart(false));

cartCheckout.addEventListener('click', () => {
  if (!cartEntries().length) return;
  if (!currentUser) {
    pendingCheckout = true;
    openAuth('login');
    return;
  }
  if (!canCheckout(currentUser)) {
    pendingCheckout = true;
    openProfile();
    showToast('Add your phone number and delivery address to finish.', true);
    return;
  }
  sendWhatsAppOrder();
});

accountButton.addEventListener('click', () => {
  if (currentUser) openProfile();
  else openAuth('login');
});

menuToggle.addEventListener('click', () => {
  if (mainNav.classList.contains('open')) closeNav();
  else openNav();
});
navClose.addEventListener('click', closeNav);
navBackdrop.addEventListener('click', closeNav);

document.querySelectorAll('[data-open-auth]').forEach((element) => {
  element.addEventListener('click', () => openAuth('login'));
});
document.querySelectorAll('[data-open-profile]').forEach((element) => {
  element.addEventListener('click', () => openProfile());
});

document.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => closeNav());
});

navCartButton.addEventListener('click', () => {
  closeNav();
  toggleCart(true);
});
navLogout.addEventListener('click', () => {
  closeNav();
  logout();
});

document.querySelectorAll('[data-close-auth]').forEach((element) => element.addEventListener('click', closeAuth));
document.querySelectorAll('[data-close-profile]').forEach((element) => element.addEventListener('click', closeProfile));

loginTab.addEventListener('click', () => setAuthTab('login'));
signupTab.addEventListener('click', () => setAuthTab('signup'));
authLoginForm.addEventListener('submit', (event) => submitAuth(event, 'login'));
authSignupForm.addEventListener('submit', (event) => submitAuth(event, 'signup'));

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  profileError.hidden = true;
  profileSaveBtn.disabled = true;
  profileSaveBtn.textContent = 'Saving...';
  try {
    const data = await api('/api/users/profile', {
      method: 'PUT',
      body: JSON.stringify({ name: profileNameInput.value, phone: profilePhone.value }),
    });
    currentUser = data.user;
    updateAccountUI();
    renderCart();
    showToast('Your details have been saved.');
  } catch (error) {
    profileError.textContent = error.message;
    profileError.hidden = false;
  } finally {
    profileSaveBtn.disabled = false;
    profileSaveBtn.textContent = 'Save details';
  }
});

addressForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  addressError.hidden = true;
  addressSaveBtn.disabled = true;
  addressSaveBtn.textContent = 'Saving...';
  try {
    const data = await api('/api/users/address', {
      method: 'PUT',
      body: JSON.stringify({
        label: addressLabel.value,
        line1: addressLine1.value,
        line2: addressLine2.value,
        city: addressCity.value,
        state: addressState.value,
        pincode: addressPincode.value,
      }),
    });
    currentUser = data.user;
    updateAccountUI();
    fillProfile();
    renderCart();
    pendingCheckout = false;
    showToast('Delivery address saved.');
  } catch (error) {
    addressError.textContent = error.message;
    addressError.hidden = false;
  } finally {
    addressSaveBtn.disabled = false;
    addressSaveBtn.textContent = hasAddress(currentUser) ? 'Update delivery address' : 'Save delivery address';
  }
});

profileLogout.addEventListener('click', logout);
profileCartButton.addEventListener('click', () => {
  closeProfile();
  toggleCart(true);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!authModal.hidden) closeAuth();
  else if (!profileModal.hidden) closeProfile();
  else if (!cartDrawer.hidden) toggleCart(false);
  else if (mainNav.classList.contains('open')) closeNav();
});

updateAccountUI();
renderCart();
loadMenu();
initUser();
