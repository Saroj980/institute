import React, { useEffect, useState } from 'react';
import { BellOutlined, CalendarOutlined, MailOutlined, RobotOutlined, SendOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, NepaliCalendarPreviewWidget, notify } from '../../widgets';

export const PlatformSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [aiForm] = Form.useForm();
  const [mailForm] = Form.useForm();
  const [pushForm] = Form.useForm();
  const [calendarForm] = Form.useForm();

  const [testEmail, setTestEmail] = useState('superadmin@bblearnplus.com');
  const [testPushToken, setTestPushToken] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['platform-settings'],
    queryFn: async () => (await apiClient.get<{ data: any }>('/settings')).data.data,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      aiForm.setFieldsValue(settingsQuery.data.ai);
      mailForm.setFieldsValue(settingsQuery.data.mail);
      pushForm.setFieldsValue(settingsQuery.data.push);
      calendarForm.setFieldsValue(settingsQuery.data.calendar);
    }
  }, [settingsQuery.data, aiForm, mailForm, pushForm, calendarForm]);

  const saveMutation = useMutation({
    mutationFn: async ({ group, values }: { group: 'ai' | 'mail' | 'push' | 'calendar'; values: any }) =>
      (await apiClient.put(`/settings/${group}`, values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['platform-settings'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save settings'),
  });

  const testAiMutation = useMutation({
    mutationFn: async () => (await apiClient.post('/settings/ai/test')).data,
    onSuccess: (res) => notify.fromApiResponse(res),
    onError: (err: any) => notify.error('AI Test Failed', err?.response?.data?.message || 'AI check failed'),
  });

  const testMailMutation = useMutation({
    mutationFn: async (email: string) => (await apiClient.post('/settings/mail/test', { test_email: email })).data,
    onSuccess: (res) => notify.fromApiResponse(res),
    onError: (err: any) => notify.error('Mail Test Failed', err?.response?.data?.message || 'Mail dispatch failed'),
  });

  const testPushMutation = useMutation({
    mutationFn: async (token: string) =>
      (await apiClient.post('/settings/push/test', { target_token: token || undefined })).data,
    onSuccess: (res) => notify.fromApiResponse(res),
    onError: (err: any) => notify.error('Push Test Failed', err?.response?.data?.message || 'Push check failed'),
  });

  if (settingsQuery.isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const data = settingsQuery.data;

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Platform Settings (AI, Mail & Push Notifications)
        </Typography.Title>
        <Typography.Text type="secondary">
          Configure encrypted integration credentials and run live verification tests from the Control Panel.
        </Typography.Text>
      </div>

      <AnimatedCard>
        <Tabs
          items={[
            {
              key: 'ai',
              label: (
                <span>
                  <RobotOutlined /> AI Integration
                </span>
              ),
              children: (
                <Form
                  form={aiForm}
                  layout="vertical"
                  onFinish={(values) => saveMutation.mutate({ group: 'ai', values })}
                >
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item label="Enable AI Capabilities" name="enabled" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item label="Require Human Oversight" name="require_human_review" valuePropName="checked">
                        <Switch />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item label="Monthly Cost Budget (USD)" name="monthly_budget_usd">
                        <InputNumber min={1} max={10000} style={{ width: '100%' }} />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item label="AI Provider" name="provider">
                        <Select
                          options={[
                            { value: 'gemini', label: 'Google Gemini' },
                            { value: 'openai', label: 'OpenAI' },
                            { value: 'anthropic', label: 'Anthropic Claude' },
                            { value: 'custom', label: 'Custom OpenAI-Compatible' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item label="Default Model" name="model">
                        <Input placeholder="e.g. gemini-2.5-flash" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item
                        label={
                          <Space>
                            <span>API Key</span>
                            {data?.ai?.has_api_key && <Tag color="success">Saved (Encrypted)</Tag>}
                          </Space>
                        }
                        name="api_key"
                      >
                        <Input.Password placeholder="Leave blank to keep existing key" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Space>
                    <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
                      Save AI Settings
                    </Button>
                    <Button
                      icon={<SendOutlined />}
                      loading={testAiMutation.isPending}
                      onClick={() => testAiMutation.mutate()}
                    >
                      Test AI Configuration
                    </Button>
                  </Space>
                </Form>
              ),
            },
            {
              key: 'mail',
              label: (
                <span>
                  <MailOutlined /> Mail / SMTP
                </span>
              ),
              children: (
                <>
                  <Form
                    form={mailForm}
                    layout="vertical"
                    onFinish={(values) => saveMutation.mutate({ group: 'mail', values })}
                  >
                    <Row gutter={16}>
                      <Col xs={24} md={8}>
                        <Form.Item label="Mail Driver" name="mailer">
                          <Select
                            options={[
                              { value: 'smtp', label: 'SMTP' },
                              { value: 'log', label: 'Laravel Log (Local Dev)' },
                              { value: 'ses', label: 'Amazon SES' },
                              { value: 'mailgun', label: 'Mailgun' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={10}>
                        <Form.Item label="SMTP Host" name="host">
                          <Input placeholder="smtp.gmail.com / sandbox.smtp.mailtrap.io" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={6}>
                        <Form.Item label="SMTP Port" name="port">
                          <InputNumber min={1} max={65535} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col xs={24} md={8}>
                        <Form.Item label="Username" name="username">
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item
                          label={
                            <Space>
                              <span>Password</span>
                              {data?.mail?.has_password && <Tag color="success">Saved (Encrypted)</Tag>}
                            </Space>
                          }
                          name="password"
                        >
                          <Input.Password placeholder="Leave blank to keep existing" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item label="Encryption" name="encryption">
                          <Select
                            options={[
                              { value: 'tls', label: 'TLS' },
                              { value: 'ssl', label: 'SSL' },
                              { value: 'none', label: 'None' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item label="From Email Address" name="from_address">
                          <Input placeholder="noreply@bblearnplus.com" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item label="From Name" name="from_name">
                          <Input placeholder="BBLearn+ Platform" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
                      Save Mail Settings
                    </Button>
                  </Form>

                  <Divider>Send Test Email</Divider>
                  <Space.Compact style={{ width: '100%', maxWidth: 480 }}>
                    <Input
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="recipient@example.com"
                    />
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      loading={testMailMutation.isPending}
                      onClick={() => testMailMutation.mutate(testEmail)}
                    >
                      Send Test Mail
                    </Button>
                  </Space.Compact>
                </>
              ),
            },
            {
              key: 'push',
              label: (
                <span>
                  <BellOutlined /> Push Notifications
                </span>
              ),
              children: (
                <>
                  <Form
                    form={pushForm}
                    layout="vertical"
                    onFinish={(values) => saveMutation.mutate({ group: 'push', values })}
                  >
                    <Row gutter={16}>
                      <Col xs={24} md={8}>
                        <Form.Item label="Enable Push Notifications" name="enabled" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item label="Push Provider" name="provider">
                          <Select
                            options={[
                              { value: 'fcm', label: 'Firebase Cloud Messaging (FCM)' },
                              { value: 'onesignal', label: 'OneSignal' },
                              { value: 'expo', label: 'Expo Push' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item label="Project / App ID" name="project_id">
                          <Input placeholder="bblearnplus-prod" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item label="Client App ID" name="app_id">
                          <Input placeholder="Optional web/mobile app ID" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          label={
                            <Space>
                              <span>Server Key / Service Token</span>
                              {data?.push?.has_server_key && <Tag color="success">Saved (Encrypted)</Tag>}
                            </Space>
                          }
                          name="server_key"
                        >
                          <Input.Password placeholder="Leave blank to keep existing" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
                      Save Push Settings
                    </Button>
                  </Form>

                  <Divider>Test Push Notification</Divider>
                  <Space.Compact style={{ width: '100%', maxWidth: 520 }}>
                    <Input
                      value={testPushToken}
                      onChange={(e) => setTestPushToken(e.target.value)}
                      placeholder="Optional device token or leave blank for test topic"
                    />
                    <Button
                      type="primary"
                      icon={<SendOutlined />}
                      loading={testPushMutation.isPending}
                      onClick={() => testPushMutation.mutate(testPushToken)}
                    >
                      Test Push
                    </Button>
                  </Space.Compact>
                </>
              ),
            },
            {
              key: 'calendar',
              label: (
                <span>
                  <CalendarOutlined /> Nepali Calendar (BS/AD)
                </span>
              ),
              children: (
                <>
                  <Form
                    form={calendarForm}
                    layout="vertical"
                    onFinish={(values) => saveMutation.mutate({ group: 'calendar', values })}
                  >
                    <Row gutter={16}>
                      <Col xs={24} md={8}>
                        <Form.Item label="Default Calendar Mode" name="mode">
                          <Select
                            options={[
                              { value: 'dual', label: 'BS + AD Dual (Recommended)' },
                              { value: 'bs_primary', label: 'Nepali BS Primary' },
                              { value: 'ad_primary', label: 'English AD Primary' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item label="Fiscal Year Start Month" name="fiscal_year_start_month">
                          <Select
                            options={[
                              { value: 'Shrawan', label: 'Shrawan (Nepal Fiscal)' },
                              { value: 'Baisakh', label: 'Baisakh (Academic)' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item label="Nepali Unicode Numerals" name="nepali_numerals" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Button type="primary" htmlType="submit" loading={saveMutation.isPending}>
                      Save Calendar Settings
                    </Button>
                  </Form>

                  <Divider>Nepali Calendar Live Preview</Divider>
                  <NepaliCalendarPreviewWidget />
                </>
              ),
            },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
