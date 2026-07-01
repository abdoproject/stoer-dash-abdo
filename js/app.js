// ===== STORE MAIN APP =====
import { db, auth, storage } from './firebase-config.js';
import {
  collection, getDocs, doc, getDoc, query, orderBy, where, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import {
  onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { ref, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

// ===== STATE =====
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let currentSlide = 0;
let slides = [];
let sliderInterval;
let appliedCoupon = null;
let currentProductQty = 1;
let currentProduct = null;
let allProducts = [];
let categories = [];

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  initNavbar();
  updateCartUI();
  await loadSiteSettings();
  await loadSlider();
  await loadCategories();
  await loadProducts();
  await loadPackages();
  initScrollReveal();
  initAuthState();
});

// ===== AUTH STATE =====
function initAuthState() {
  onAuthStateChanged(auth, (user) => {
    const authButtons = document.getElementById('auth-buttons');
    const userMenu = document.getElementById('user-menu');
    const userNameDisplay = document.getElementById('user-name-display');
    const userNameMobile = document.getElementById('user-name-display-mobile');
    const mobileGuest = document.getElementById('nav-mobile-auth-guest');
    const mobileUser = document.getElementById('nav-mobile-auth-user');
    const name = user ? (user.displayName || user.email?.split('@')[0] || 'مرحباً') : 'زائر';
    if (user) {
      authButtons.style.display = 'none';
      userMenu.style.display = 'flex';
      userNameDisplay.textContent = name;
      if (mobileGuest) mobileGuest.style.display = 'none';
      if (mobileUser) mobileUser.style.display = 'block';
    } else {
      authButtons.style.display = 'flex';
      userMenu.style.display = 'none';
      if (mobileGuest) mobileGuest.style.display = 'flex';
      if (mobileUser) mobileUser.style.display = 'none';
    }
    if (userNameMobile) userNameMobile.textContent = name;
  });
}

window.logout = async () => {
  await signOut(auth);
  showToast('تم تسجيل الخروج بنجاح', 'success');
  document.getElementById('user-dropdown').classList.remove('open');
};

window.toggleUserMenu = () => {
  document.getElementById('user-dropdown').classList.toggle('open');
};

// ===== NAVBAR =====
function initNavbar() {
  window.addEventListener('scroll', () => {
    const navbar = document.getElementById('navbar');
    if (window.scrollY > 50) navbar.classList.add('scrolled');
    else navbar.classList.remove('scrolled');
    updateActiveNavLink();
  });
  let wasMobile = window.innerWidth <= 768;
  window.addEventListener('resize', () => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile !== wasMobile && slides.length) { wasMobile = isMobile; renderSlider(); }
  });
}

function updateActiveNavLink() {
  const sections = document.querySelectorAll('section[id]');
  const scrollY = window.scrollY + 100;
  sections.forEach(section => {
    const link = document.querySelector(`.nav-link[href="#${section.id}"]`);
    if (link) {
      if (section.offsetTop <= scrollY && section.offsetTop + section.offsetHeight > scrollY) {
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
      }
    }
  });
}

window.toggleMenu = () => {
  document.getElementById('nav-links').classList.toggle('open');
  const overlay = document.getElementById('nav-links-overlay');
  if (overlay) overlay.classList.toggle('open');
};

// ===== SITE SETTINGS (Logo) =====
async function loadSiteSettings() {
  try {
    const docRef = doc(db, 'settings', 'general');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.logoUrl) {
        const logoImg = document.getElementById('site-logo');
        const footerLogo = document.getElementById('footer-logo');
        const mobileLogo = document.getElementById('site-logo-mobile');
        logoImg.src = data.logoUrl;
        logoImg.style.display = 'block';
        footerLogo.src = data.logoUrl;
        document.getElementById('logo-text').style.display = 'none';
        if (mobileLogo) {
          mobileLogo.src = data.logoUrl;
          mobileLogo.style.display = 'block';
          const mobileLogoText = document.getElementById('logo-text-mobile');
          if (mobileLogoText) mobileLogoText.style.display = 'none';
        }
        if (data.storeName) document.title = data.storeName;
      }
    }
  } catch (e) { console.log('Settings not found, using defaults'); }
}

