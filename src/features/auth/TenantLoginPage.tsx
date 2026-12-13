import React, { useEffect, useState } from 'react';
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  BankOutlined,
  CheckCircleFilled,
  ControlOutlined,
  LockOutlined,
  MailOutlined,
  SearchOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Alert, AutoComplete, Button, Card, Checkbox, Divider, Form, Input, Space, Tag, Typography } from 'antd';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { useTenantAuth } from '../../shared/auth/TenantAuthContext';
import { notify } from '../../widgets';
import { AuthSplitLayout } from './AuthSplitLayout';

interface DirectoryItem {
  uuid: string;
  code: string;
  name: string;
  type: { code: string; name: string } | null;
  location: string;
}

const TYPE_STYLE: Record<string, { bg: string; color: string; icon: React.ReactNode }> = {
  school: { bg: '#EEF2FF', color: '#032DA1', icon: <BankOutlined /> },
  institute: { bg: '#FEF3C7', color: '#D97706', icon: <AppstoreOutlined /> },
  tecs: { bg: '#F3E8FF', color: '#7C3AED', icon: <SettingOutlined /> },
  college: { bg: '#E0F2FE', color: '#0284C7', icon: <BankOutlined /> },
  ctevt: { bg: '#DCFCE7', color: '#15803D', icon: <SettingOutlined /> },
};

