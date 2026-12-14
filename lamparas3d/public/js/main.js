const WHATSAPP_NUMBER = '51991227980';

const FALLBACK_PRODUCTS = [
    {
        id: 1,
        nombre: 'Luna Lumina',
        precio: 139.00,
        oldPrice: 240.00,
        badge: 'Edición Limitada',
        descripcion: 'Lámpara de mesa con diseño lunar en 3D, ideal para crear un ambiente relajante en tu hogar.',
        img: 'img/productos/Lamp_001_Luna/Lamp_Luna_Mediano_15.webp'
    },
    {
        id: 2,
        nombre: 'Tubo Cocos',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Top ventas',
        descripcion: 'Lámpara tubular con patrones inspirados en cocos, ideal para espacios tropicales.',
        img: 'img/productos/Lamp_002_Tubular_Cocos/Lamp_Tubular_Cocos_15.webp'
    },
    {
        id: 3,
        nombre: 'Rayas Elegantes',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara cuadrada con diseño rayado y torcido, perfecta para espacios modernos.',
        img: 'img/productos/Lamp_003_Cuadrada_Rayada_Torcida/Lamp_Tubular_Rayada_Torcida_15.webp'
    },
    {
        id: 4,
        nombre: 'Tubo Tornillo',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con diseño rayado y efecto tornillo, ideal para espacios industriales.',
        img: 'img/productos/Lamp_004_Tubular_Rayada_Tornillo/Lamp_Tubular_Rayada_Tornillo_15.webp'
    },
    {
        id: 5,
        nombre: 'Tubo Aleatorio',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con patrones aleatorios, ideal para espacios creativos.',
        img: 'img/productos/Lamp_005_Tubular_Aleatorio/Lamp_Tubular_Aleatorio_15a.webp'
    },
    {
        id: 6,
        nombre: 'Tubo Rayas Torcidas',
        precio: 89.00,
        oldPrice: 150.00,
        badge: 'Oferta',
        descripcion: 'Lámpara tubular con diseño rayado y torcido, ideal para espacios modernos.',
        img: 'img/productos/Lamp_006_Tubular_Rayada_Torcida/Lamp_Rayada_Torcida_15.webp'
    },
    {
        id: 7,
        nombre: 'Canasta Lumina',
        precio: 109.00,
        oldPrice: 190.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara de mesa con diseño de canasta, ideal para espacios acogedores.',
        img: 'img/productos/Lamp_010_Canasta/Lamp_Canasta_A_15.webp'
    },
    {
        id: 8,
        nombre: 'Huevo Lumina',
        precio: 109.00,
        oldPrice: 220.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara con diseño de huevo y patrones aleatorios, ideal para espacios creativos.',
        img: 'img/productos/Lamp_011_Huevo_Aleatorio/Lamp_Huevo_Aleatorio_15.webp'
    },
    {
        id: 9,
        nombre: 'Rostro Lumina',
        precio: 149.00,
        oldPrice: 220.00,
        badge: 'Nuevo',
        descripcion: 'Lámpara con diseño de rostro fragmentado, ideal para espacios artísticos.',
        img: 'img/productos/Lamp_020_Rostro_Fragmentado/lamp_Rostro_Fragmentado_15.webp'
    }
];

let lamparas = [];
let cart = [];
let activeFilter = 'all';
let searchQuery = '';

try {
    const saved = JSON.parse(localStorage.getItem('cart') || '[]');
    if (Array.isArray(saved)) {
        cart = saved.filter((item) => item && Number(item.id) > 0 && Number(item.qty) > 0);
    }
} catch (_) {
    cart = [];
}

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

function sanitizeImageSrc(src) {
    const value = String(src || '').trim();
    if (/^(https?:\/\/|img\/|\/img\/)/i.test(value)) {
        return value;
    }
    return 'img/productos/Lamp_001_Luna/Lamp_Luna_Mediano_15.webp';
}

