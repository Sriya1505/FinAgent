import { createClient } from '@supabase/supabase-js';

// Environment variables for Supabase
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const INVALID_CREDENTIALS_MESSAGE = 'Incorrect email or password. New here? Create an account.';

export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl && 
    supabaseAnonKey && 
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-key')
  );
};

// Initialize the Supabase Client if credentials are provided
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// ============================================================================
// Cryptographic Utility for Strict Local Account Storage (when Supabase env
// vars and Python backend are not configured). Never stores plain-text passwords
// and never auto-creates accounts during Sign In.
// ============================================================================
async function hashPassword(password, salt = 'finagent_salt_2026') {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    const enc = new TextEncoder();
    const data = enc.encode(`${salt}:${password}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `h_${Math.abs(hash)}`;
}

function getStoredUsers() {
  try {
    const raw = localStorage.getItem('finagent_auth_accounts');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredUsers(users) {
  try {
    localStorage.setItem('finagent_auth_accounts', JSON.stringify(users));
  } catch (err) {
    console.warn('Failed saving accounts:', err);
  }
}

function createLocalSessionToken(userId) {
  const nonce = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `fa_session_${btoa(`${userId}|${nonce}`)}`;
}

// ============================================================================
// Strict Authentication Service (Supabase Auth + Strict Local Account Auth)
// ============================================================================
export const supabaseAuth = {
  /**
   * Sign up a new user with email, password, and full name.
   * Strictly rejects duplicate emails and passwords under 8 characters.
   */
  async signUp({ name, email, password }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();

    if (!cleanEmail) {
      throw new Error('Please provide a valid email address.');
    }
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            name: cleanName,
            full_name: cleanName,
          },
        },
      });

      if (error) {
        if (error.message && error.message.toLowerCase().includes('already registered')) {
          throw new Error('This email is already registered. Please sign in instead.');
        }
        throw new Error(error.message);
      }

      // Supabase returns an empty identities array if the email already exists when confirmation is on
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('This email is already registered. Please sign in instead.');
      }

      const user = data.user
        ? {
            user_id: data.user.id,
            id: data.user.id,
            name: cleanName,
            email: cleanEmail,
          }
        : null;

      return {
        user,
        session: data.session,
        needsEmailConfirmation: !data.session,
        message: 'Account created successfully! Please sign in with your credentials.',
      };
    }

    // Strict local cryptographic account registration
    const users = getStoredUsers();
    if (users[cleanEmail]) {
      throw new Error('This email is already registered. Please sign in instead.');
    }

    const salt = `salt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const passwordHash = await hashPassword(password, salt);
    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const newUserRecord = {
      id: userId,
      user_id: userId,
      name: cleanName,
      email: cleanEmail,
      salt,
      passwordHash,
      activeTokens: [],
      createdAt: new Date().toISOString(),
    };

    users[cleanEmail] = newUserRecord;
    saveStoredUsers(users);

    const safeUser = {
      id: userId,
      user_id: userId,
      name: cleanName,
      email: cleanEmail,
    };

    return {
      user: safeUser,
      message: 'Account created successfully! Please sign in with your credentials.',
    };
  },

  /**
   * Log in an existing user with email and password.
   * Strictly verifies account existence and password match. Never auto-creates accounts.
   */
  async signIn({ email, password, rememberMe = true }) {
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    if (isSupabaseConfigured()) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        if (error.message && error.message.includes('Email not confirmed')) {
          throw new Error('Please confirm your email address before signing in.');
        }
        throw new Error(INVALID_CREDENTIALS_MESSAGE);
      }

      if (!data?.user || !data?.session?.access_token) {
        throw new Error(INVALID_CREDENTIALS_MESSAGE);
      }

      const user = {
        user_id: data.user.id,
        id: data.user.id,
        name: data.user.user_metadata?.name || data.user.user_metadata?.full_name || cleanEmail.split('@')[0],
        email: cleanEmail,
      };

      return {
        user,
        session: data.session,
        token: data.session.access_token,
        message: 'Signed in successfully!',
      };
    }

    // Strict local cryptographic verification (registered accounts ONLY)
    const users = getStoredUsers();
    const account = users[cleanEmail];

    if (!account || !account.passwordHash || !account.salt) {
      throw new Error(INVALID_CREDENTIALS_MESSAGE);
    }

    const computedHash = await hashPassword(password, account.salt);
    if (computedHash !== account.passwordHash) {
      throw new Error(INVALID_CREDENTIALS_MESSAGE);
    }

    const safeUser = {
      id: account.id,
      user_id: account.user_id,
      name: account.name,
      email: account.email,
    };

    const token = createLocalSessionToken(account.id);
    account.activeTokens = Array.isArray(account.activeTokens)
      ? [...account.activeTokens.slice(-4), token]
      : [token];
    users[cleanEmail] = account;
    saveStoredUsers(users);

    return {
      user: safeUser,
      token,
      session: { access_token: token, user: safeUser },
      message: 'Signed in successfully!',
    };
  },

  /**
   * Verify a local session token against registered accounts.
   */
  verifyLocalSession(token) {
    if (!token || typeof token !== 'string' || !token.startsWith('fa_session_')) {
      return null;
    }
    try {
      const decoded = atob(token.slice('fa_session_'.length));
      const [userId] = decoded.split('|');
      if (!userId) return null;

      const users = getStoredUsers();
      const account = Object.values(users).find((u) => u && u.id === userId);
      if (!account) return null;

      if (!Array.isArray(account.activeTokens) || !account.activeTokens.includes(token)) {
        return null;
      }

      return {
        token,
        user: {
          id: account.id,
          user_id: account.user_id,
          name: account.name,
          email: account.email,
        },
      };
    } catch {
      return null;
    }
  },

  /**
   * Revoke a local session token on logout.
   */
  revokeLocalSession(token) {
    if (!token || typeof token !== 'string' || !token.startsWith('fa_session_')) {
      return;
    }
    try {
      const users = getStoredUsers();
      let changed = false;
      Object.keys(users).forEach((emailKey) => {
        const acc = users[emailKey];
        if (acc && Array.isArray(acc.activeTokens) && acc.activeTokens.includes(token)) {
          acc.activeTokens = acc.activeTokens.filter((t) => t !== token);
          changed = true;
        }
      });
      if (changed) saveStoredUsers(users);
    } catch {
      // ignore storage errors on logout
    }
  },

  /**
   * Log out the active session.
   */
  async signOut(currentToken = null) {
    if (currentToken) {
      this.revokeLocalSession(currentToken);
    }
    if (isSupabaseConfigured() && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut error:', err);
      }
    }
  },

  /**
   * Retrieve active session and user.
   */
  async getSession() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) return null;

      const user = data.session.user;
      return {
        token: data.session.access_token,
        user: {
          id: user.id,
          user_id: user.id,
          name: user.user_metadata?.name || user.user_metadata?.full_name || user.email.split('@')[0],
          email: user.email,
        },
      };
    }
    return null;
  },

  /**
   * Listen to auth state transitions.
   */
  onAuthStateChange(callback) {
    if (isSupabaseConfigured() && supabase) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (session && session.user) {
          const user = {
            id: session.user.id,
            user_id: session.user.id,
            name: session.user.user_metadata?.name || session.user.user_metadata?.full_name || session.user.email.split('@')[0],
            email: session.user.email,
          };
          callback(event, { user, token: session.access_token });
        } else {
          callback(event, null);
        }
      });
      return () => subscription.unsubscribe();
    }
    return () => {};
  },
};
