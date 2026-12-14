const ORDER_STATUSES = ['Pendiente', 'En impresión', 'Enviado', 'Entregado'];

let productsCache = [];

function formatPEN(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return 'S/ 0.00';
    return `S/ ${num.toFixed(2)}`;
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showAlert(message, type = 'error') {
    const alertBox = document.getElementById('admin-alert');
    if (!alertBox) return;

    const styles = type === 'success'
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-red-50 text-red-700 border-red-200';

    alertBox.className = `mb-4 px-4 py-3 rounded-lg text-sm font-medium border ${styles}`;
    alertBox.textContent = message;
    alertBox.classList.remove('hidden');
}

function clearAlert() {
    const alertBox = document.getElementById('admin-alert');
    if (alertBox) alertBox.classList.add('hidden');
}

async function apiFetch(url, options = {}) {
    const response = await fetch(url, options);

    if (response.status === 401 || response.status === 403) {
        window.location.href = '/login';
        throw new Error('Sesión expirada o sin permisos.');
    }

    let data = null;
    try {
        data = await response.json();
    } catch (_) {
        data = null;
    }

    if (!response.ok) {
        const msg = (data && data.error) ? data.error : `Error HTTP ${response.status}`;
        throw new Error(msg);
    }

    return data;
}

// --- LÓGICA DE PEDIDOS ---
async function loadOrders() {
    try {
        const orders = await apiFetch('/api/orders');
        const tbody = document.getElementById('orders-table');

        if (!orders || orders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-gray-500">No hay pedidos aún</td></tr>';
            return;
        }

        tbody.innerHTML = orders.map((o) => {
            let items = [];
            try {
                items = JSON.parse(o.items);
            } catch (_) {
                items = [];
            }

            const itemsHtml = items.map((i) => {
                const qty = Number(i.qty) || 0;
                const unitPrice = Number(i.precio);
                const subtotalText = Number.isFinite(unitPrice)
                    ? ` · ${formatPEN(unitPrice * qty)}`
                    : '';
                return `<div>${escapeHtml(i.nombre)} <span class="text-gray-400">(x${qty}${escapeHtml(subtotalText)})</span></div>`;
            }).join('');

            const optionsHtml = ORDER_STATUSES.map((status) => {
                const selected = o.status === status ? 'selected' : '';
                return `<option value="${escapeHtml(status)}" ${selected}>${escapeHtml(status)}</option>`;
            }).join('');

            return `
            <tr>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">#${Number(o.id)}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${escapeHtml(o.client_email)}</td>
                <td class="px-6 py-4 text-sm text-gray-600">${itemsHtml || '<span class="text-gray-400">Sin detalle</span>'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-800">${formatPEN(o.total)}</td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <select data-order-id="${Number(o.id)}" class="order-status-select border rounded p-1 text-sm">
                        ${optionsHtml}
                    </select>
                </td>
            </tr>`;
        }).join('');
    } catch (err) {
        showAlert(err.message || 'No se pudieron cargar los pedidos.');
    }
}

async function updateStatus(id, status) {
    clearAlert();
    try {
        await apiFetch(`/api/orders/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        showAlert(`Estado del pedido #${id} actualizado a "${status}".`, 'success');
        await loadOrders();
    } catch (err) {
        showAlert(err.message || 'Error al actualizar el estado del pedido.');
        await loadOrders();
    }
}

// --- LÓGICA DE PRODUCTOS ---
function updateImagePreview(src) {
    const preview = document.getElementById('p-img-preview');
    if (!preview) return;

    const cleanSrc = String(src || '').trim();
    if (!cleanSrc) {
        preview.src = '';
        preview.classList.add('hidden');
        return;
    }

    preview.src = cleanSrc;
    preview.classList.remove('hidden');
}

function resetProductForm() {
    const form = document.getElementById('product-form');
    if (form) form.reset();

    document.getElementById('p-id').value = '';
    document.getElementById('product-form-title').textContent = 'Añadir Nuevo Producto';
    document.getElementById('product-submit-btn').textContent = 'Guardar Producto';
    document.getElementById('product-cancel-btn').classList.add('hidden');
    document.getElementById('upload-status').textContent = 'JPG, PNG o WebP (máx. 5 MB)';
    updateImagePreview('');
}

function startEditProduct(id) {
    const product = productsCache.find((p) => Number(p.id) === Number(id));
    if (!product) return;

    clearAlert();
    document.getElementById('p-id').value = product.id;
    document.getElementById('p-nombre').value = product.nombre || '';
    document.getElementById('p-precio').value = product.precio ?? '';
    document.getElementById('p-oldPrice').value = product.oldPrice ?? '';
    document.getElementById('p-badge').value = product.badge || '';
    document.getElementById('p-img').value = product.img || '';
    document.getElementById('p-desc').value = product.descripcion || '';

    document.getElementById('product-form-title').textContent = `Editar Producto #${product.id}`;
    document.getElementById('product-submit-btn').textContent = 'Actualizar Producto';
    document.getElementById('product-cancel-btn').classList.remove('hidden');
    updateImagePreview(product.img);

    document.getElementById('product-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function loadProducts() {
    try {
        const products = await apiFetch('/api/products');
        productsCache = Array.isArray(products) ? products : [];
        const tbody = document.getElementById('products-table');

        if (productsCache.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-gray-500">No hay productos en la base de datos. Añade el primero arriba.</td></tr>';
            return;
        }

        tbody.innerHTML = productsCache.map((p) => {
            const oldPriceHtml = p.oldPrice
                ? `<span class="text-xs text-gray-400 line-through block">${formatPEN(p.oldPrice)}</span>`
                : '';
            const badgeHtml = p.badge
                ? `<span class="inline-block ml-2 bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 rounded">${escapeHtml(p.badge)}</span>`
                : '';

            return `
            <tr>
                <td class="px-6 py-4">
                    <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.nombre)}" class="w-12 h-12 rounded object-cover border border-gray-200">
                </td>
                <td class="px-6 py-4 text-sm">
                    <div class="font-bold text-gray-800">${escapeHtml(p.nombre)}${badgeHtml}</div>
                    <div class="text-xs text-gray-500 line-clamp-1 max-w-md">${escapeHtml(p.descripcion)}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm">
                    ${oldPriceHtml}
                    <span class="font-bold text-gray-800">${formatPEN(p.precio)}</span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                    <button type="button" data-action="edit" data-id="${Number(p.id)}" class="bg-indigo-100 text-indigo-700 px-3 py-1 rounded hover:bg-indigo-200 font-bold transition">Editar</button>
                    <button type="button" data-action="delete" data-id="${Number(p.id)}" class="bg-red-100 text-red-600 px-3 py-1 rounded hover:bg-red-200 font-bold transition">Eliminar</button>
                </td>
            </tr>`;
        }).join('');
    } catch (err) {
        showAlert(err.message || 'No se pudieron cargar los productos.');
    }
}

async function handleImageUpload(file) {
    if (!file) return;

    const statusEl = document.getElementById('upload-status');
    statusEl.textContent = 'Subiendo imagen a Cloudinary...';
    clearAlert();

    const formData = new FormData();
    formData.append('image', file);

    try {
        const result = await apiFetch('/api/upload', {
            method: 'POST',
            body: formData
        });
        document.getElementById('p-img').value = result.url;
        updateImagePreview(result.url);
        statusEl.textContent = 'Imagen subida a Cloudinary correctamente.';
        showAlert('Imagen subida a Cloudinary (lumina3d/productos).', 'success');
    } catch (err) {
        statusEl.textContent = 'Error al subir la imagen.';
        showAlert(err.message || 'No se pudo subir la imagen a Cloudinary.');
    }
}

async function deleteProduct(id) {
    if (!confirm('¿Seguro que quieres eliminar este producto? Esta acción no se puede deshacer.')) {
        return;
    }

    clearAlert();
    try {
        await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
        if (Number(document.getElementById('p-id').value) === Number(id)) {
            resetProductForm();
        }
        showAlert('Producto eliminado correctamente.', 'success');
        await loadProducts();
    } catch (err) {
        showAlert(err.message || 'No se pudo eliminar el producto.');
    }
}

// --- EVENTOS DEL FORMULARIO Y TABLAS ---
document.getElementById('p-img-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleImageUpload(file);
});

document.getElementById('p-img').addEventListener('input', (e) => {
    updateImagePreview(e.target.value);
});

document.getElementById('product-cancel-btn').addEventListener('click', () => {
    clearAlert();
    resetProductForm();
});

document.getElementById('product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const editingId = document.getElementById('p-id').value.trim();
    const oldPriceInput = document.getElementById('p-oldPrice').value.trim();
    const badgeInput = document.getElementById('p-badge').value.trim();

    const payload = {
        nombre: document.getElementById('p-nombre').value.trim(),
        precio: parseFloat(document.getElementById('p-precio').value),
        oldPrice: oldPriceInput ? parseFloat(oldPriceInput) : null,
        descripcion: document.getElementById('p-desc').value.trim(),
        img: document.getElementById('p-img').value.trim(),
        badge: badgeInput || null
    };

    const url = editingId ? `/api/products/${editingId}` : '/api/products';
    const method = editingId ? 'PUT' : 'POST';

    try {
        await apiFetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        resetProductForm();
        showAlert(editingId ? 'Producto actualizado correctamente.' : 'Producto creado correctamente.', 'success');
        await loadProducts();
    } catch (err) {
        showAlert(err.message || 'Error al guardar el producto.');
    }
});

document.getElementById('products-table').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;

    const id = Number(button.dataset.id);
    if (button.dataset.action === 'edit') {
        startEditProduct(id);
    } else if (button.dataset.action === 'delete') {
        deleteProduct(id);
    }
});

