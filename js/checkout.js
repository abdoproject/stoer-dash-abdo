// ===== CHECKOUT MODULE =====
import { db, auth } from './firebase-config.js';
import {
  collection, addDoc, serverTimestamp, doc, getDoc, updateDoc, increment
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

let cartData = null;
let currentUser = null;
let generatedOrderCode = '';

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  await loadSiteSettings();
  loadCartData();
  initAuthState();
});

function initAuthState() {
  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    if (user) {
      document.getElementById('customer-email').value = user.email || '';
      document.getElementById('customer-name').value = user.displayName || '';
    }
  });
}

async function loadSiteSettings() {
  try {
    const snap = await getDoc(doc(db, 'settings', 'general'));
    if (snap.exists() && snap.data().logoUrl) {
      const logo = document.getElementById('site-logo');
      if (logo) { logo.src = snap.data().logoUrl; logo.style.display = 'block'; }
      document.getElementById('logo-text').style.display = 'none';
    }
  } catch (e) {}
}

function loadCartData() {
  const stored = localStorage.getItem('checkoutCart');
  if (!stored) { window.location.href = 'index.html'; return; }
  cartData = JSON.parse(stored);
  renderOrderSummary();
}

function renderOrderSummary() {
  const { items, coupon } = cartData;
  const listEl = document.getElementById('order-items-list');
  listEl.innerHTML = items.map(item => `
    <div class="order-item">
      <img src="${item.imageUrl || 'images/product-placeholder.png'}" alt="${item.name}" onerror="this.src='images/product-placeholder.png'"/>
      <div class="order-item-info">
        <div class="order-item-name">${item.name}</div>
        <div class="order-item-qty">الكمية: ${item.qty}</div>
      </div>
      <div class="order-item-price">${(item.price * item.qty).toFixed(2)} د.م.</div>
    </div>`).join('');

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  let discount = 0;
  if (coupon) {
    if (coupon.type === 'percentage') discount = subtotal * (coupon.value / 100);
    else discount = coupon.value;
    discount = Math.min(discount, subtotal);
    document.getElementById('summary-discount-row').style.display = 'flex';
    document.getElementById('summary-discount').textContent = `-${discount.toFixed(2)} د.م.`;
  }
  const total = subtotal - discount;
  document.getElementById('summary-subtotal').textContent = `${subtotal.toFixed(2)} د.م.`;
  document.getElementById('summary-total').textContent = `${total.toFixed(2)} د.م.`;
}

// ===== GENERATE ORDER CODE =====
function generateOrderCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// ===== SUBMIT ORDER =====
window.submitOrder = async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById('submit-order-btn');
  const submitText = document.getElementById('submit-text');
  const submitLoader = document.getElementById('submit-loader');

  submitBtn.disabled = true;
  submitText.style.display = 'none';
  submitLoader.style.display = 'flex';

  const customerName = document.getElementById('customer-name').value.trim();
  const customerPhone = document.getElementById('customer-phone').value.trim();
  const customerEmail = document.getElementById('customer-email').value.trim();
  const city = document.getElementById('city').value.trim();
  const district = document.getElementById('district').value.trim();
  const address = document.getElementById('address').value.trim();
  const notes = document.getElementById('notes').value.trim();

  const { items, coupon } = cartData;
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  let discount = 0;
  if (coupon) {
    if (coupon.type === 'percentage') discount = subtotal * (coupon.value / 100);
    else discount = coupon.value;
    discount = Math.min(discount, subtotal);
  }
  const total = subtotal - discount;

  generatedOrderCode = generateOrderCode();

  try {
    const orderData = {
      orderCode: generatedOrderCode,
      customerName,
      customerPhone,
      customerEmail,
      userId: currentUser ? currentUser.uid : null,
      address: { city, district, fullAddress: address },
      notes,
      items: items.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty, imageUrl: i.imageUrl || '' })),
      subtotal,
      discount,
      couponCode: coupon ? coupon.code : null,
      total,
      status: 'pending',
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, 'orders'), orderData);

    // Update coupon usage count
    if (coupon && coupon.id) {
      try {
        await updateDoc(doc(db, 'coupons', coupon.id), { usedCount: increment(1) });
      } catch (e) {}
    }

    // Clear cart
    localStorage.removeItem('cart');
    localStorage.removeItem('checkoutCart');

    // Show success
    document.getElementById('order-code-text').textContent = generatedOrderCode;
    document.getElementById('success-overlay').classList.add('open');
    document.getElementById('success-modal').classList.add('open');

  } catch (err) {
    console.error(err);
    showToast('حدث خطأ في إرسال الطلب. حاول مرة أخرى', 'error');
    submitBtn.disabled = false;
    submitText.style.display = 'flex';
    submitLoader.style.display = 'none';
  }
};

window.copyOrderCode = () => {
  navigator.clipboard.writeText(generatedOrderCode).then(() => {
    showToast('تم نسخ الكود!', 'success');
  });
};

window.trackThisOrder = () => {
  localStorage.setItem('trackCode', generatedOrderCode);
  window.location.href = 'index.html#track';
};

window.showToast = (msg, type = 'info') => {
  const toast = document.getElementById('toast');
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  toast.innerHTML = `<i class="fas ${icons[type]}"></i> ${msg}`;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3500);
};
