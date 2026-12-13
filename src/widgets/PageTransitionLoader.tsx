import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { useTenantAuth } from '../shared/auth/TenantAuthContext';

const ROUTE_TITLES: Record<string, string> = {
  '/login': 'Institution Sign In | BBLearn+',
  '/app': 'Institution Workspace | BBLearn+',
  '/app/branches': 'Branches | BBLearn+ Institution',
  '/app/roles': 'Roles & Users | BBLearn+ Institution',
  '/app/settings': 'Settings & Types | BBLearn+ Institution',
  '/app/form-builder': 'Profile & Form Builder | BBLearn+ Institution',
  '/app/audit-logs': 'Audit Logs | BBLearn+ Institution',
  '/super-admin/login': 'Super Admin Sign In | BBLearn+',
  '/super-admin': 'Dashboard | BBLearn+ Super Admin',
  '/super-admin/institutions': 'Institutions | BBLearn+ Super Admin',
  '/super-admin/institution-types': 'Institution Types | BBLearn+ Super Admin',
  '/super-admin/databases': 'Tenant Databases | BBLearn+ Super Admin',
  '/super-admin/modules': 'Modules & Plans | BBLearn+ Super Admin',
  '/super-admin/subscriptions': 'Subscriptions | BBLearn+ Super Admin',
  '/super-admin/users': 'Platform Users | BBLearn+ Super Admin',
  '/super-admin/regions': 'Administrative Regions | BBLearn+ Super Admin',
  '/super-admin/system': 'System Controls | BBLearn+ Super Admin',
  '/super-admin/settings': 'Platform Settings | BBLearn+ Super Admin',
  '/super-admin/logs': 'Logs & Activity | BBLearn+ Super Admin',
};

export const PageTransitionLoader: React.FC = () => {
  const location = useLocation();
  const { institution } = useTenantAuth();
  const [visible, setVisible] = useState(true);

  const isTenantRoute = location.pathname.startsWith('/app');
  const cachedLogo = typeof window !== 'undefined' ? localStorage.getItem('bblearn_tenant_logo_url') : null;
  const loaderLogo = isTenantRoute ? (cachedLogo || (institution as any)?.logo_url || '/assets/fav.png') : '/assets/fav.png';
  const loaderLabel = isTenantRoute && institution?.name ? `Loading ${institution.name}...` : 'Loading BBLearn+...';

  useEffect(() => {
    document.title = ROUTE_TITLES[location.pathname] || 'BBLearn+ Platform';
    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 420);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Sleek top progress bar */}
          <motion.div
            key={`bar-${location.pathname}`}
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: 'linear-gradient(90deg, #032DA1 0%, #0E7490 50%, #2E90FA 100%)',
              transformOrigin: 'left',
              zIndex: 10000,
            }}
          />

          {/* Branded page transition overlay */}
          <motion.div
            key={`overlay-${location.pathname}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(248, 250, 252, 0.72)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              zIndex: 9998,
              pointerEvents: 'none',
            }}
          >
            <motion.div
              animate={{ scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: '#FFFFFF',
                border: '1px solid #E5EAF2',
                boxShadow: '0 10px 28px rgba(3, 45, 161, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={loaderLogo}
                alt="Loading"
                style={{ width: isTenantRoute && loaderLogo !== '/assets/fav.png' ? 38 : 32, height: isTenantRoute && loaderLogo !== '/assets/fav.png' ? 38 : 32, objectFit: 'contain', borderRadius: 8 }}
              />
            </motion.div>
            <div style={{ fontSize: 12.5, fontWeight: 500, color: '#032DA1', letterSpacing: 0.3 }}>
              {loaderLabel}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
