// ===== PRODUCT DETAIL PAGE =====
import { db } from './firebase-config.js';
import { collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let pdProduct = null;
let pdQty = 1;
let pdCategories = [];

document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const productId = params.get('id');
  if (!productId) { showNotFound(); return; }

  try {
    const [productSnap, categoriesSnap] = await Promise.all([
      getDoc(doc(db, 'products', productId)),
      getDocs(collection(db, 'categories'))
    ]);
    categoriesSnap.forEach(d => pdCategories.push({ id: d.id, ...d.data() }));

    if (!productSnap.exists()) { showNotFound(); return; }
    pdProduct = { id: productSnap.id, ...productSnap.data() };
    renderProductDetail(pdProduct);
    loadRelatedProducts(pdProduct);
  } catch (e) {
    console.error('Failed to load product:', e);
    showNotFound();
  }
});

function showNotFound() {
  document.getElementById('product-detail-loading').style.display = 'none';
  document.getElementById('product-not-found').style.display = 'block';
}

function getCatName(catId) {
  const cat = pdCategories.find(c => c.id === catId || c.name === catId);
  return cat ? cat.name : (catId || '');
}

function renderStarsHTML(rating, count) {
  const r = Math.round((rating || 0) * 2) / 2;
  let stars = '';
  for (let i = 1; i <= 5; i++) {
    if (r >= i) stars += '<i class="fas fa-star"></i>';
    else if (r >= i - 0.5) stars += '<i class="fas fa-star-half-alt"></i>';
    else stars += '<i class="far fa-star"></i>';
  }
  return `<span class="stars">${stars}</span><span class="rating-value">${rating ? rating.toFixed(1) : '0.0'}</span><span class="rating-count">(${count || 0} تقييم)</span>`;
}

function renderProductDetail(p) {
  document.getElementById('product-detail-loading').style.display = 'none';
  document.getElementById('product-detail-content').style.display = 'grid';
  document.title = `${p.name} | متجري`;
  document.getElementById('breadcrumb-product-name').textContent = p.name;

  // Gallery
  const images = (p.images && p.images.length) ? p.images : [p.imageUrl || 'images/product-placeholder.png'];
  const mainImg = document.getElementById('gallery-main-img');
  mainImg.src = images[0];
  mainImg.alt = p.name;

  const thumbsContainer = document.getElementById('gallery-thumbs');
  if (images.length > 1) {
    thumbsContainer.innerHTML = images.map((img, i) => `
      <div class="gallery-thumb ${i === 0 ? 'active' : ''}" onclick="window.pdSelectImage('${img.replace(/'/g, "\\'")}', this)">
        <img src="${img}" alt="${p.name} ${i + 1}" onerror="this.src='images/product-placeholder.png'"/>
      </div>`).join('');
    thumbsContainer.style.display = 'flex';
  } else {
    thumbsContainer.style.display = 'none';
  }

  // Info
  document.getElementById('pd-category').textContent = getCatName(p.category);
  document.getElementById('pd-name').textContent = p.name;
  document.getElementById('pd-rating').innerHTML = renderStarsHTML(p.rating, p.ratingCount);
  document.getElementById('pd-price').textContent = `${p.price} د.م.`;

  if (p.oldPrice && p.oldPrice > p.price) {
    document.getElementById('pd-old-price').textContent = `${p.oldPrice} د.م.`;
    const discount = Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100);
    const badge = document.getElementById('pd-discount-badge');
    badge.textContent = `خصم ${discount}%`;
    badge.style.display = 'inline-block';
  } else {
    document.getElementById('pd-old-price').textContent = '';
  }

  const stockEl = document.getElementById('pd-stock');
  if (p.stock !== null && p.stock !== undefined && p.stock !== '') {
    if (p.stock > 0) {
      stockEl.innerHTML = `<i class="fas fa-check-circle"></i> متوفر في المخزون (${p.stock} قطعة)`;
      stockEl.className = 'pd-stock in-stock';
    } else {
      stockEl.innerHTML = `<i class="fas fa-times-circle"></i> غير متوفر حالياً`;
      stockEl.className = 'pd-stock out-stock';
      document.getElementById('pd-add-btn').disabled = true;
      document.getElementById('pd-add-btn').style.opacity = '0.5';
    }
  } else {
    stockEl.innerHTML = `<i class="fas fa-check-circle"></i> متوفر في المخزون`;
    stockEl.className = 'pd-stock in-stock';
  }

  document.getElementById('pd-desc').textContent = p.description || 'لا يوجد وصف تفصيلي لهذا المنتج.';
}

window.pdSelectImage = (src, el) => {
  document.getElementById('gallery-main-img').src = src;
  document.querySelectorAll('.gallery-thumb').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
};

window.changeDetailQty = (dir) => {
  pdQty = Math.max(1, pdQty + dir);
  document.getElementById('pd-qty').textContent = pdQty;
};

window.addDetailToCart = () => {
  if (!pdProduct) return;
  // window.addToCart is defined globally by app.js and reads its own product list (same Firestore collection)
  for (let i = 0; i < pdQty; i++) {
    if (typeof window.addToCart === 'function') window.addToCart(pdProduct.id);
  }
};

window.buyNowDetail = () => {
  if (!pdProduct) return;
  for (let i = 0; i < pdQty; i++) {
    if (typeof window.addToCart === 'function') window.addToCart(pdProduct.id);
  }
  window.location.href = 'checkout.html';
};

async function loadRelatedProducts(product) {
  try {
    const snap = await getDocs(collection(db, 'products'));
    const all = [];
    snap.forEach(d => { if (d.id !== product.id) all.push({ id: d.id, ...d.data() }); });
    let related = all.filter(p => p.category === product.category);
    if (related.length < 4) {
      const others = all.filter(p => p.category !== product.category);
      related = related.concat(others.slice(0, 8 - related.length));
    }
    related = related.slice(0, 8);
    if (!related.length) return;

    const grid = document.getElementById('related-grid');
    grid.innerHTML = related.map(p => `
      <a href="product.html?id=${p.id}" class="related-card">
        <div class="related-img-wrapper">
          <img src="${p.imageUrl || (p.images && p.images[0]) || 'images/product-placeholder.png'}" alt="${p.name}" loading="lazy" onerror="this.src='images/product-placeholder.png'"/>
        </div>
        <div class="related-info">
          <h4>${p.name}</h4>
          ${p.rating ? `<div class="related-rating">${renderStarsHTML(p.rating, p.ratingCount)}</div>` : ''}
          <div class="related-price">
            ${p.oldPrice ? `<span class="old-price">${p.oldPrice} د.م.</span>` : ''}
            ${p.price} د.م.
          </div>
        </div>
      </a>`).join('');
    document.getElementById('related-section').style.display = 'block';
  } catch (e) { console.error('related products error', e); }
}
