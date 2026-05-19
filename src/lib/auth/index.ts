/**
 * Authentication Module
 * 
 * Central export point for all authentication functionality.
 * Implements Twitter/X OAuth 2.0 integration with JWT token management.
 */

// Server-side authentication functions
export {
  getTwitterOAuthConfig,
  initiateTwitterOAuth,
  handleOAuthCallback,
  getCurrentUser,
  refreshAuthToken,
  logout,
  isSessionValid,
  getSessionExpiration,
  type AuthResult,
  type TwitterOAuthConfig,
} from './twitter-oauth'

// Client-side authentication functions
export {
  signInWithTwitter,
  signOut,
  isAuthenticated,
  onAuthStateChange,
  refreshSession,
  getSession,
  type ClientAuthResult,
} from './twitter-oauth-client'

// JWT token management
export {
  getTokenInfo,
  validateToken,
  refreshToken,
  ensureValidToken,
  revokeTokens,
  getTimeUntilExpiration,
  willExpireSoon,
  getFormattedExpiration,
  SESSION_CONFIG,
  type TokenInfo,
  type TokenValidation,
} from './jwt-manager'

// Authentication context and hooks
export {
  AuthProvider,
  useAuth,
} from './auth-context'

// Note: useRequireAuth and useRedirectIfAuthenticated have been removed
// Use useAuth() hook and check user/loading state directly in components
