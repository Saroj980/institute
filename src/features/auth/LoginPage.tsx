import React, { useState } from 'react';
import {
  ArrowRightOutlined,
  BankOutlined,
  LockOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, Checkbox, Divider, Form, Input, Tag, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../shared/auth/AuthContext';
import { notify } from '../../widgets';
import { AuthSplitLayout } from './AuthSplitLayout';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (values: { email: string; password: string }) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(values.email, values.password);
      notify.success('Signed In', 'Welcome to BBLearn+ Super Admin Control Panel.');
      navigate('/super-admin', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      headline="A Complete Education Management Platform"
      subheadline="Super Admin Control Plane for Schools, Institutes and TECS"
    >
      <Card
        style={{
          borderRadius: 22,
          border: 'none',
          boxShadow: '0 24px 60px rgba(0, 12, 48, 0.32)',
        }}
        styles={{ body: { padding: '32px 32px 26px' } }}
      >
        <div style={{ marginBottom: 22 }}>
          <Tag color="blue" icon={<SafetyCertificateOutlined />} style={{ borderRadius: 6, marginBottom: 10 }}>
            Super Admin Control Panel
          </Tag>
          <Typography.Title level={2} style={{ margin: '0 0 4px', fontSize: 28 }}>
            Welcome Back
          </Typography.Title>
          <Typography.Text type="secondary">
            Sign in to your platform administrator account
          </Typography.Text>
        </div>

        {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}

        <Form
          layout="vertical"
          requiredMark={false}
          onFinish={onFinish}
          initialValues={{ email: 'superadmin@bblearnplus.com', remember: true }}
        >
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
              placeholder="superadmin@bblearnplus.com"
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
        <Link to="/login">
          <Button block size="large" icon={<BankOutlined />} style={{ height: 44, borderRadius: 10 }}>
            Sign in to School / Institution
          </Button>
        </Link>
      </Card>
    </AuthSplitLayout>
  );
};