document.getElementById('orders-table').addEventListener('change', (e) => {
    const select = e.target.closest('select.order-status-select');
    if (!select) return;
    updateStatus(Number(select.dataset.orderId), select.value);
});

// --- NAVEGACIÓN Y LOGOUT ---
function switchTab(tab) {
    clearAlert();
    if (tab === 'orders') {
        document.getElementById('section-orders').classList.remove('hidden');
        document.getElementById('section-products').classList.add('hidden');
        document.getElementById('tab-orders').className = 'px-4 py-2 text-indigo-600 border-b-2 border-indigo-600 font-bold';
        document.getElementById('tab-products').className = 'px-4 py-2 text-gray-500 hover:text-indigo-600 font-bold transition';
        loadOrders();
    } else {
        document.getElementById('section-orders').classList.add('hidden');
        document.getElementById('section-products').classList.remove('hidden');
        document.getElementById('tab-products').className = 'px-4 py-2 text-indigo-600 border-b-2 border-indigo-600 font-bold';
        document.getElementById('tab-orders').className = 'px-4 py-2 text-gray-500 hover:text-indigo-600 font-bold transition';
        loadProducts();
    }
}

async function logout() {
    try {
        await fetch('/api/logout', { method: 'POST' });
    } finally {
        window.location.href = '/login';
    }
}

document.getElementById('tab-orders').addEventListener('click', () => switchTab('orders'));
document.getElementById('tab-products').addEventListener('click', () => switchTab('products'));
document.getElementById('logout-btn').addEventListener('click', logout);

// Iniciar cargando los pedidos por defecto
loadOrders();