// ===== SLIDER =====
async function loadSlider() {
  try {
    const q = query(collection(db, 'slider'), orderBy('order', 'asc'));
    const snap = await getDocs(q);
    slides = [];
    snap.forEach(d => slides.push({ id: d.id, ...d.data() }));
    if (slides.length > 0) renderSlider();
  } catch (e) {
    console.log('Using default slide');
    slides = [{ title: 'مرحباً بك', subtitle: 'اكتشف أفضل المنتجات', bgColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }];
    renderSlider();
  }
}

function renderSlider() {
  const container = document.getElementById('slider-container');
  const dotsContainer = document.getElementById('slider-dots');
  container.innerHTML = '';
  dotsContainer.innerHTML = '';
  const isMobile = window.innerWidth <= 768;
  slides.forEach((slide, i) => {
    const slideEl = document.createElement('div');
    slideEl.className = `slide ${i === 0 ? 'active' : ''}`;
    const imgForView = (isMobile && slide.imageUrlMobile) ? slide.imageUrlMobile : slide.imageUrl;
    if (imgForView) {
      slideEl.style.backgroundImage = `url(${imgForView})`;
      slideEl.style.backgroundSize = 'cover';
      slideEl.style.backgroundPosition = 'center';
    } else {
      slideEl.style.background = slide.bgColor || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    }
    slideEl.innerHTML = `
      <div class="slide-content">
        <h1 class="slide-title">${slide.title || ''}</h1>
        <p class="slide-subtitle">${slide.subtitle || ''}</p>
        ${slide.btnText ? `<a href="${slide.btnLink || '#products'}" class="btn-primary">${slide.btnText}</a>` : ''}
      </div>`;
    container.appendChild(slideEl);
    const dot = document.createElement('div');
    dot.className = `dot ${i === 0 ? 'active' : ''}`;
    dot.onclick = () => goToSlide(i);
    dotsContainer.appendChild(dot);
  });
  startSliderAuto();
}

function currentSlideDuration() {
  const s = slides[currentSlide];
  const seconds = (s && Number(s.duration)) || 5;
  return Math.max(2, seconds) * 1000;
}

function startSliderAuto() {
  clearInterval(sliderInterval);
  sliderInterval = setInterval(() => changeSlide(1), currentSlideDuration());
}

window.changeSlide = (dir) => {
  currentSlide = (currentSlide + dir + slides.length) % slides.length;
  goToSlide(currentSlide);
};

function goToSlide(index) {
  currentSlide = index;
  document.querySelectorAll('.slide').forEach((s, i) => s.classList.toggle('active', i === index));
  document.querySelectorAll('.dot').forEach((d, i) => d.classList.toggle('active', i === index));
  clearInterval(sliderInterval);
  sliderInterval = setInterval(() => changeSlide(1), currentSlideDuration());
}

// ===== CATEGORIES =====
async function loadCategories() {
  try {
    const snap = await getDocs(collection(db, 'categories'));
    categories = [];
    snap.forEach(d => categories.push({ id: d.id, ...d.data() }));
    renderCategories();
  } catch (e) {
    renderDefaultCategories();
  }
}

function renderCategories() {
  const grid = document.getElementById('categories-grid');
  if (categories.length === 0) { renderDefaultCategories(); return; }
  const colors = ['linear-gradient(135deg,#6c63ff,#5a52d5)', 'linear-gradient(135deg,#ff6584,#e0405e)', 'linear-gradient(135deg,#43e97b,#38f9d7)', 'linear-gradient(135deg,#f093fb,#f5576c)', 'linear-gradient(135deg,#4facfe,#00f2fe)', 'linear-gradient(135deg,#fa709a,#fee140)'];
  grid.innerHTML = categories.map((cat, i) => `
    <div class="category-card reveal" style="${cat.imageUrl ? '' : `background:${colors[i % colors.length]}`}" onclick="filterByCategory('${cat.id}')">
      ${cat.imageUrl ? `<img src="${cat.imageUrl}" alt="${cat.name}" class="category-card-img"/><div class="category-card-overlay"></div>` : ''}
      <div class="category-icon">${cat.imageUrl ? '' : (cat.icon || '🛍️')}</div>
      <div class="category-name">${cat.name}</div>
      <div class="category-count">${cat.productCount || 0} منتج</div>
    </div>`).join('');
}

function renderDefaultCategories() {
  const defaults = [
    { name: 'إلكترونيات', icon: '📱', id: 'electronics' },
    { name: 'ملابس', icon: '👗', id: 'clothes' },
    { name: 'أدوات منزلية', icon: '🏠', id: 'home' },
    { name: 'رياضة', icon: '⚽', id: 'sports' }
  ];
  categories = defaults;
  renderCategories();
}

