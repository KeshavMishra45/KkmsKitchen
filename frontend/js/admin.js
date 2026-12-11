const API_BASE_URL = ((window.KKM_CONFIG && window.KKM_CONFIG.API_BASE_URL) || 'http://localhost:5050').replace(/\/+$/, '');
const ADMIN_TOKEN_KEY = 'kkm-admin-token';

const loginScreen = document.getElementById('loginScreen');
const adminShell = document.getElementById('adminShell');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const loginBtn = document.getElementById('loginBtn');
const tableBody = document.getElementById('dishTableBody');
const tableEmpty = document.getElementById('tableEmpty');
const adminSearch = document.getElementById('adminSearch');
const dishModal = document.getElementById('dishModal');
const dishForm = document.getElementById('dishForm');
const dishFormError = document.getElementById('dishFormError');
const saveDishBtn = document.getElementById('saveDishBtn');
const deleteModal = document.getElementById('deleteModal');
const deleteMessage = document.getElementById('deleteMessage');
const discountPreview = document.getElementById('discountPreview');
const dishImageFile = document.getElementById('dishImageFile');
const dishImageName = document.getElementById('dishImageName');
const dishImagePreviewImg = document.getElementById('dishImagePreviewImg');
const dishImagePlaceholder = document.getElementById('dishImagePlaceholder');
const dishImageRemove = document.getElementById('dishImageRemove');
const toast = document.getElementById('toast');

let dishes = [];
let pendingDelete = null;
let pendingImageFile = null;
let previewObjectUrl = null;
let adminToken = localStorage.getItem(ADMIN_TOKEN_KEY) || '';
let toastTimer;

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const fallbackImage = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=70';
const uploadHint = 'JPG, PNG, WEBP or GIF up to 4 MB. Stored in MongoDB Atlas.';
const $ = (id) => document.getElementById(id);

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
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 2800);
}