function showCatalogStatus(message) {
    const statusEl = document.getElementById('catalog-status');
    if (!statusEl) return;
    if (!message) {
        statusEl.classList.add('hidden');
        statusEl.textContent = '';
        return;
    }
    statusEl.textContent = message;
    statusEl.classList.remove('hidden');
}

function showCartFeedback(message, isError = false) {
    const feedback = document.getElementById('cart-feedback');
    if (!feedback) return;
    if (!message) {
        feedback.classList.add('hidden');
        feedback.textContent = '';
        return;
    }
    feedback.className = isError
        ? 'text-xs text-center font-medium text-red-600'
        : 'text-xs text-center font-medium text-emerald-700';
    feedback.textContent = message;
    feedback.classList.remove('hidden');
}

function matchesFilter(product, filter) {
    const text = `${product.nombre || ''} ${product.descripcion || ''} ${product.badge || ''}`.toLowerCase();
    if (filter === 'all') return true;
    if (filter === 'oferta') {
        return text.includes('oferta') || Boolean(product.oldPrice && Number(product.oldPrice) > Number(product.precio));
    }
    if (filter === 'nuevo') {
        return text.includes('nuevo');
    }
    if (filter === 'tubular') {
        return text.includes('tubo') || text.includes('tubular') || text.includes('rayas');
    }
    if (filter === 'mesa') {
        return text.includes('luna') || text.includes('canasta') || text.includes('huevo') || text.includes('rostro') || text.includes('mesa');
    }
    return true;
}

function getFilteredProducts() {
    const query = searchQuery.trim().toLowerCase();
    return lamparas.filter((product) => {
        if (!matchesFilter(product, activeFilter)) return false;
        if (!query) return true;
        const searchable = `${product.nombre || ''} ${product.descripcion || ''} ${product.badge || ''}`.toLowerCase();
        return searchable.includes(query);
    });
}

function updateFilterButtons() {
    document.querySelectorAll('#catalog-filters .filter-btn').forEach((btn) => {
        const isActive = btn.dataset.filter === activeFilter;
        btn.className = isActive
            ? 'filter-btn px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white transition'
            : 'filter-btn px-4 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:border-indigo-400 transition';
    });
}

function setCatalogFilter(filter, shouldScroll = false) {
    activeFilter = filter || 'all';
    updateFilterButtons();
    renderCatalog();
    if (shouldScroll) {
        const section = document.getElementById('productos');
        if (section) section.scrollIntoView({ behavior: 'smooth' });
    }
}

async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        if (!Array.isArray(data) || data.length === 0) {
            lamparas = FALLBACK_PRODUCTS;
        } else {
            lamparas = data;
        }
        showCatalogStatus('');
    } catch (error) {
        console.error('Error al cargar productos:', error);
        lamparas = FALLBACK_PRODUCTS;
        showCatalogStatus('Mostrando catálogo de respaldo mientras se restablece la conexión con el servidor.');
    }

    renderCatalog();
}

