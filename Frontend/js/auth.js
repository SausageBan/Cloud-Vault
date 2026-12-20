/**
 * Aether Authentication Controller (Milestone 2)
 * - Handles Login and Registration form validation, password visibility,
 *   strength feedback, and loading/error/success states.
 * - Delegates network/mock calls to AetherApp.
 * - Never stores secrets or treats client-side state as security.
 */

document.addEventListener('DOMContentLoaded', () => {
  initPasswordToggles();

  const loginForm = document.getElementById('aeLoginForm');
  const registerForm = document.getElementById('aeRegisterForm');

  if (loginForm) {
    setupLoginForm(loginForm);
  }

  if (registerForm) {
    setupRegisterForm(registerForm);
  }
});

function initPasswordToggles() {
  const buttons = document.querySelectorAll('[data-toggle-password]');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = document.getElementById(targetId);
      const icon = btn.querySelector('i');
      if (!input) return;

      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(isHidden));
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');

      if (icon) {
        icon.className = isHidden ? 'bi bi-eye-slash' : 'bi bi-eye';
      }
    });
  });
}

function setFieldError(inputEl, errorEl, message) {
  if (message) {
    inputEl?.classList.add('is-invalid');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('d-none');
    }
    return false;
  }
  inputEl?.classList.remove('is-invalid');
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('d-none');
  }
  return true;
}

function showBanner(bannerEl, message, type = 'danger') {
  if (!bannerEl) return;
  bannerEl.className = `alert alert-${type} small mb-3`;
  bannerEl.textContent = message;
  bannerEl.classList.remove('d-none');
}

function hideBanner(bannerEl) {
  if (!bannerEl) return;
  bannerEl.textContent = '';
  bannerEl.classList.add('d-none');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function evaluatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) {
    return { score: 0, label: 'Use at least 8 characters with letters, numbers & symbols.', cssClass: '' };
  }
  if (score <= 1) {
    return { score: 1, label: 'Weak password — add length, mixed case, or numbers.', cssClass: 'weak' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair password — add symbols or more characters.', cssClass: 'fair' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good password.', cssClass: 'good' };
  }
  return { score: 4, label: 'Strong password.', cssClass: 'strong' };
}

function updateStrengthMeter(password) {
  const segments = document.querySelectorAll('#aeStrengthBars .ae-strength-seg');
  const labelEl = document.getElementById('aeStrengthLabel');
  const result = evaluatePasswordStrength(password);

  segments.forEach((seg, idx) => {
    seg.className = 'ae-strength-seg';
    if (idx < result.score) {
      seg.classList.add(result.cssClass);
    }
  });

  if (labelEl) {
    labelEl.textContent = result.label;
  }
}

function setupLoginForm(form) {
  const emailInput = document.getElementById('aeLoginEmail');
  const passwordInput = document.getElementById('aeLoginPassword');
  const otpGroup = document.getElementById('aeLoginOtpGroup');
  const otpInput = document.getElementById('aeLoginOtp');
  const otpBackButton = document.getElementById('aeLoginOtpBack');
  const rememberInput = document.getElementById('aeRememberMe');
  const emailError = document.getElementById('aeLoginEmailError');
  const passwordError = document.getElementById('aeLoginPasswordError');
  const banner = document.getElementById('aeAuthAlert');
  const submitBtn = document.getElementById('aeLoginSubmitBtn');
  const submitLabel = document.getElementById('aeLoginBtnText');
  const submitSpinner = document.getElementById('aeLoginSpinner');
  let mfaToken = null;

  emailInput?.addEventListener('input', () => setFieldError(emailInput, emailError, ''));
  passwordInput?.addEventListener('input', () => setFieldError(passwordInput, passwordError, ''));
  otpBackButton?.addEventListener('click', () => {
    mfaToken = null;
    otpInput.value = '';
    otpGroup?.classList.add('d-none');
    if (submitLabel) submitLabel.textContent = 'Sign In';
    hideBanner(banner);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideBanner(banner);

    const email = (emailInput?.value || '').trim();
    const password = passwordInput?.value || '';
    const rememberMe = Boolean(rememberInput?.checked);

    if (!mfaToken) {
      let valid = true;
      if (!email) {
        valid = setFieldError(emailInput, emailError, 'Email address is required.');
      } else if (!isValidEmail(email)) {
        valid = setFieldError(emailInput, emailError, 'Enter a valid email address.');
      } else {
        setFieldError(emailInput, emailError, '');
      }

      if (!password) {
        valid = setFieldError(passwordInput, passwordError, 'Password is required.');
      } else {
        setFieldError(passwordInput, passwordError, '');
      }

      if (!valid) return;
    } else if (!/^\d{6}$/.test((otpInput?.value || '').trim())) {
      showBanner(banner, 'Enter the 6-digit code from your authenticator app.', 'danger');
      return;
    }

    submitBtn.disabled = true;
    submitSpinner?.classList.remove('d-none');
    if (submitLabel) submitLabel.textContent = mfaToken ? 'Verifying...' : 'Signing in...';

    try {
      const res = mfaToken
        ? await AetherApp.verifyLoginOtp({ mfaToken, code: otpInput.value.trim() })
        : await AetherApp.login({ email, password, rememberMe });
      if (res.data.mfaRequired === true) {
        mfaToken = res.data.mfaToken;
        otpGroup?.classList.remove('d-none');
        if (submitLabel) submitLabel.textContent = 'Verify Code';
        showBanner(banner, 'Enter the 6-digit code from your authenticator app.', 'info');
        otpInput?.focus();
        return;
      }
      showBanner(
        banner,
        `Signed in${res.isMock ? ' (Mock Preview)' : ''}. Redirecting to dashboard...`,
        'success'
      );
      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 600);
    } catch (err) {
      showBanner(banner, err.message || 'Unable to sign in. Check your credentials.', 'danger');
    } finally {
      submitBtn.disabled = false;
      submitSpinner?.classList.add('d-none');
      if (submitLabel && submitLabel.textContent !== 'Verify Code') {
        submitLabel.textContent = mfaToken ? 'Verify Code' : 'Sign In';
      }
    }
  });
}

