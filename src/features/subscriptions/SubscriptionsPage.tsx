import React, { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Col, Form, InputNumber, Modal, Row, Select, Switch, Table, Tag, Typography } from 'antd';
import { apiClient } from '../../shared/api/client';
import {
  AnimatedCard,
  AnimatedPage,
  DistributionInfographic,
  DualDateText,
  RingStatInfographic,
  StatusBadge,
  notify,
} from '../../widgets';

export const SubscriptionsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [assignOpen, setAssignOpen] = useState(false);
  const [form] = Form.useForm();

  const subsQuery = useQuery({
    queryKey: ['subscriptions'],
    queryFn: async () => (await apiClient.get<{ data: any[] }>('/subscriptions')).data.data,
  });

  const institutionsQuery = useQuery({
    queryKey: ['institutions-list-all'],
    queryFn: async () => (await apiClient.get('/institutions')).data.data,
  });

  const catalogueQuery = useQuery({
    queryKey: ['module-catalogue'],
    queryFn: async () => (await apiClient.get<{ plans: any[] }>('/catalogue/modules')).data,
  });

  const assignMutation = useMutation({
    mutationFn: async (values: any) => (await apiClient.post('/subscriptions/assign', values)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAssignOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
    onError: (err: any) => notify.error('Assign Failed', err?.response?.data?.message || 'Unable to assign plan'),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      (await apiClient.patch(`/subscriptions/${id}/status`, { status })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    },
  });

  const subs = subsQuery.data || [];
  const activeSubs = subs.filter((s: any) => s.status === 'active').length;
  const trialSubs = subs.filter((s: any) => s.status === 'trial').length;
  const suspendedSubs = subs.filter((s: any) => s.status === 'suspended').length;
  const expiredSubs = subs.filter((s: any) => s.status === 'expired').length;
  const activeSubPct = subs.length > 0 ? (activeSubs / subs.length) * 100 : 100;

  return (
    <AnimatedPage>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Institution Subscriptions
          </Typography.Title>
          <Typography.Text type="secondary">
            Assign plans, manage renewals, and synchronize module entitlements for institutions.
          </Typography.Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            form.setFieldsValue({ status: 'active', duration_months: 12, sync_modules: true });
            setAssignOpen(true);
          }}
        >
          Assign / Renew Subscription
        </Button>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <RingStatInfographic
            title="Active Subscriptions"
            percent={activeSubPct}
            caption={`${activeSubs} of ${subs.length} subscriptions active`}
            strokeColor="#7C3AED"
          />
        </Col>
        <Col xs={24} md={16}>
          <DistributionInfographic
            title="Subscription Lifecycle Breakdown"
            subtitle="Active, trial, suspended, and expired institution plans"
            segments={[
              { label: 'Active', count: activeSubs, color: '#12B76A' },
              { label: 'Trial', count: trialSubs, color: '#2E90FA' },
              { label: 'Suspended', count: suspendedSubs, color: '#F04438' },
              { label: 'Expired', count: expiredSubs, color: '#64748B' },
            ]}
          />
        </Col>
      </Row>

      <AnimatedCard>
        <Table
          rowKey="id"
          loading={subsQuery.isLoading}
          dataSource={subsQuery.data || []}
          columns={[
            { title: 'Code', dataIndex: 'institution_code', render: (c) => <Tag color="blue">{c}</Tag> },
            { title: 'Institution', dataIndex: 'institution_name' },
            { title: 'Plan', dataIndex: 'plan_name', render: (p) => <Tag color="purple">{p}</Tag> },
            {
              title: 'Price (NPR)',
              dataIndex: 'price_npr',
              render: (v) => `NPR ${Number(v).toLocaleString()}`,
            },
            { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
            { title: 'Starts (BS/AD)', dataIndex: 'starts_at', render: (v) => <DualDateText value={v} /> },
            { title: 'Ends (BS/AD)', dataIndex: 'ends_at', render: (v) => <DualDateText value={v} /> },
            {
              title: 'Update Status',
              render: (_, r: any) => (
                <Select
                  size="small"
                  value={r.status}
                  style={{ width: 130 }}
                  onChange={(status) => statusMutation.mutate({ id: r.id, status })}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'trial', label: 'Trial' },
                    { value: 'suspended', label: 'Suspended' },
                    { value: 'expired', label: 'Expired' },
                  ]}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title="Assign or Renew Institution Subscription"
        open={assignOpen}
        onCancel={() => setAssignOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={assignMutation.isPending}
        width={820}
      >
        <Form form={form} layout="vertical" onFinish={(vals) => assignMutation.mutate(vals)}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Institution" name="institution_id" rules={[{ required: true }]}>
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Select institution"
                  options={(institutionsQuery.data || []).map((i: any) => ({
                    value: i.id,
                    label: `${i.code} — ${i.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Subscription Plan" name="plan_id" rules={[{ required: true }]}>
                <Select
                  placeholder="Select plan"
                  options={(catalogueQuery.data?.plans || []).map((p: any) => ({
                    value: p.id,
                    label: `${p.name} (NPR ${Number(p.price_npr).toLocaleString()} / ${p.billing_cycle})`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label="Status" name="status" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'trial', label: 'Trial' },
                    { value: 'suspended', label: 'Suspended' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Duration (Months)" name="duration_months">
                <InputNumber min={1} max={60} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Sync Plan Modules" name="sync_modules" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
