import React from 'react';
import { AppstoreOutlined, FormOutlined, SettingOutlined } from '@ant-design/icons';
import { Button, Space, Tag, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatedCard, AnimatedPage } from '../../widgets';

const MODULE_META: Record<string, { title: string; phase: string; description: string }> = {
  admissions: {
    title: 'Admissions & Applicants',
    phase: 'Unit 2.4 (Next in Phase 2)',
    description: '15-step Student Admission workflow, dynamic profile capture, document review, and student number generation.',
  },
  students: {
    title: 'Student Directory & Lifecycle',
    phase: 'Unit 2.3 (Phase 2)',
    description: 'Canonical Person identity, student profiles, guardian linking, and branch enrollment.',
  },
  staff: {
    title: 'Instructors & Staff',
    phase: 'Unit 2.3 (Phase 2)',
    description: 'Instructor qualifications, availability, and non-teaching staff HR profiles.',
  },
  academics: {
    title: 'Academics, Programs & Batches',
    phase: 'Unit 2.4 / Phase 3',
    description: 'Course–Batch–Session engine, classes/sections, lesson plans, and BS/AD academic calendar.',
  },
  attendance: {
    title: 'Attendance Management',
    phase: 'Phase 3',
    description: 'Daily, period, and session attendance for students and instructors.',
  },
  exams: {
    title: 'Examinations & Results',
    phase: 'Phase 3',
    description: 'Exam schedules, marks entry, grading rules, and PDF marksheets/transcripts.',
  },
  notices: {
    title: 'Notices & Communication',
    phase: 'Phase 3',
    description: 'Institution notices, parent/student announcements, and push/email notifications.',
  },
  finance: {
    title: 'Fees & Finance',
    phase: 'Phase 3',
    description: 'Fee structures, installments, receipts, and payment reconciliation.',
  },
  library: {
    title: 'Library & Inventory',
    phase: 'Phase 3',
    description: 'Book catalog, issue/return, and campus asset tracking.',
  },
};

export const TenantModulePlaceholderPage: React.FC = () => {
  const { moduleKey = 'academics' } = useParams();
  const navigate = useNavigate();
  const meta = MODULE_META[moduleKey] || {
    title: moduleKey.toUpperCase(),
    phase: 'Phase 2 / 3',
    description: 'Module workspace is enabled in your institution navigation.',
  };

  return (
    <AnimatedPage>
      <AnimatedCard>
        <Space direction="vertical" size={12}>
          <Tag color="blue" icon={<AppstoreOutlined />}>{meta.phase}</Tag>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {meta.title}
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ maxWidth: 640, margin: 0 }}>
            {meta.description}
          </Typography.Paragraph>
          <Space>
            <Button type="primary" icon={<FormOutlined />} onClick={() => navigate('/app/form-builder')}>
              Configure Profile Fields
            </Button>
            <Button icon={<SettingOutlined />} onClick={() => navigate('/app/settings')}>
              Institution Settings & Types
            </Button>
          </Space>
        </Space>
      </AnimatedCard>
    </AnimatedPage>
  );
};
