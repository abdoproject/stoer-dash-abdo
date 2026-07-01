// ===== AUTH MODULE =====
import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ===== REDIRECT IF LOGGED IN =====
let registrationInProgress = false;
onAuthStateChanged(auth, (user) => {
  if (user) {
    const isLoginPage = window.location.pathname.includes('login.html');
    const isRegisterPage = window.location.pathname.includes('register.html');
    if (isLoginPage || (isRegisterPage && !registrationInProgress)) {
      window.location.href = 'index.html';
    }
  }
});

// ===== LOAD LOGO =====
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const snap = await getDoc(doc(db, 'settings', 'general'));
    if (snap.exists() && snap.data().logoUrl) {
      const logoImg = document.getElementById('auth-logo');
      if (logoImg) {
        logoImg.src = snap.data().logoUrl;
        logoImg.style.display = 'block';
        const logoText = document.getElementById('auth-logo-text');
        if (logoText) logoText.style.display = 'none';
      }
    }
  } catch (e) {}
});

// ===== REGISTER =====
window.handleRegister = async (e) => {
  e.preventDefault();
  const fullname = document.getElementById('fullname')?.value.trim();
  const email = document.getElementById('email').value.trim();
  const phone = document.getElementById('phone')?.value.trim();
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirm-password')?.value;

  if (confirmPassword && password !== confirmPassword) {
    showError('كلمتا المرور غير متطابقتين');
    return;
  }
  setLoading(true);
  registrationInProgress = true;

  let userCred;
  try {
    userCred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(userCred.user, { displayName: fullname });
  } catch (err) {
    registrationInProgress = false;
    const messages = {
      'auth/email-already-in-use': 'هذا البريد الإلكتروني مسجل مسبقاً',
      'auth/invalid-email': 'البريد الإلكتروني غير صحيح',
      'auth/weak-password': 'كلمة المرور ضعيفة جداً (6 أحرف على الأقل)',
      'auth/network-request-failed': 'خطأ في الاتصال بالإنترنت'
    };
    showError(messages[err.code] || 'حدث خطأ، حاول مرة أخرى');
    setLoading(false);
    return;
  }

  // Write the user profile to Firestore — handled separately so we can
  // surface the REAL reason it failed (most common cause: Firestore
  // security rules on the live Firebase project don't match firestore.rules)
  try {
    await setDoc(doc(db, 'users', userCred.user.uid), {
      uid: userCred.user.uid,
      fullName: fullname,
      email: email,
      phone: phone || '',
      role: 'customer',
      createdAt: serverTimestamp(),
      isSubscriber: true
    });
  } catch (dbErr) {
    console.error('Failed to save user profile to Firestore (users collection):', dbErr);
    if (dbErr.code === 'permission-denied') {
      showError('تم إنشاء الحساب لكن تعذّر حفظ بياناته (صلاحيات Firestore). راجع قواعد الأمان في Firebase Console.');
    } else {
      showError('تم إنشاء الحساب لكن حدث خطأ أثناء حفظ بياناته: ' + (dbErr.message || dbErr.code || 'خطأ غير معروف'));
    }
    setLoading(false);
    registrationInProgress = false;
    return; // stop here — do NOT redirect, so the user/admin notices the problem
  }

  registrationInProgress = false;
  showToast('تم إنشاء الحساب بنجاح! جاري التحويل...', 'success');
  setTimeout(() => window.location.href = 'index.html', 1500);
};

// ===== LOGIN =====
window.handleLogin = async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  setLoading(true);
  try {
    await signInWithEmailAndPassword(auth, email, password);
    showToast('تم تسجيل الدخول بنجاح!', 'success');
    setTimeout(() => window.location.href = 'index.html', 1200);
  } catch (err) {
    const messages = {
      'auth/user-not-found': 'لا يوجد حساب بهذا البريد الإلكتروني',
      'auth/wrong-password': 'كلمة المرور غير صحيحة',
      'auth/invalid-email': 'البريد الإلكتروني غير صحيح',
      'auth/too-many-requests': 'تم تجاوز عدد المحاولات. حاول لاحقاً',
      'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
    };
    showError(messages[err.code] || 'حدث خطأ في تسجيل الدخول');
    setLoading(false);
  }
};

function showError(msg) {
  const errorDiv = document.getElementById('form-error');
  errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${msg}`;
  errorDiv.style.display = 'flex';
}

function setLoading(loading) {
  const btnText = document.getElementById('btn-text');
  const btnLoader = document.getElementById('btn-loader');
  const submitBtn = document.getElementById('submit-btn');
  if (loading) {
    btnText.style.display = 'none';
    btnLoader.style.display = 'inline';
    submitBtn.disabled = true;
  } else {
    btnText.style.display = 'inline';
    btnLoader.style.display = 'none';
    submitBtn.disabled = false;
  }
}

window.togglePassword = (id) => {
  const input = document.getElementById(id);
  const btn = input.nextElementSibling;
  if (input.type === 'password') {
    input.type = 'text';
    btn.innerHTML = '<i class="fas fa-eye-slash"></i>';
  } else {
    input.type = 'password';
    btn.innerHTML = '<i class="fas fa-eye"></i>';
  }
};

window.showToast = (msg, type = 'info') => {
  const toast = document.getElementById('toast');
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  toast.innerHTML = `<i class="fas ${icons[type]}"></i> ${msg}`;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3500);
};