export const TenantLoginPage: React.FC = () => {
  const { resolveInstitution, login } = useTenantAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'select'>('login');
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedInstitution, setSelectedInstitution] = useState<DirectoryItem | null>(null);
  const [dirSearch, setDirSearch] = useState('');
  const [selectedDirCode, setSelectedDirCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const suggestionsQuery = useQuery({
    queryKey: ['tenant-suggestions', debouncedSearch],
    queryFn: async () =>
      (
        await tenantClient.get<{ data: DirectoryItem[] }>('/tenant/directory', {
          params: { search: debouncedSearch || undefined },
        })
      ).data.data,
  });

  const directoryQuery = useQuery({
    queryKey: ['tenant-directory', dirSearch],
    enabled: mode === 'select',
    queryFn: async () =>
      (
        await tenantClient.get<{ data: DirectoryItem[] }>('/tenant/directory', {
          params: { search: dirSearch || undefined },
        })
      ).data.data,
  });

  const handleLogin = async (values: { institution_code: string; email: string; password: string }) => {
    if (!selectedInstitution) {
      setError('Please search and select your institution from the suggestions.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const resolved = await resolveInstitution(selectedInstitution.code);
      await login(resolved.code, values.email, values.password);
      notify.success('Institution Session Ready', `Signed in to ${resolved.name} (${resolved.code}).`);
      navigate('/app', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to sign in. Check institution code and credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'select') {
    const items = directoryQuery.data || [];
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'linear-gradient(180deg, #E8F0FE 0%, #F8FAFC 65%, #DBEAFE 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 16px',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          style={{ width: '100%', maxWidth: 480 }}
        >
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <img src="/assets/logo.png" alt="BBLearn+" style={{ height: 42, marginBottom: 6 }} />
          </div>

          <Card
            style={{
              borderRadius: 20,
              borderColor: '#E2E8F0',
              boxShadow: '0 18px 46px rgba(3, 45, 161, 0.08)',
            }}
            styles={{ body: { padding: 28 } }}
          >
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <Typography.Title level={3} style={{ margin: '0 0 6px' }}>
                Select Your Institution
              </Typography.Title>
              <Typography.Text type="secondary">
                Choose an active institution to continue to sign in.
              </Typography.Text>
            </div>

            <Input
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              placeholder="Search school name or code..."
              size="large"
              allowClear
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
              style={{ height: 44, borderRadius: 10, marginBottom: 16 }}
            />

            <div style={{ display: 'grid', gap: 10, marginBottom: 20, maxHeight: 300, overflowY: 'auto' }}>
              {items.map((inst) => {
                const selected = selectedDirCode === inst.code;
                const badge = TYPE_STYLE[inst.type?.code || 'school'] || TYPE_STYLE.school;
                return (
                  <motion.div
                    key={inst.code}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setSelectedDirCode(inst.code)}
                    style={{
                      border: `1.5px solid ${selected ? '#032DA1' : '#E5EAF2'}`,
                      background: selected ? '#F4F7FF' : '#FFFFFF',
                      borderRadius: 12,
                      padding: '12px 14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <Space size={12}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          background: badge.bg,
                          color: badge.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                        }}
                      >
                        {badge.icon}
                      </div>
                      <div>
                        <Typography.Text strong style={{ display: 'block', fontSize: 14 }}>
                          {inst.name}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {inst.type?.name || 'Institution'} • {inst.code}
                          {inst.location ? ` | ${inst.location}` : ''}
                        </Typography.Text>
                      </div>
                    </Space>
                    {selected ? (
                      <CheckCircleFilled style={{ color: '#032DA1', fontSize: 20 }} />
                    ) : (
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: '1.5px solid #CBD5E1',
                          display: 'inline-block',
                        }}
                      />
                    )}
                  </motion.div>
                );
              })}
            </div>

            <Button
              type="primary"
              block
              size="large"
              disabled={!selectedDirCode}
              icon={<ArrowRightOutlined />}
              iconPosition="end"
              style={{ height: 46, borderRadius: 10, fontWeight: 600 }}
              onClick={() => {
                const picked = items.find((i) => i.code === selectedDirCode) || null;
                setSelectedInstitution(picked);
                setSearchText(picked ? `${picked.name} (${picked.code})` : selectedDirCode);
                form.setFieldValue('institution_code', selectedDirCode);
                setMode('login');
              }}
            >
              Continue
            </Button>
          </Card>
        </motion.div>
      </div>
    );
  }

  const autoCompleteOptions = (suggestionsQuery.data || []).map((inst) => ({
    value: inst.code,
    institution: inst,
    label: (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '2px 0' }}>
        <div>
          <Typography.Text strong style={{ display: 'block', fontSize: 13 }}>
            {inst.name}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
            {inst.type?.name || 'Institution'}
            {inst.location ? ` • ${inst.location}` : ''}
          </Typography.Text>
        </div>
        <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
          {inst.code}
        </Tag>
      </div>
    ),
  }));

  return (
    <AuthSplitLayout
      headline="A Complete Education Management Platform"
      subheadline="for Schools, Institutes and TECS"
    >
      <Card
        style={{
          borderRadius: 22,
          border: 'none',
          boxShadow: '0 24px 60px rgba(0, 12, 48, 0.32)',
        }}
        styles={{ body: { padding: '32px 32px 26px' } }}
      >
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Tag color="cyan" icon={<BankOutlined />} style={{ borderRadius: 6, margin: 0 }}>
              Institution Portal
            </Tag>
            <Button type="link" size="small" onClick={() => setMode('select')} style={{ padding: 0 }}>
              Browse All →
            </Button>
          </div>
          <Typography.Title level={2} style={{ margin: '0 0 4px', fontSize: 28 }}>
            Welcome Back
          </Typography.Title>
          <Typography.Text type="secondary">Sign in to your institution account</Typography.Text>
        </div>

        {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}

        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={handleLogin}
          initialValues={{
            remember: true,
          }}
        >
          <Form.Item
            label="Search & Select Institution"
            name="institution_code"
            rules={[
              {
                validator: () =>
                  selectedInstitution
                    ? Promise.resolve()
                    : Promise.reject(new Error('Please search and select an institution from the list')),
              },
            ]}
            style={{ marginBottom: selectedInstitution ? 10 : 18 }}
          >
            <AutoComplete
              options={autoCompleteOptions}
              value={searchText}
              onSearch={(val) => {
                setSearchText(val);
                setSelectedInstitution(null);
              }}
              onChange={(val) => {
                setSearchText(val);
                if (!val) {
                  setSelectedInstitution(null);
                }
              }}
              onSelect={(code, option: any) => {
                setSearchText(`${option.institution.name} (${code})`);
                setSelectedInstitution(option.institution);
                form.setFieldValue('institution_code', code);
              }}
              notFoundContent={
                suggestionsQuery.isFetching ? 'Searching institutions...' : 'No matching school or code found'
              }
            >
              <Input
                prefix={<SearchOutlined style={{ color: '#64748B' }} />}
                placeholder="Type school name or code to select..."
                size="large"
                allowClear
                autoComplete="off"
                style={{ height: 44, borderRadius: 10 }}
              />
            </AutoComplete>
          </Form.Item>

          {selectedInstitution && (
            <div
              style={{
                background: '#EEF2FF',
                border: '1px solid #C7D7FE',
                borderRadius: 10,
                padding: '8px 12px',
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Space size={8}>
                <CheckCircleFilled style={{ color: '#12B76A' }} />
                <Typography.Text strong style={{ fontSize: 12.5 }}>
                  {selectedInstitution.name}
                </Typography.Text>
              </Space>
              <Tag color="blue" style={{ margin: 0 }}>
                {selectedInstitution.code}
              </Tag>
            </div>
          )}

          <Form.Item
            label="Username or Email"
            name="email"
            rules={[
              { required: true, message: 'Email is required' },
              { type: 'email', message: 'Enter a valid email' },
            ]}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#64748B' }} />}
              placeholder="Enter institution email"
              size="large"
              style={{ height: 44, borderRadius: 10 }}
            />
          </Form.Item>

          <Form.Item
            label="Password"
            name="password"
            rules={[{ required: true, message: 'Password is required' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#64748B' }} />}
              placeholder="••••••••"
              size="large"
              style={{ height: 44, borderRadius: 10 }}
            />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <Form.Item name="remember" valuePropName="checked" noStyle>
              <Checkbox>Remember me</Checkbox>
            </Form.Item>
            <Typography.Link style={{ fontSize: 13 }}>Forgot password?</Typography.Link>
          </div>

          <Button
            type="primary"
            htmlType="submit"
            block
            size="large"
            loading={submitting}
            icon={<ArrowRightOutlined />}
            iconPosition="end"
            style={{ height: 46, borderRadius: 10, fontWeight: 600 }}
          >
            Sign In
          </Button>
        </Form>

        <Divider style={{ margin: '20px 0 14px' }}>or switch portal</Divider>
        <Link to="/super-admin/login">
          <Button block size="large" icon={<ControlOutlined />} style={{ height: 44, borderRadius: 10 }}>
            Super Admin Control Panel
          </Button>
        </Link>
      </Card>
    </AuthSplitLayout>
  );
};