window.filterByCategory = (catId) => {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`.filter-btn[data-category="${catId}"]`);
  if (btn) btn.classList.add('active');
  filterProducts(catId);
  document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
};

// ===== PRODUCTS =====
async function loadProducts() {
  try {
    const snap = await getDocs(collection(db, 'products'));
    allProducts = [];
    snap.forEach(d => allProducts.push({ id: d.id, ...d.data() }));
    buildFilterButtons();
    renderProducts(allProducts);
  } catch (e) {
    renderProducts([]);
  }
}

function buildFilterButtons() {
  const filterContainer = document.getElementById('products-filter');
  const cats = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
  filterContainer.innerHTML = `<button class="filter-btn active" data-category="all" onclick="filterProducts('all')">الكل</button>`;
  cats.forEach(cat => {
    const catObj = categories.find(c => c.id === cat || c.name === cat);
    const label = catObj ? catObj.name : cat;
    filterContainer.innerHTML += `<button class="filter-btn" data-category="${cat}" onclick="filterProducts('${cat}')">${label}</button>`;
  });
}

window.filterProducts = (cat) => {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`.filter-btn[data-category="${cat}"]`);
  if (btn) btn.classList.add('active');
  const filtered = cat === 'all' ? allProducts : allProducts.filter(p => p.category === cat);
  renderProducts(filtered);
};

function renderProducts(products) {
  const grid = document.getElementById('products-grid');
  if (products.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--text-light)"><i class="fas fa-box-open" style="font-size:3rem;margin-bottom:16px;display:block;opacity:0.3"></i><p>لا توجد منتجات حالياً</p></div>`;
    return;
  }
  grid.innerHTML = products.map(p => `
    <div class="product-card reveal" data-id="${p.id}">
      ${p.badge ? `<div class="product-badge">${p.badge}</div>` : ''}
      <a href="product.html?id=${p.id}" class="product-img-wrapper">
        <img src="${p.imageUrl || (p.images && p.images[0]) || 'images/product-placeholder.png'}" alt="${p.name}" loading="lazy" onerror="this.src='images/product-placeholder.png'"/>
        <div class="product-overlay">
          <span class="btn-view-product">عرض التفاصيل</span>
        </div>
      </a>
      <div class="product-info">
        <div class="product-category">${getCategoryName(p.category)}</div>
        <a href="product.html?id=${p.id}" class="product-name-link"><h3 class="product-name">${p.name}</h3></a>
        ${p.rating ? renderStars(p.rating, p.ratingCount) : ''}
        <p class="product-desc">${p.description || ''}</p>
        <div class="product-footer">
          <div class="product-price">
            ${p.oldPrice ? `<span class="old-price">${p.oldPrice} د.م.</span>` : ''}
            ${p.price} د.م.
          </div>
          <button class="btn-add-cart" onclick="addToCart('${p.id}')" title="أضف للسلة">
            <i class="fas fa-cart-plus"></i>
          </button>
        </div>
      </div>
    </div>`).join('');
  initScrollReveal();
}

function renderStars(rating, count) {
  const r = Math.round(rating * 2) / 2;
  let stars = '';
  for (let i = 1; i <= 5; i++) {
    if (r >= i) stars += '<i class="fas fa-star"></i>';
    else if (r >= i - 0.5) stars += '<i class="fas fa-star-half-alt"></i>';
    else stars += '<i class="far fa-star"></i>';
  }
  return `<div class="product-rating"><span class="stars">${stars}</span><span class="rating-count">(${count || 0})</span></div>`;
}

function getCategoryName(catId) {
  const cat = categories.find(c => c.id === catId || c.name === catId);
  return cat ? cat.name : (catId || '');
}

// ===== PACKAGES =====
async function loadPackages() {
  try {
    const snap = await getDocs(collection(db, 'packages'));
    const packages = [];
    snap.forEach(d => packages.push({ id: d.id, ...d.data() }));
    renderPackages(packages);
  } catch (e) {
    renderPackages([]);
  }
}

