import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, adminToken, applicantToken, onUnauthorized } from './api';

const AuthContext = createContext(null);

export const ADMIN_ROLES = ['super_admin', 'moderator', 'regional_admin'];
export const PARTNER_ROLES = ['partner', 'guide', 'organizer'];

/** Console session: GET /admin/auth/me -> roles (with scope) + permissions -> menu. */
export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [token, setToken] = useState(() => adminToken.get());
  const [expired, setExpired] = useState(false);

  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/admin/auth/me').then((r) => r.user),
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => onUnauthorized(() => {
    adminToken.clear();
    setToken(null);
    setExpired(true);
  }), []);

  const signIn = useCallback((res, remember) => {
    adminToken.set(res.accessToken, remember);
    applicantToken.clear();
    qc.clear();
    qc.setQueryData(['me'], res.user);
    setExpired(false);
    setToken(res.accessToken);
  }, [qc]);

  const signOut = useCallback(() => {
    adminToken.clear();
    qc.clear();
    setToken(null);
  }, [qc]);

  const value = useMemo(() => {
    const user = token ? me.data : null;
    const perms = new Set(user?.permissions || []);
    const roleNames = (user?.roles || []).map((r) => r.role);
    return {
      token,
      user,
      loading: Boolean(token) && me.isLoading,
      error: me.error,
      expired,
      clearExpired: () => setExpired(false),
      signIn,
      signOut,
      can: (p) => perms.has(p),
      hasRole: (...r) => r.some((x) => roleNames.includes(x)),
      roleNames,
      isAdmin: roleNames.some((r) => ADMIN_ROLES.includes(r)),
      isGov: roleNames.includes('gov_viewer') && !roleNames.some((r) => ADMIN_ROLES.includes(r)),
      /** scopeId for a partner-type role (organizer / partner / guide) — sent as organizerId / partnerId. */
      scopeOf: (...roles) => user?.roles?.find((r) => roles.includes(r.role) && r.scopeType === 'partner')?.scopeId || null,
    };
  }, [token, me.data, me.isLoading, me.error, expired, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