function setAdminToken(token) {
  adminToken = token || '';
  if (adminToken) localStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function api(url, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
  const response = await fetch(`${API_BASE_URL}${url}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function handleExpiredSession(error) {
  if (error.status !== 401) return false;
  setAdminToken('');
  showLogin();
  showToast('Your admin session expired. Please sign in again.', true);
  return true;
}

function showDashboard(email) {
  loginScreen.hidden = true;
  adminShell.hidden = false;
  if (email) $('adminEmail').textContent = email;
  loadDishes();
}

function showLogin() {
  loginScreen.hidden = false;
  adminShell.hidden = true;
}

async function checkSession() {
  if (!adminToken) {
    showLogin();
    return;
  }
  try {
    const session = await api('/api/admin/session');
    showDashboard(session.email);
  } catch {
    setAdminToken('');
    showLogin();
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  loginBtn.disabled = true;
  loginBtn.textContent = 'Signing in...';
  try {
    const session = await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: $('loginEmail').value, password: $('loginPassword').value }),
    });
    setAdminToken(session.token);
    showDashboard(session.email);
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Sign in to dashboard';
  }
});

$('logoutBtn').addEventListener('click', async () => {
  try {
    await api('/api/admin/logout', { method: 'POST' });
  } catch {
    /* clear the local session regardless */
  }
  setAdminToken('');
  showLogin();
});

function renderStats() {
  const available = dishes.filter((dish) => dish.isAvailable);
  const offers = dishes.filter((dish) => dish.mrp > dish.price);
  const average = dishes.length ? Math.round(dishes.reduce((sum, dish) => sum + dish.price, 0) / dishes.length) : 0;
  $('totalDishes').textContent = dishes.length;
  $('availableDishes').textContent = available.length;
  $('activeOffers').textContent = offers.length;
  $('averagePrice').textContent = money(average);
  $('categorySuggestions').innerHTML = [...new Set(dishes.map((dish) => dish.category))]
    .map((category) => `<option value="${escapeHtml(category)}"></option>`)
    .join('');
}

function filteredDishes() {
  const query = adminSearch.value.trim().toLowerCase();
  return dishes.filter((dish) => `${dish.name} ${dish.category}`.toLowerCase().includes(query));
}

function renderTable() {
  const visible = filteredDishes();
  tableBody.innerHTML = visible.map((dish) => {
    const discount = dish.mrp > dish.price ? Math.round(((dish.mrp - dish.price) / dish.mrp) * 100) : 0;
    const name = escapeHtml(dish.name);
    return `<tr>
      <td><div class="dish-cell"><img src="${safeImageUrl(dish.image)}" alt="" onerror="this.src='${fallbackImage}'" /><div><strong>${name}</strong><small>${dish.isVeg ? 'Vegetarian' : 'Non-vegetarian'}${dish.isFeatured ? ' · Chef’s pick' : ''}</small></div></div></td>
      <td><span class="category-pill">${escapeHtml(dish.category)}</span></td>
      <td><span class="old-price">${money(dish.mrp)}</span></td>
      <td><span class="selling-price">${money(dish.price)}</span></td>
      <td>${discount ? `<span class="discount-tag">${discount}% off</span>` : '<span class="category-pill">No offer</span>'}</td>
      <td><button class="status-btn ${dish.isAvailable ? '' : 'unavailable'}" data-toggle="${escapeHtml(dish.id)}">${dish.isAvailable ? 'Available' : 'Hidden'}</button></td>
      <td><div class="row-actions"><button class="icon-action" data-edit="${escapeHtml(dish.id)}" title="Edit dish">✎</button><button class="icon-action delete" data-delete="${escapeHtml(dish.id)}" title="Delete dish">⌫</button></div></td>
    </tr>`;
  }).join('');
  tableEmpty.hidden = visible.length > 0;
}

async function loadDishes() {
  try {
    dishes = await api('/api/dishes/admin/all');
    renderStats();
    renderTable();
  } catch (error) {
    if (!handleExpiredSession(error)) showToast(error.message, true);
  }
}

adminSearch.addEventListener('input', renderTable);

/* ---------- Dish image upload ---------- */

function releasePreviewUrl() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function showImagePreview(src, objectUrl = false) {
  releasePreviewUrl();
  if (objectUrl) previewObjectUrl = src;
  dishImagePreviewImg.hidden = false;
  dishImagePreviewImg.src = src;
  dishImagePlaceholder.hidden = true;
  dishImageRemove.disabled = false;
}

function clearImagePreview() {
  releasePreviewUrl();
  dishImagePreviewImg.hidden = true;
  dishImagePreviewImg.removeAttribute('src');
  dishImagePlaceholder.hidden = false;
  dishImageRemove.disabled = true;
}

dishImagePreviewImg.addEventListener('error', () => {
  dishImagePreviewImg.hidden = true;
  dishImagePlaceholder.hidden = false;
});

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Unable to read that image.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That file could not be read as an image.'));
    image.src = src;
  });
}

async function prepareImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG, WEBP or GIF).');
  if (file.size > 4 * 1024 * 1024) throw new Error('Please choose an image under 4 MB.');
  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImageElement(dataUrl);
  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Unable to optimise that image.');
  const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'dish';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}

dishImageFile.addEventListener('change', async () => {
  const file = dishImageFile.files?.[0];
  if (!file) return;
  dishFormError.hidden = true;
  dishImageName.textContent = 'Preparing image...';
  try {
    const prepared = await prepareImage(file);
    pendingImageFile = prepared;
    $('dishImage').value = '';
    showImagePreview(URL.createObjectURL(prepared), true);
    dishImageName.textContent = `${file.name} ready to upload`;
  } catch (error) {
    pendingImageFile = null;
    dishImageFile.value = '';
    dishImageName.textContent = uploadHint;
    dishFormError.textContent = error.message;
    dishFormError.hidden = false;
  }
});

$('dishImage').addEventListener('input', () => {
  const url = $('dishImage').value.trim();
  if (url) {
    pendingImageFile = null;
    dishImageFile.value = '';
    showImagePreview(url);
    dishImageName.textContent = 'Using the image URL below.';
  } else if (!pendingImageFile) {
    clearImagePreview();
    dishImageName.textContent = uploadHint;
  }
});

dishImageRemove.addEventListener('click', () => {
  pendingImageFile = null;
  dishImageFile.value = '';
  $('dishImage').value = '';
  clearImagePreview();
  dishImageName.textContent = uploadHint;
});

async function uploadDishImage(file) {
  const formData = new FormData();
  formData.append('image', file);
  const result = await api('/api/uploads', { method: 'POST', body: formData });
  return result.url;
}

/* ---------- Dish editor ---------- */

function openDishModal(dish = null) {
  dishForm.reset();
  dishFormError.hidden = true;
  pendingImageFile = null;
  dishImageFile.value = '';
  dishImageName.textContent = uploadHint;
  $('dishId').value = dish?.id || '';
  $('modalTitle').textContent = dish ? 'Edit dish' : 'Add new dish';
  $('saveDishBtn').textContent = dish ? 'Save changes' : 'Add to menu';
  $('dishName').value = dish?.name || '';
  $('dishCategory').value = dish?.category || '';
  $('dishImage').value = dish?.image || '';
  $('dishDescription').value = dish?.description || '';
  $('dishMrp').value = dish?.mrp ?? '';
  $('dishPrice').value = dish?.price ?? '';
  $('dishVeg').checked = dish?.isVeg !== false;
  $('dishAvailable').checked = dish?.isAvailable !== false;
  $('dishFeatured').checked = dish?.isFeatured === true;
  if (dish?.image) showImagePreview(dish.image);
  else clearImagePreview();
  updateDiscountPreview();
  dishModal.hidden = false;
  setTimeout(() => $('dishName').focus(), 50);
}

function closeDishModal() {
  dishModal.hidden = true;
  pendingImageFile = null;
  releasePreviewUrl();
}

$('openAddDish').addEventListener('click', () => openDishModal());
$('addDishNav').addEventListener('click', (event) => { event.preventDefault(); openDishModal(); });
document.querySelectorAll('[data-close-modal]').forEach((element) => element.addEventListener('click', closeDishModal));

function updateDiscountPreview() {
  const mrp = Number($('dishMrp').value);
  const price = Number($('dishPrice').value);
  if (mrp > 0 && price >= 0 && price <= mrp) {
    const percent = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
    discountPreview.className = 'discount-preview full';
    discountPreview.innerHTML = percent
      ? `<span>${money(mrp)} <s style="color:#b44b2d">showcase</s> → ${money(price)} selling</span><strong>${percent}% OFF · Save ${money(mrp - price)}</strong>`
      : `<span>${money(price)} selling price</span><strong>No discount</strong>`;
  } else {
    discountPreview.className = 'discount-preview invalid full';
    discountPreview.innerHTML = '<span>Discount preview</span><strong>Selling price must not exceed showcase price</strong>';
  }
}

$('dishMrp').addEventListener('input', updateDiscountPreview);
$('dishPrice').addEventListener('input', updateDiscountPreview);

dishForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  dishFormError.hidden = true;
  const id = $('dishId').value;
  saveDishBtn.disabled = true;
  try {
    let imageUrl = $('dishImage').value.trim();
    if (pendingImageFile) {
      saveDishBtn.textContent = 'Uploading photo...';
      imageUrl = await uploadDishImage(pendingImageFile);
      $('dishImage').value = imageUrl;
      pendingImageFile = null;
    }
    const payload = {
      name: $('dishName').value,
      category: $('dishCategory').value,
      image: imageUrl,
      description: $('dishDescription').value,
      mrp: Number($('dishMrp').value),
      price: Number($('dishPrice').value),
      isVeg: $('dishVeg').checked,
      isAvailable: $('dishAvailable').checked,
      isFeatured: $('dishFeatured').checked,
    };
    saveDishBtn.textContent = 'Saving...';
    await api(id ? `/api/dishes/${id}` : '/api/dishes', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    closeDishModal();
    await loadDishes();
    showToast(id ? 'Dish updated successfully.' : 'New dish added to the menu.');
  } catch (error) {
    if (!handleExpiredSession(error)) {
      dishFormError.textContent = error.message;
      dishFormError.hidden = false;
    }
  } finally {
    saveDishBtn.disabled = false;
    saveDishBtn.textContent = id ? 'Save changes' : 'Add to menu';
  }
});

tableBody.addEventListener('click', async (event) => {
  const edit = event.target.closest('[data-edit]');
  const remove = event.target.closest('[data-delete]');
  const toggle = event.target.closest('[data-toggle]');
  if (edit) openDishModal(dishes.find((dish) => dish.id === edit.dataset.edit));
  if (remove) {
    pendingDelete = dishes.find((dish) => dish.id === remove.dataset.delete);
    deleteMessage.textContent = `“${pendingDelete.name}” will be permanently removed from your menu.`;
    deleteModal.hidden = false;
  }
  if (toggle) {
    const dish = dishes.find((item) => item.id === toggle.dataset.toggle);
    try {
      await api(`/api/dishes/${dish.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...dish, isAvailable: !dish.isAvailable }),
      });
      await loadDishes();
      showToast(`${dish.name} is now ${dish.isAvailable ? 'hidden' : 'available'}.`);
    } catch (error) {
      if (!handleExpiredSession(error)) showToast(error.message, true);
    }
  }
});

function closeDelete() { deleteModal.hidden = true; pendingDelete = null; }
document.querySelectorAll('[data-close-delete]').forEach((element) => element.addEventListener('click', closeDelete));
$('confirmDelete').addEventListener('click', async () => {
  if (!pendingDelete) return;
  try {
    await api(`/api/dishes/${pendingDelete.id}`, { method: 'DELETE' });
    closeDelete();
    await loadDishes();
    showToast('Dish deleted.');
  } catch (error) {
    if (!handleExpiredSession(error)) showToast(error.message, true);
  }
});

$('adminMenuToggle').addEventListener('click', () => document.querySelector('.sidebar').classList.toggle('open'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDishModal();
    closeDelete();
    document.querySelector('.sidebar').classList.remove('open');
  }
});

checkSession();

