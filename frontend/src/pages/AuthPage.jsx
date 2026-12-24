import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  KeyRound, 
  RefreshCw,
  ArrowLeft,
  Check
} from 'lucide-react';
import { api } from '../services/api';
import FinnyMascot from '../components/finny/FinnyMascot';

export default function AuthPage({ onAuthSuccess, initialView = 'login' }) {
  const [view, setView] = useState(initialView); // 'login' | 'signup' | 'forgot' | 'reset'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Initialize remembered email and preference from localStorage
  const rememberedEmail = typeof window !== 'undefined' ? (localStorage.getItem('finagent_remembered_email') || '') : '';
  const rememberedPref = typeof window !== 'undefined' ? (localStorage.getItem('finagent_remember_me') !== 'false') : true;

  // Form states
  const [loginForm, setLoginForm] = useState({
    email: rememberedEmail,
    password: '',
    rememberMe: rememberedPref
  });
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [signupForm, setSignupForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forgot / Reset password states
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetForm, setResetForm] = useState({
    resetCode: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Live Agent Cluster Interactive State
  const [activeAgent, setActiveAgent] = useState('Prediction');

  const agentDetails = {
    Supervisor: {
      status: '> Supervisor cluster orchestrating 4 domain-specific subagents',
      bars: [28, 42, 24, 38, 54, 40, 26, 46, 32, 22, 38, 52, 28, 44],
      activeIndices: [1, 4, 11]
    },
    Transaction: {
      status: '> Transaction agent categorized 100% of ledger without LLM math',
      bars: [22, 36, 56, 30, 42, 26, 36, 62, 44, 22, 32, 42, 26, 36],
      activeIndices: [2, 7, 8]
    },
    Budget: {
      status: '> Budget agent computing category limits and daily safe runway',
      bars: [42, 26, 36, 52, 32, 46, 22, 36, 58, 42, 26, 36, 46, 32],
      activeIndices: [3, 8, 12]
    },
    Prediction: {
      status: '> Prediction agent forecast next 30 days of spend',
      bars: [28, 38, 20, 56, 32, 22, 16, 48, 36, 18, 22, 42, 26, 40],
      activeIndices: [3, 7, 11]
    },
    Anomaly: {
      status: '> Anomaly agent evaluating robust z-scores and IQR outlier thresholds',
      bars: [26, 32, 22, 36, 66, 26, 22, 32, 42, 58, 22, 32, 26, 36],
      activeIndices: [4, 9]
    }
  };

  // Email regex validator
  const isValidEmail = (email) => {
    return /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/.test(email.trim());
  };

  // Real-time password strength calculation
  const calculateStrength = (pwd) => {
    if (!pwd) return { score: 0, label: 'None', color: 'bg-[var(--color-border)]' };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (pwd.length >= 12) score += 1;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    if (score <= 2) return { score: 1, label: 'Weak', color: 'bg-[var(--color-outflow)]', textColor: 'text-[var(--color-outflow)]' };
    if (score <= 3) return { score: 2, label: 'Fair', color: 'bg-[#D99B26]', textColor: 'text-[var(--color-warning-text)]' };
    if (score <= 4) return { score: 3, label: 'Good', color: 'bg-[#5B8DEF]', textColor: 'text-[var(--color-text-main)]' };
    return { score: 4, label: 'Strong', color: 'bg-[var(--color-inflow)]', textColor: 'text-[var(--color-inflow)]' };
  };

  const strength = calculateStrength(signupForm.password);

  const resetMessages = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const handleTabSwitch = (newView) => {
    resetMessages();
    setView(newView);
  };

  // 1. LOGIN HANDLER
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const email = loginForm.email.trim();
    const password = loginForm.password;

    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({
        email,
        password,
        rememberMe: loginForm.rememberMe
      });
      // Store or clear remembered login information based on checkbox
      try {
        if (loginForm.rememberMe) {
          localStorage.setItem('finagent_remembered_email', email);
          localStorage.setItem('finagent_remember_me', 'true');
        } else {
          localStorage.removeItem('finagent_remembered_email');
          localStorage.setItem('finagent_remember_me', 'false');
        }
      } catch (e) {
        console.warn('Could not persist remembered email:', e);
      }
      setSuccessMsg(res.message || 'Authenticated successfully! Redirecting...');
      setTimeout(() => {
        onAuthSuccess(res.user);
      }, 400);
    } catch (err) {
      setError(err.message || 'Incorrect email or password. New here? Create an account.');
    } finally {
      setLoading(false);
    }
  };

  // 2. SIGN UP HANDLER
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const name = signupForm.name.trim();
    const email = signupForm.email.trim();
    const password = signupForm.password;
    const confirmPassword = signupForm.confirmPassword;

    if (!name || name.length < 2) {
      setError('Please provide your full name (minimum 2 characters).');
      return;
    }
    if (!email || !isValidEmail(email)) {
      setError('Please provide a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/[\d\W_]/.test(password)) {
      setError('Password must contain at least one letter and at least one number or special character.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your password confirmation.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.signup({
        name,
        email,
        password,
        confirmPassword
      });

      setSuccessMsg(res.message || 'Account created successfully! Please sign in with your credentials.');
      setLoginForm(prev => ({ ...prev, email: email, password: '' }));
      setSignupForm({ name: '', email: '', password: '', confirmPassword: '' });
      setView('login');
    } catch (err) {
      setError(err.message || 'Registration failed. This email may already be registered.');
    } finally {
      setLoading(false);
    }
  };

  // 3. FORGOT PASSWORD HANDLER
  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const email = forgotEmail.trim();
    if (!email || !isValidEmail(email)) {
      setError('Please provide a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.forgotPassword({ email });
      setSuccessMsg(`Recovery code generated! Code: ${res.reset_code} (Valid for 15 minutes)`);
      setView('reset');
    } catch (err) {
      setError(err.message || 'Unable to generate reset code.');
    } finally {
      setLoading(false);
    }
  };

  // 4. RESET PASSWORD HANDLER
  const handleResetSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    if (!resetForm.resetCode || resetForm.resetCode.length !== 6) {
      setError('Please enter the 6-digit recovery code.');
      return;
    }
    if (resetForm.newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: forgotEmail.trim(),
        reset_code: resetForm.resetCode.trim(),
        new_password: resetForm.newPassword
      });
      setSuccessMsg(res.message || 'Password reset successfully! Please sign in with your new password.');
      setLoginForm(prev => ({ ...prev, email: forgotEmail.trim(), password: '' }));
      setView('login');
    } catch (err) {
      setError(err.message || 'Password reset failed. Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full bg-[var(--color-bg)] text-[var(--color-text-main)] flex items-center justify-center p-4 sm:p-6 md:p-10 relative overflow-hidden selection:bg-[var(--color-primary)] selection:text-[var(--color-text-main)]"
    >
      {/* Subtle Soft Pastel Ambient Tints */}
      <div className="absolute top-1/4 -left-32 w-[500px] h-[500px] bg-[var(--color-accent-sky)]/50 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-0 w-[550px] h-[550px] bg-[var(--color-accent-peach)]/40 rounded-full blur-[150px] pointer-events-none"></div>

      {/* Main Dual-Pane Container */}
      <div className="relative z-10 max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        
        {/* ================= LEFT HERO SHOWCASE PANE (PROMINENT LARGE FINNY) ================= */}
        <div className="hidden lg:flex lg:col-span-6 flex-col items-center text-center space-y-6">
          
          {/* Logo & Brand Header */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-text-main)] shrink-0">
              <svg className="w-6 h-6 text-[var(--color-text-main)]" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 4h14a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2v2.8h7.6a1 1 0 011 1v2.2a1 1 0 01-1 1H9.2V20H5V4z" fill="currentColor"/>
              </svg>
            </div>
            <div className="text-left">
              <h1
                className="text-[26px] font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-tight"
              >
                FinAgent
              </h1>
              <p className="text-xs font-medium tracking-wide text-[var(--color-text-secondary)]">
                AI-Powered Personal Finance Agent
              </p>
            </div>
          </div>

          {/* Headline */}
          <div className="max-w-md">
            <h2
              className="text-3xl xl:text-4xl font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-tight"
            >
              Master your money with <span className="text-[#4F46A5]">FinAgent</span> & <span className="text-[#6D4FC2]">Finny</span>
            </h2>
          </div>

          {/* ================= PROMINENT LARGE FINNY MASCOT HERO (280-350px) ================= */}
          <div className="relative flex flex-col items-center justify-center pt-2 pb-4">
            
            {/* Contextual Speech Bubble */}
            <div className="mb-4 max-w-sm px-4 py-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-sm relative text-center">
              <p className="text-xs sm:text-sm font-medium text-[var(--color-text-main)] leading-snug">
                {view === 'signup' 
                  ? (signupForm.name.trim().length > 1
                      ? `Yay ${signupForm.name.trim()}! A new financial journey begins. Let's do this together! 🐻✨`
                      : "Yay! A new financial journey begins. Let's do this together! 🐻✨")
                  : view === 'forgot' || view === 'reset'
                  ? "Don't worry! I'll help you regain access to your account! 🛡️"
                  : "Hey! Welcome back. Ready to take control of your finances? 🐻💫"
                }
              </p>
              {/* Downward Speech Bubble Tail */}
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-[var(--color-surface)] border-r border-b border-[var(--color-border)] transform rotate-45"></div>
            </div>

            {/* 3D Large Hero Mascot (320px Desktop) */}
            <div className="relative group">
              <FinnyMascot
                state={view === 'signup' ? 'excited' : 'welcoming'}
                size="hero"
                lookAtForm={true}
                interactive={true}
                className="relative z-10"
              />

              {/* Soft Pastel Pedestal Shadow Under Finny */}
              <div className="w-64 h-10 bg-[var(--color-primary)]/45 rounded-[100%] blur-md -mt-5 mx-auto pointer-events-none"></div>
              <div className="w-44 h-2.5 bg-[var(--color-accent-sky)]/60 rounded-full blur-xs -mt-2 mx-auto pointer-events-none"></div>
            </div>

            {/* Companion Identity Badge */}
            <div className="mt-4 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[11px]">
              <span className="w-2 h-2 rounded-full bg-[var(--color-inflow)] animate-pulse"></span>
              <span className="text-[var(--color-text-main)] font-medium">Finny</span>
            </div>
          </div>
        </div>

        {/* ================= RIGHT CARD PANE ================= */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[440px] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl p-7 sm:p-9 shadow-sm relative">
            
            {/* Mobile Mascot Header (compact responsive 140-160px) */}
            <div className="block lg:hidden text-center mb-6">
              <div className="inline-flex flex-col items-center">
                <div className="mb-2 px-3 py-1.5 bg-[var(--color-sidebar)] border border-[var(--color-border)] rounded-xl text-center max-w-xs">
                  <p className="text-[11px] font-medium text-[var(--color-text-main)]">
                    {view === 'signup' 
                      ? "Yay! Let's build your financial future together! 🐻✨"
                      : "Hey! Welcome back to FinAgent! 🐻💫"}
                  </p>
                </div>
                <FinnyMascot
                  state={view === 'signup' ? 'excited' : 'welcoming'}
                  size="xl"
                  interactive={true}
                />
              </div>
            </div>

            {/* Top Switcher Segmented Control */}
            <div className="bg-[var(--color-sidebar)] p-1 rounded-xl flex items-center border border-[var(--color-border)] mb-6">
              <button
                type="button"
                onClick={() => handleTabSwitch('login')}
                className={`flex-1 py-2 text-center text-xs sm:text-sm rounded-lg font-medium transition-all cursor-pointer ${
                  view === 'login' || view === 'forgot' || view === 'reset'
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] shadow-xs'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('signup')}
                className={`flex-1 py-2 text-center text-xs sm:text-sm rounded-lg font-medium transition-all cursor-pointer ${
                  view === 'signup'
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-text)] shadow-xs'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                }`}
              >
                Create account
              </button>
            </div>

            {/* Error / Success Banners */}
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--color-accent-peach)] border border-[#F5B8A8] text-[var(--color-outflow)] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-[var(--color-outflow)]" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--color-accent-mint)] border border-[#A6E2C6] text-[var(--color-inflow)] text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--color-inflow)]" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ================= VIEW: SIGN IN ================= */}
            {view === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4 sm:space-y-5 text-left">
                {/* Header */}
                <div>
                  <h3 className="text-2xl font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-snug">
                    Welcome back to FinAgent
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-1 leading-relaxed">
                    Sign in to access your private financial dashboard and AI models.
                  </p>
                </div>

                {/* Email Address */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={loginForm.email}
                      onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                      placeholder="name@example.com"
                      required
                      autoComplete="email"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-4 py-3 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                      PASSWORD
                    </label>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('forgot')}
                      className="text-xs text-[#4F46A5] hover:underline font-medium cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      placeholder="At least 8 characters"
                      required
                      autoComplete="current-password"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-16 py-3 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer select-none"
                    >
                      {showLoginPassword ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                </div>

                {/* Remember Me */}
                <div className="flex items-center gap-2 pt-0.5">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={loginForm.rememberMe}
                      onChange={(e) => setLoginForm({ ...loginForm, rememberMe: e.target.checked })}
                      className="w-4 h-4 rounded bg-[var(--color-bg)] border-[var(--color-border-strong)] cursor-pointer accent-[#6D5FD8]"
                    />
                    <span className="text-xs text-[var(--color-text-secondary)] font-normal">
                      Remember me for 7 days
                    </span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3.5 px-4 rounded-xl font-medium text-sm bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-[var(--color-text-main)] border-t-transparent rounded-full animate-spin"></div>
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign in to FinAgent</span>
                  )}
                </button>
              </form>
            )}

            {/* ================= VIEW: SIGN UP ================= */}
            {view === 'signup' && (
              <form onSubmit={handleSignupSubmit} className="space-y-3.5 text-left">
                <div>
                  <h3 className="text-2xl font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-snug">
                    Create account
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-1 leading-relaxed">
                    Register to access your private financial dashboard and AI models.
                  </p>
                </div>

                {/* Full Name */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    FULL NAME
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={signupForm.name}
                      onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })}
                      placeholder="Alex Sharma"
                      required
                      autoComplete="name"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={signupForm.email}
                      onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                      placeholder="name@example.com"
                      required
                      autoComplete="email"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    PASSWORD
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showSignupPassword ? "text" : "password"}
                      value={signupForm.password}
                      onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                      placeholder="At least 8 characters"
                      required
                      autoComplete="new-password"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-16 py-2.5 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword(!showSignupPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer select-none"
                    >
                      {showSignupPassword ? "HIDE" : "SHOW"}
                    </button>
                  </div>

                  {signupForm.password && (
                    <div className="pt-0.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[var(--color-text-secondary)]">Strength:</span>
                        <span className={strength.textColor}>{strength.label}</span>
                      </div>
                      <div className="w-full h-1 bg-[var(--color-border)] rounded-full overflow-hidden flex gap-0.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-full flex-1 transition-all ${
                              step <= strength.score ? strength.color : 'bg-[var(--color-border)]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Confirm Password */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    CONFIRM PASSWORD
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={signupForm.confirmPassword}
                      onChange={(e) => setSignupForm({ ...signupForm, confirmPassword: e.target.value })}
                      placeholder="Re-enter password"
                      required
                      autoComplete="new-password"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-16 py-2.5 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer select-none"
                    >
                      {showConfirmPassword ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-3 py-3.5 px-4 rounded-xl font-medium text-sm bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-[var(--color-text-main)] border-t-transparent rounded-full animate-spin"></div>
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <span>Create FinAgent Account</span>
                  )}
                </button>
              </form>
            )}

            {/* ================= VIEW: FORGOT PASSWORD ================= */}
            {view === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4 text-left">
                <div>
                  <h3 className="text-2xl font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-snug">
                    Reset password
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-1 leading-relaxed">
                    Enter your registered email address to receive a secure 6-digit recovery code.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                      autoComplete="email"
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-4 py-3 outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 rounded-xl font-medium text-sm bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Sending code...' : 'Send Recovery Code'}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('login')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F46A5] hover:underline transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign in</span>
                  </button>
                </div>
              </form>
            )}

            {/* ================= VIEW: RESET PASSWORD ================= */}
            {view === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-3.5 text-left">
                <div>
                  <h3 className="text-2xl font-heading font-bold text-[var(--color-text-main)] tracking-tight leading-snug">
                    Set new password
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-1 leading-relaxed">
                    Enter the 6-digit code sent to <strong className="text-[var(--color-text-main)]">{forgotEmail}</strong>.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    6-DIGIT RECOVERY CODE
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={resetForm.resetCode}
                    onChange={(e) => setResetForm({ ...resetForm, resetCode: e.target.value.replace(/\D/g, '') })}
                    placeholder="123456"
                    required
                    className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-center tracking-[0.3em] font-medium text-lg rounded-xl py-2.5 outline-none transition-all tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    NEW PASSWORD
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showResetPassword ? "text" : "password"}
                      value={resetForm.newPassword}
                      onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                      placeholder="At least 8 characters"
                      required
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-16 py-2.5 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer select-none"
                    >
                      {showResetPassword ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[var(--color-text-secondary)] tracking-wider uppercase">
                    CONFIRM NEW PASSWORD
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      value={resetForm.confirmNewPassword}
                      onChange={(e) => setResetForm({ ...resetForm, confirmNewPassword: e.target.value })}
                      placeholder="Re-enter new password"
                      required
                      className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-focus-ring)] focus:ring-2 focus:ring-[var(--color-primary)]/50 text-[var(--color-text-main)] placeholder-[var(--color-text-secondary)]/65 text-sm rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3.5 px-4 rounded-xl font-medium text-sm bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-text)] border border-[var(--color-border-strong)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Updating Password...' : 'Save New Password & Sign In'}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('login')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F46A5] hover:underline transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign in</span>
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}