function renderCatalog() {
    const grid = document.getElementById('catalog-grid');
    if (!grid) return;

    const filtered = getFilteredProducts();

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full text-center py-12 bg-slate-50 rounded-2xl border border-slate-200">
                <p class="text-slate-600 font-medium mb-3">No encontramos lámparas con ese filtro o búsqueda.</p>
                <button type="button" id="reset-catalog-btn" class="bg-indigo-600 text-white px-5 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition">Mostrar todo el catálogo</button>
            </div>
        `;
        const resetBtn = document.getElementById('reset-catalog-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                searchQuery = '';
                const searchInput = document.getElementById('catalog-search');
                if (searchInput) searchInput.value = '';
                setCatalogFilter('all');
            });
        }
        return;
    }

    grid.innerHTML = filtered.map((l) => {
        const safeImg = escapeHtml(sanitizeImageSrc(l.img));
        const safeName = escapeHtml(l.nombre);
        const safeDesc = escapeHtml(l.descripcion);
        const safeBadge = l.badge ? `<span class="absolute top-4 left-4 z-10 bg-indigo-600 text-white text-xs font-bold px-2.5 py-1 rounded-md shadow-md">${escapeHtml(l.badge)}</span>` : '';
        const oldPriceHtml = l.oldPrice
            ? `<span class="text-sm text-slate-400 line-through block">${formatPEN(l.oldPrice)}</span>`
            : '';

        return `
        <div class="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden group hover:shadow-2xl transition duration-300 relative flex flex-col">
            ${safeBadge}
            <div class="relative overflow-hidden h-64 bg-slate-100">
                <img src="${safeImg}" alt="${safeName}" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" loading="lazy">
                <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <button type="button" data-action="add" data-id="${Number(l.id)}" class="bg-white text-slate-900 px-6 py-3 rounded-full font-bold shadow-lg hover:bg-indigo-600 hover:text-white transition transform translate-y-4 group-hover:translate-y-0">Añadir al carrito</button>
                </div>
            </div>
            <div class="p-6 flex-1 flex flex-col justify-between">
                <div>
                    <h3 class="text-lg font-bold text-slate-900">${safeName}</h3>
                    <p class="mt-1 text-slate-500 text-sm line-clamp-2">${safeDesc}</p>
                </div>
                <div class="mt-4 flex items-end justify-between">
                    <div>
                        ${oldPriceHtml}
                        <span class="text-2xl font-extrabold text-slate-900">${formatPEN(l.precio)}</span>
                    </div>
                    <button type="button" data-action="details" data-id="${Number(l.id)}" class="text-sm font-semibold text-indigo-600 hover:text-indigo-800">Ver detalles</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function openModal(id) {
    const l = lamparas.find((x) => Number(x.id) === Number(id));
    const modal = document.getElementById('modal');
    const modalImg = document.getElementById('modal-img');
    if (!l || !modal || !modalImg) return;

    modalImg.src = sanitizeImageSrc(l.img);
    modalImg.alt = l.nombre || 'Lámpara Lumina3D';
    document.getElementById('modal-title').textContent = l.nombre || '';
    document.getElementById('modal-desc').textContent = l.descripcion || '';
    document.getElementById('modal-price').textContent = formatPEN(l.precio);

    const oldPriceEl = document.getElementById('modal-old-price');
    if (oldPriceEl) {
        if (l.oldPrice) {
            oldPriceEl.textContent = formatPEN(l.oldPrice);
            oldPriceEl.classList.remove('hidden');
        } else {
            oldPriceEl.textContent = '';
            oldPriceEl.classList.add('hidden');
        }
    }

    const badgeEl = document.getElementById('modal-badge');
    if (badgeEl) {
        if (l.badge) {
            badgeEl.textContent = l.badge;
            badgeEl.classList.remove('hidden');
        } else {
            badgeEl.textContent = '';
            badgeEl.classList.add('hidden');
        }
    }

    document.getElementById('modal-add-btn').onclick = () => {
        addToCart(l.id);
        closeModal();
        openCartDrawer();
    };
    modal.classList.remove('hidden');
}

function closeModal() {
    const modal = document.getElementById('modal');
    if (modal) modal.classList.add('hidden');
}

function openCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer) drawer.classList.remove('translate-x-full');
}

function closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer) drawer.classList.add('translate-x-full');
}

function addToCart(id) {
    const producto = lamparas.find((x) => Number(x.id) === Number(id));
    if (!producto) return;

    const item = cart.find((x) => Number(x.id) === Number(id));
    if (item) {
        item.qty += 1;
    } else {
        cart.push({
            id: Number(producto.id),
            nombre: producto.nombre,
            precio: Number(producto.precio),
            img: sanitizeImageSrc(producto.img),
            qty: 1
        });
    }
    showCartFeedback('');
    updateCart();
}

