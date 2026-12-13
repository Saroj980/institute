import React, { useEffect, useState } from 'react';
import {
  BankOutlined,
  BookOutlined,
  WalletOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Col, Row, Typography } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';

interface AuthSplitLayoutProps {
  headline: string;
  subheadline: string;
  children: React.ReactNode;
}

const PILLARS = [
  {
    key: 'academic',
    label: 'Academic',
    icon: <BookOutlined />,
    subtitle: 'BS/AD Calendar, Curriculum, Attendance & Examination workflows.',
  },
  {
    key: 'admin',
    label: 'Administration',
    icon: <BankOutlined />,
    subtitle: 'Isolated multi-tenant databases, RBAC & institution lifecycle.',
  },
  {
    key: 'finance',
    label: 'Finance',
    icon: <WalletOutlined />,
    subtitle: 'Fee structures, automated billing, receipts & reconciliation.',
  },
  {
    key: 'learning',
    label: 'Learning',
    icon: <SafetyCertificateOutlined />,
    subtitle: 'LMS courses, OJT tracking, competency & tracer studies.',
  },
];

export const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({
  headline,
  subheadline,
  children,
}) => {
  const [activePillar, setActivePillar] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActivePillar((prev) => (prev + 1) % PILLARS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundImage: 'url(/assets/auth-login.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'left bottom',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#032DA1',
        display: 'flex',
        alignItems: 'stretch',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Branded backdrop blur + royal-blue gradient overlay over campus image */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(105deg, rgba(2, 20, 74, 0.68) 0%, rgba(3, 45, 161, 0.42) 52%, rgba(2, 18, 66, 0.56) 100%)',
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
          pointerEvents: 'none',
        }}
      />

      <Row
        style={{
          width: '100%',
          minHeight: '100vh',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* Left Brand & Campus Showcase */}
        <Col
          xs={0}
          lg={12}
          xl={13}
          style={{
            color: '#FFFFFF',
            padding: '44px 52px 36px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            style={{ maxWidth: 500 }}
          >
            <img
              src="/assets/logo-light.png"
              alt="BBLearn+"
              style={{ height: 42, objectFit: 'contain', marginBottom: 28 }}
            />

            <Typography.Title
              level={1}
              style={{
                color: '#FFFFFF',
                fontSize: 'clamp(30px, 3.2vw, 44px)',
                lineHeight: 1.14,
                letterSpacing: '-0.02em',
                margin: '0 0 12px',
                fontWeight: 700,
                textShadow: '0 2px 14px rgba(0, 14, 58, 0.45)',
              }}
            >
              {headline}
            </Typography.Title>

            <Typography.Paragraph
              style={{
                color: 'rgba(255, 255, 255, 0.92)',
                fontSize: 16,
                lineHeight: 1.55,
                margin: '0 0 10px',
                textShadow: '0 1px 8px rgba(0, 14, 58, 0.4)',
              }}
            >
              {subheadline}
            </Typography.Paragraph>

            <AnimatePresence mode="wait">
              <motion.div
                key={PILLARS[activePillar].key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
                style={{
                  marginTop: 18,
                  paddingLeft: 16,
                  borderLeft: '3px solid #60A5FA',
                  minHeight: 56,
                }}
              >
                <div
                  style={{
                    color: '#FFFFFF',
                    fontSize: 18,
                    fontWeight: 600,
                    lineHeight: 1.3,
                    marginBottom: 4,
                  }}
                >
                  {PILLARS[activePillar].label}
                </div>
                <div
                  style={{
                    color: 'rgba(255, 255, 255, 0.88)',
                    fontSize: 15,
                    lineHeight: 1.55,
                  }}
                >
                  {PILLARS[activePillar].subtitle}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.12 }}
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              {PILLARS.map((pillar, idx) => {
                const isActive = idx === activePillar;
                return (
                  <button
                    key={pillar.key}
                    type="button"
                    onClick={() => setActivePillar(idx)}
                    style={{
                      background: isActive ? 'rgba(255,255,255,0.26)' : 'rgba(2, 18, 64, 0.48)',
                      border: `1px solid ${
                        isActive ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.28)'
                      }`,
                      backdropFilter: 'blur(8px)',
                      borderRadius: 12,
                      padding: '8px 14px',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      fontWeight: isActive ? 600 : 400,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <span>{pillar.icon}</span>
                    <span>{pillar.label}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {PILLARS.map((p, idx) => (
                <motion.span
                  key={p.key}
                  animate={{
                    width: idx === activePillar ? 22 : 7,
                    opacity: idx === activePillar ? 1 : 0.5,
                  }}
                  transition={{ duration: 0.25 }}
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: '#FFFFFF',
                    display: 'inline-block',
                  }}
                />
              ))}
            </div>
          </motion.div>
        </Col>

        {/* Right Floating Sign-In Card */}
        <Col
          xs={24}
          lg={12}
          xl={11}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '32px 24px',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ width: '100%', maxWidth: 440 }}
          >
            {children}
          </motion.div>
        </Col>
      </Row>
    </div>
  );
};
