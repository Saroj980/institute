import React from 'react';
import { Card, type CardProps } from 'antd';
import { motion } from 'framer-motion';

export const AnimatedPage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 18, scale: 0.99 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

export const StaggerGrid: React.FC<{ children: React.ReactNode; delay?: number }> = ({
  children,
  delay = 0.05,
}) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={{
      hidden: {},
      visible: {
        transition: {
          staggerChildren: 0.06,
          delayChildren: delay,
        },
      },
    }}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 16, scale: 0.98 },
      visible: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
      },
    }}
    whileHover={{ y: -3, transition: { duration: 0.18 } }}
  >
    {children}
  </motion.div>
);

export const AnimatedCard: React.FC<CardProps & { hoverLift?: boolean }> = ({
  hoverLift = false,
  children,
  style,
  ...rest
}) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
    whileHover={hoverLift ? { y: -3, transition: { duration: 0.18 } } : undefined}
  >
    <Card
      style={{
        borderRadius: 12,
        borderColor: '#e5e3ef',
        boxShadow: '0 2px 10px rgba(36, 22, 101, 0.03)',
        ...style,
      }}
      {...rest}
    >
      {children}
    </Card>
  </motion.div>
);

export const AnimatedSection: React.FC<{ children: React.ReactNode; delay?: number }> = ({
  children,
  delay = 0.08,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);