function changeCartQty(id, delta) {
    const index = cart.findIndex((x) => Number(x.id) === Number(id));
    if (index === -1) return;

    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
        cart.splice(index, 1);
    }
    updateCart();
}

function removeFromCart(id) {
    cart = cart.filter((x) => Number(x.id) !== Number(id));
    updateCart();
}

function updateCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    const cartCount = document.getElementById('cart-count');
    const itemsDiv = document.getElementById('cart-items');
    const cartTotal = document.getElementById('cart-total');

    if (!cartCount || !itemsDiv || !cartTotal) return;

    const count = cart.reduce((acc, curr) => acc + Number(curr.qty || 0), 0);
    cartCount.textContent = count;

    if (cart.length === 0) {
        itemsDiv.innerHTML = '<p class="text-sm text-slate-500 text-center py-8">Tu carrito está vacío. Elige tu lámpara favorita del catálogo.</p>';
        cartTotal.textContent = formatPEN(0);
        return;
    }

    let total = 0;
    itemsDiv.innerHTML = cart.map((c) => {
        const qty = Number(c.qty) || 1;
        const price = Number(c.precio) || 0;
        const subtotal = price * qty;
        total += subtotal;

        return `
        <div class="flex justify-between items-start gap-3 border-b border-slate-100 pb-4">
            <div class="flex items-start gap-3">
                <img src="${escapeHtml(sanitizeImageSrc(c.img))}" alt="${escapeHtml(c.nombre)}" class="w-14 h-14 rounded-lg object-cover bg-slate-100">
                <div>
                    <p class="font-bold text-sm text-slate-800">${escapeHtml(c.nombre)}</p>
                    <p class="text-xs text-slate-500">${formatPEN(price)} c/u</p>
                    <div class="mt-2 inline-flex items-center gap-2 bg-slate-100 rounded-lg px-2 py-1">
                        <button type="button" data-cart-action="dec" data-id="${Number(c.id)}" aria-label="Disminuir cantidad" class="w-5 h-5 flex items-center justify-center text-slate-700 font-bold hover:text-indigo-600">-</button>
                        <span class="text-xs font-bold text-slate-800 min-w-[16px] text-center">${qty}</span>
                        <button type="button" data-cart-action="inc" data-id="${Number(c.id)}" aria-label="Aumentar cantidad" class="w-5 h-5 flex items-center justify-center text-slate-700 font-bold hover:text-indigo-600">+</button>
                    </div>
                </div>
            </div>
            <div class="text-right">
                <p class="font-bold text-sm text-slate-800">${formatPEN(subtotal)}</p>
                <button type="button" data-cart-action="remove" data-id="${Number(c.id)}" class="mt-2 text-xs text-red-500 hover:text-red-700 font-medium">Quitar</button>
            </div>
        </div>`;
    }).join('');

    cartTotal.textContent = formatPEN(total);
}

function checkoutWhatsApp() {
    if (cart.length === 0) {
        showCartFeedback('Tu carrito está vacío.', true);
        return;
    }

    const lines = ['Hola Lumina3D, quiero pedir las siguientes lámparas:'];
    let total = 0;

    cart.forEach((c) => {
        const subtotal = Number(c.precio) * Number(c.qty);
        total += subtotal;
        lines.push(`- ${c.nombre} (x${c.qty}) - ${formatPEN(subtotal)}`);
    });

    lines.push('');
    lines.push(`*Total: ${formatPEN(total)}*`);
    lines.push('Pago preferido: Yape / Plin · Envío en Perú (30 días de garantía).');

    const msg = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, '_blank', 'noopener');
}