function renderPackages(packages) {
  const grid = document.getElementById('packages-grid');
  if (packages.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px;color:rgba(255,255,255,0.4)"><p>لا توجد باقات حالياً</p></div>`;
    return;
  }
  grid.innerHTML = packages.map((pkg, i) => `
    <div class="package-card ${pkg.featured ? 'featured' : ''} reveal">
      ${pkg.imageUrl ? `<img src="${pkg.imageUrl}" alt="${pkg.name}" class="package-img"/>` : ''}
      <h3 class="package-name">${pkg.name}</h3>
      <div class="package-price">${pkg.price} <span>د.م. / ${pkg.period || 'شهر'}</span></div>
      <ul class="package-features">
        ${(pkg.features || []).map(f => `<li><i class="fas fa-check-circle"></i> ${f}</li>`).join('')}
      </ul>
      <button class="btn-package" onclick="addPackageToCart('${pkg.id}')">اختر هذه الباقة</button>
    </div>`).join('');
  initScrollReveal();
}

window.addPackageToCart = (pkgId) => {
  showToast('تم إضافة الباقة إلى السلة', 'success');
};

// ===== CART =====
window.addToCart = (productId) => {
  const product = allProducts.find(p => p.id === productId);
  if (!product) return;
  const existing = cart.find(item => item.id === productId);
  if (existing) existing.qty += 1;
  else cart.push({ id: productId, name: product.name, price: product.price, imageUrl: product.imageUrl || '', qty: 1 });
  saveCart();
  updateCartUI();
  showToast(`تمت إضافة "${product.name}" إلى السلة`, 'success');
};

window.removeFromCart = (productId) => {
  cart = cart.filter(item => item.id !== productId);
  saveCart();
  updateCartUI();
};

window.changeQty = (productId, dir) => {
  const item = cart.find(i => i.id === productId);
  if (!item) return;
  item.qty += dir;
  if (item.qty <= 0) removeFromCart(productId);
  else { saveCart(); updateCartUI(); }
};

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartUI() {
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  document.getElementById('cart-count').textContent = count;
  const mobileCount = document.getElementById('mobile-cart-count');
  if (mobileCount) mobileCount.textContent = count;
  const itemsContainer = document.getElementById('cart-items');
  const footer = document.getElementById('cart-footer');
  if (cart.length === 0) {
    itemsContainer.innerHTML = `<div class="empty-cart"><i class="fas fa-shopping-basket"></i><p>سلتك فارغة</p></div>`;
    footer.style.display = 'none';
    return;
  }
  footer.style.display = 'block';
  itemsContainer.innerHTML = cart.map(item => `
    <div class="cart-item cart-item-enter">
      <img class="cart-item-img" src="${item.imageUrl || 'images/product-placeholder.png'}" alt="${item.name}" onerror="this.src='images/product-placeholder.png'"/>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${(item.price * item.qty).toFixed(2)} د.م.</div>
        <div class="cart-item-controls">
          <button class="qty-btn" onclick="changeQty('${item.id}',-1)"><i class="fas fa-minus"></i></button>
          <span class="qty-display">${item.qty}</span>
          <button class="qty-btn" onclick="changeQty('${item.id}',1)"><i class="fas fa-plus"></i></button>
          <button class="btn-remove-item" onclick="removeFromCart('${item.id}')"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    </div>`).join('');
  updateCartTotals();
}

function updateCartTotals() {
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  let discount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percentage') discount = subtotal * (appliedCoupon.value / 100);
    else discount = appliedCoupon.value;
    discount = Math.min(discount, subtotal);
    document.getElementById('discount-row').style.display = 'flex';
    document.getElementById('discount-amount').textContent = `-${discount.toFixed(2)} د.م.`;
  } else {
    document.getElementById('discount-row').style.display = 'none';
  }
  const total = subtotal - discount;
  document.getElementById('subtotal').textContent = `${subtotal.toFixed(2)} د.م.`;
  document.getElementById('cart-total').textContent = `${total.toFixed(2)} د.م.`;
}

window.toggleCart = () => {
  document.getElementById('cart-sidebar').classList.toggle('open');
  document.getElementById('cart-overlay').classList.toggle('open');
};

window.goToCheckout = () => {
  if (cart.length === 0) { showToast('السلة فارغة!', 'error'); return; }
  const cartData = { items: cart, coupon: appliedCoupon };
  localStorage.setItem('checkoutCart', JSON.stringify(cartData));
  window.location.href = 'checkout.html';
};