function setupRegisterForm(form) {
  const nameInput = document.getElementById('aeRegName');
  const emailInput = document.getElementById('aeRegEmail');
  const passwordInput = document.getElementById('aeRegPassword');
  const confirmInput = document.getElementById('aeRegConfirmPassword');
  const termsInput = document.getElementById('aeRegTerms');

  const nameError = document.getElementById('aeRegNameError');
  const emailError = document.getElementById('aeRegEmailError');
  const passwordError = document.getElementById('aeRegPasswordError');
  const confirmError = document.getElementById('aeRegConfirmError');
  const termsError = document.getElementById('aeRegTermsError');

  const banner = document.getElementById('aeRegAlert');
  const submitBtn = document.getElementById('aeRegSubmitBtn');
  const submitLabel = document.getElementById('aeRegBtnText');
  const submitSpinner = document.getElementById('aeRegSpinner');

  nameInput?.addEventListener('input', () => setFieldError(nameInput, nameError, ''));
  emailInput?.addEventListener('input', () => setFieldError(emailInput, emailError, ''));
  confirmInput?.addEventListener('input', () => setFieldError(confirmInput, confirmError, ''));
  termsInput?.addEventListener('change', () => setFieldError(termsInput, termsError, ''));

  passwordInput?.addEventListener('input', () => {
    setFieldError(passwordInput, passwordError, '');
    updateStrengthMeter(passwordInput.value);
  });

  updateStrengthMeter('');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideBanner(banner);

    const fullName = (nameInput?.value || '').trim();
    const email = (emailInput?.value || '').trim();
    const password = passwordInput?.value || '';
    const confirmPassword = confirmInput?.value || '';
    const acceptedTerms = Boolean(termsInput?.checked);

    let valid = true;

    if (!fullName || fullName.length < 2) {
      if (!setFieldError(nameInput, nameError, 'Please enter your full name (at least 2 characters).')) {
        valid = false;
      }
    } else {
      setFieldError(nameInput, nameError, '');
    }

    if (!email) {
      if (!setFieldError(emailInput, emailError, 'Email address is required.')) valid = false;
    } else if (!isValidEmail(email)) {
      if (!setFieldError(emailInput, emailError, 'Enter a valid email address.')) valid = false;
    } else {
      setFieldError(emailInput, emailError, '');
    }

    if (!password || password.length < 8) {
      if (!setFieldError(passwordInput, passwordError, 'Password must be at least 8 characters long.')) {
        valid = false;
      }
    } else {
      setFieldError(passwordInput, passwordError, '');
    }

    if (!confirmPassword) {
      if (!setFieldError(confirmInput, confirmError, 'Please confirm your password.')) valid = false;
    } else if (password !== confirmPassword) {
      if (!setFieldError(confirmInput, confirmError, 'Passwords do not match.')) valid = false;
    } else {
      setFieldError(confirmInput, confirmError, '');
    }

    if (!acceptedTerms) {
      if (!setFieldError(termsInput, termsError, 'You must accept the terms of use to create an account.')) {
        valid = false;
      }
    } else {
      setFieldError(termsInput, termsError, '');
    }

    if (!valid) return;

    submitBtn.disabled = true;
    submitSpinner?.classList.remove('d-none');
    if (submitLabel) submitLabel.textContent = 'Creating account...';

    try {
      const res = await AetherApp.register({ fullName, email, password });
      showBanner(
        banner,
        `Account created${res.isMock ? ' (Mock Preview)' : ''}. Redirecting to sign in...`,
        'success'
      );
      form.reset();
      updateStrengthMeter('');
      setTimeout(() => {
        window.location.href = 'login.html';
      }, 900);
    } catch (err) {
      showBanner(banner, err.message || 'Registration failed. Please try again.', 'danger');
      submitBtn.disabled = false;
      submitSpinner?.classList.add('d-none');
      if (submitLabel) submitLabel.textContent = 'Create Account';
    }
  });
}