async function sendOrderToAdmin() {
    if (cart.length === 0) {
        showCartFeedback('Tu carrito está vacío.', true);
        return;
    }

    const emailInput = document.getElementById('checkout-email');
    const email = (emailInput && emailInput.value.trim()) ? emailInput.value.trim() : 'Invitado';

    try {
        const res = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email,
                items: cart.map((c) => ({ id: Number(c.id), qty: Number(c.qty) }))
            })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showCartFeedback(data.error || 'No se pudo registrar el pedido.', true);
            return;
        }

        cart = [];
        if (emailInput) emailInput.value = '';
        updateCart();
        showCartFeedback(`✅ Pedido #${data.id} registrado por ${formatPEN(data.total)}. Coordina tu Yape/Plin por WhatsApp.`);
    } catch (error) {
        showCartFeedback('❌ Error de conexión al registrar el pedido.', true);
    }
}

// --- EVENTOS UI ---
const btnCart = document.getElementById('cart-btn');
if (btnCart) btnCart.addEventListener('click', openCartDrawer);

const btnCloseCart = document.getElementById('close-cart');
if (btnCloseCart) btnCloseCart.addEventListener('click', closeCartDrawer);

const btnCloseModal = document.getElementById('close-modal');
if (btnCloseModal) btnCloseModal.addEventListener('click', closeModal);

const modalContainer = document.getElementById('modal');
if (modalContainer) {
    modalContainer.addEventListener('click', (e) => {
        if (e.target.id === 'modal') closeModal();
    });
}

const catalogGrid = document.getElementById('catalog-grid');
if (catalogGrid) {
    catalogGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        if (btn.dataset.action === 'add') {
            addToCart(id);
            openCartDrawer();
        } else if (btn.dataset.action === 'details') {
            openModal(id);
        }
    });
}

const cartItemsContainer = document.getElementById('cart-items');
if (cartItemsContainer) {
    cartItemsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-cart-action]');
        if (!btn) return;
        const id = Number(btn.dataset.id);
        const action = btn.dataset.cartAction;
        if (action === 'inc') changeCartQty(id, 1);
        else if (action === 'dec') changeCartQty(id, -1);
        else if (action === 'remove') removeFromCart(id);
    });
}

const catalogFilters = document.getElementById('catalog-filters');
if (catalogFilters) {
    catalogFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-filter]');
        if (!btn) return;
        setCatalogFilter(btn.dataset.filter);
    });
}

const catalogSearchInput = document.getElementById('catalog-search');
if (catalogSearchInput) {
    catalogSearchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderCatalog();
    });
}

const searchToggleBtn = document.getElementById('search-toggle-btn');
if (searchToggleBtn && catalogSearchInput) {
    searchToggleBtn.addEventListener('click', () => {
        const section = document.getElementById('productos');
        if (section) section.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => catalogSearchInput.focus(), 300);
    });
}

const verTodoBtn = document.getElementById('ver-todo-btn');
if (verTodoBtn) {
    verTodoBtn.addEventListener('click', () => {
        searchQuery = '';
        if (catalogSearchInput) catalogSearchInput.value = '';
        setCatalogFilter('all', true);
    });
}

const promoFilterBtn = document.getElementById('promo-filter-btn');
if (promoFilterBtn) {
    promoFilterBtn.addEventListener('click', () => setCatalogFilter('oferta', true));
}

const heroOffersBtn = document.getElementById('hero-offers-btn');
if (heroOffersBtn) {
    heroOffersBtn.addEventListener('click', () => setCatalogFilter('oferta'));
}

document.querySelectorAll('.category-card[data-category-filter]').forEach((card) => {
    card.addEventListener('click', () => setCatalogFilter(card.dataset.categoryFilter, true));
});

document.querySelectorAll('.footer-filter-link[data-footer-filter]').forEach((link) => {
    link.addEventListener('click', () => setCatalogFilter(link.dataset.footerFilter));
});

const whatsappCheckoutBtn = document.getElementById('whatsapp-checkout-btn');
if (whatsappCheckoutBtn) whatsappCheckoutBtn.addEventListener('click', checkoutWhatsApp);

const systemOrderBtn = document.getElementById('system-order-btn');
if (systemOrderBtn) systemOrderBtn.addEventListener('click', sendOrderToAdmin);

// INICIALIZACIÓN
fetchProducts();
updateCart();