// ===== COUPON =====
window.applyCoupon = async () => {
  const code = document.getElementById('coupon-input').value.trim().toUpperCase();
  if (!code) { showToast('أدخل كود الكوبون', 'error'); return; }
  try {
    const q = query(collection(db, 'coupons'), where('code', '==', code));
    const snap = await getDocs(q);
    if (snap.empty) { showToast('كود الكوبون غير صحيح', 'error'); return; }
    const coupon = { id: snap.docs[0].id, ...snap.docs[0].data() };
    if (!coupon.active) { showToast('هذا الكوبون غير فعال', 'error'); return; }
    if (coupon.usedCount >= coupon.maxUses) { showToast('تم استنفاد استخدامات هذا الكوبون', 'error'); return; }
    if (coupon.forSubscribersOnly) {
      const user = auth.currentUser;
      if (!user) { showToast('هذا الكوبون للمشتركين فقط. يرجى تسجيل الدخول', 'error'); return; }
    }
    appliedCoupon = coupon;
    updateCartTotals();
    showToast(`تم تطبيق الكوبون! خصم ${coupon.type === 'percentage' ? coupon.value + '%' : coupon.value + ' د.م.'}`, 'success');
  } catch (e) { showToast('حدث خطأ، حاول مرة أخرى', 'error'); }
};

// ===== TRACK ORDER =====
window.openTrackModal = () => {
  document.getElementById('track-modal-overlay').classList.add('open');
  document.getElementById('track-modal').classList.add('open');
  document.getElementById('track-result').style.display = 'none';
  document.getElementById('track-code-input').value = '';
};

window.closeTrackModal = () => {
  document.getElementById('track-modal-overlay').classList.remove('open');
  document.getElementById('track-modal').classList.remove('open');
};

window.trackOrder = async () => {
  const code = document.getElementById('track-code-input').value.trim().toUpperCase();
  if (!code) { showToast('أدخل كود الطلب', 'error'); return; }
  const resultDiv = document.getElementById('track-result');
  resultDiv.style.display = 'block';
  resultDiv.innerHTML = `<div class="spinner"></div>`;
  try {
    const q = query(collection(db, 'orders'), where('orderCode', '==', code));
    const snap = await getDocs(q);
    if (snap.empty) {
      resultDiv.innerHTML = `<div style="text-align:center;color:var(--secondary)"><i class="fas fa-times-circle" style="font-size:2rem;margin-bottom:10px;display:block"></i><p>لم يتم العثور على طلب بهذا الكود</p></div>`;
      return;
    }
    const order = { id: snap.docs[0].id, ...snap.docs[0].data() };
    const statusMap = {
      pending: { label: 'قيد الانتظار', class: 'status-pending', icon: 'fa-clock' },
      confirmed: { label: 'تم التأكيد', class: 'status-confirmed', icon: 'fa-check-circle' },
      processing: { label: 'قيد المعالجة', class: 'status-processing', icon: 'fa-cog' },
      shipped: { label: 'تم الشحن', class: 'status-shipped', icon: 'fa-truck' },
      delivered: { label: 'تم التسليم', class: 'status-delivered', icon: 'fa-box-open' },
      cancelled: { label: 'ملغي', class: 'status-cancelled', icon: 'fa-ban' }
    };
    const statusInfo = statusMap[order.status] || statusMap.pending;
    resultDiv.innerHTML = `
      <div class="track-status">
        <i class="fas ${statusInfo.icon}" style="font-size:1.5rem;color:var(--primary)"></i>
        <div>
          <div style="font-weight:700;margin-bottom:4px">كود الطلب: ${order.orderCode}</div>
          <span class="status-badge ${statusInfo.class}">${statusInfo.label}</span>
        </div>
      </div>
      <div style="font-size:0.9rem;color:var(--text-light)">
        <p><strong>الاسم:</strong> ${order.customerName || '-'}</p>
        <p><strong>تاريخ الطلب:</strong> ${order.createdAt ? new Date(order.createdAt.toDate()).toLocaleDateString('ar-SA') : '-'}</p>
        <p><strong>الإجمالي:</strong> ${order.total} د.م.</p>
      </div>`;
  } catch (e) {
    resultDiv.innerHTML = `<p style="color:var(--secondary)">حدث خطأ في البحث</p>`;
  }
};

// ===== SCROLL REVEAL =====
function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal, .reveal-left').forEach(el => observer.observe(el));
}

// ===== TOAST =====
window.showToast = (msg, type = 'info') => {
  const toast = document.getElementById('toast');
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${msg}`;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3500);
};
