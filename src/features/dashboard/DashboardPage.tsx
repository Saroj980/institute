import React, { useState } from 'react';
import {
  AuditOutlined,
  BankOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CreditCardOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Col, Descriptions, Row, Segmented, Spin, Table, Tag, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../shared/api/client';
import {
  AnimatedCard,
  AnimatedPage,
  ColumnBarInfographic,
  DualDateText,
  MetricWidget,
  PipelineFlowInfographic,
  StaggerGrid,
  StatusBadge,
  notify,
} from '../../widgets';

type Period = 'daily' | 'weekly' | 'monthly';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<Period>('monthly');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', period],
    queryFn: async () => (await apiClient.get('/dashboard', { params: { period } })).data,
  });

  const markPaidMutation = useMutation({
    mutationFn: async (invoiceId: number) =>
      (await apiClient.patch(`/subscriptions/invoices/${invoiceId}/pay`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: any) => notify.error('Payment Failed', err?.response?.data?.message || 'Unable to mark paid'),
  });

  if (isLoading || !data) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const periodLabel = period === 'daily' ? 'Today' : period === 'weekly' ? 'Last 7 Days' : 'Last 30 Days';

  return (
    <AnimatedPage>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Super Admin Executive Dashboard
          </Typography.Title>
          <Typography.Text type="secondary">
            Real-time overview of institutions, subscriptions, expiring renewals, and pending collections ({periodLabel}).
          </Typography.Text>
        </div>
        <Segmented
          value={period}
          onChange={(val) => setPeriod(val as Period)}
          options={[
            { label: 'Daily', value: 'daily' },
            { label: 'Weekly', value: 'weekly' },
            { label: 'Monthly', value: 'monthly' },
          ]}
        />
      </div>

      <StaggerGrid>
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title="Institutions"
              value={data.stats.institutions}
              subtitle={`+${data.stats.new_institutions_in_period} in ${periodLabel.toLowerCase()}`}
              icon={<BankOutlined />}
              accentColor="#032DA1"
              softBg="#EEF2FF"
              onClick={() => navigate('/super-admin/institutions')}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title="Active Plans"
              value={data.stats.active_subscriptions}
              subtitle={`${data.stats.active_institutions} active tenants`}
              icon={<CreditCardOutlined />}
              accentColor="#0E7490"
              softBg="#ECFEFF"
              onClick={() => navigate('/super-admin/subscriptions')}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title="Nearly Expiring"
              value={data.stats.nearly_expiring_count}
              subtitle="Expiring within 30 days"
              icon={<ClockCircleOutlined />}
              accentColor="#F79009"
              softBg="#FFFAEB"
              onClick={() => navigate('/super-admin/subscriptions')}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title="Pending (NPR)"
              value={Number(data.stats.pending_collections_npr).toLocaleString()}
              subtitle={`${data.stats.pending_invoices_count} unpaid invoice(s)`}
              icon={<WalletOutlined />}
              accentColor="#F04438"
              softBg="#FEF3F2"
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title={`Collected (${periodLabel})`}
              value={Number(data.stats.collected_in_period_npr).toLocaleString()}
              subtitle="NPR settled in period"
              icon={<CreditCardOutlined />}
              accentColor="#12B76A"
              softBg="#ECFDF3"
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <MetricWidget
              title={`Events (${periodLabel})`}
              value={data.stats.activity_logs}
              subtitle={`${data.stats.command_logs} Artisan runs`}
              icon={<AuditOutlined />}
              accentColor="#7C3AED"
              softBg="#F5F3FF"
              onClick={() => navigate('/super-admin/logs')}
            />
          </Col>
        </Row>
      </StaggerGrid>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={10}>
          <ColumnBarInfographic
            title="Institutions by Profile Type"
            subtitle="Distribution across School, College, Institute, CTEVT & TECS"
            items={(data.institutions_by_type || []).map((t: any, idx: number) => ({
              label: t.code.toUpperCase(),
              value: t.count,
              color: ['#032DA1', '#0E7490', '#7C3AED', '#12B76A', '#F79009'][idx % 5],
              hint: `${t.name}: ${t.count} institution(s)`,
            }))}
          />
        </Col>
        <Col xs={24} lg={14}>
          <PipelineFlowInfographic
            title={`Operational & Billing Snapshot (${periodLabel})`}
            stages={[
              {
                label: 'Active Institutions',
                value: data.stats.active_institutions,
                subtext: `of ${data.stats.institutions} total`,
                accent: '#032DA1',
              },
              {
                label: 'Active Subscriptions',
                value: data.stats.active_subscriptions,
                subtext: 'Live plans',
                accent: '#12B76A',
              },
              {
                label: 'Expiring <=30d',
                value: data.stats.nearly_expiring_count,
                subtext: 'Needs renewal',
                accent: '#F79009',
              },
              {
                label: 'Pending Invoices',
                value: data.stats.pending_invoices_count,
                subtext: `NPR ${Number(data.stats.pending_collections_npr).toLocaleString()}`,
                accent: '#F04438',
              },
            ]}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <AnimatedCard
            title="Nearly Expiring Schools (Next 30 Days)"
            extra={
              <Button size="small" type="link" onClick={() => navigate('/super-admin/subscriptions')}>
                Manage All →
              </Button>
            }
          >
            <Table
              rowKey="subscription_id"
              size="small"
              pagination={false}
              dataSource={data.nearly_expiring_schools || []}
              locale={{ emptyText: 'No schools expiring within the next 30 days.' }}
              columns={[
                { title: 'Code', dataIndex: 'institution_code', render: (c) => <Tag color="blue">{c}</Tag> },
                { title: 'School', dataIndex: 'institution_name' },
                { title: 'Plan', dataIndex: 'plan_name' },
                {
                  title: 'Expires',
                  render: (_, r: any) => (
                    <Tag color={r.days_remaining <= 7 ? 'error' : 'warning'}>
                      {r.days_remaining <= 0 ? 'Expired' : `${r.days_remaining}d left`}
                    </Tag>
                  ),
                },
              ]}
            />
          </AnimatedCard>
        </Col>

        <Col xs={24} lg={12}>
          <AnimatedCard title="Pending Collections & Invoices">
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={data.pending_collections || []}
              locale={{ emptyText: 'All invoices are settled.' }}
              columns={[
                { title: 'Invoice #', dataIndex: 'invoice_number', render: (v) => <code>{v}</code> },
                { title: 'School', render: (_, r: any) => `${r.institution_code} — ${r.institution_name}` },
                {
                  title: 'Amount',
                  dataIndex: 'amount_npr',
                  render: (v) => <strong>NPR {Number(v).toLocaleString()}</strong>,
                },
                { title: 'Due', dataIndex: 'due_date', render: (d) => <DualDateText value={d} /> },
                {
                  title: 'Action',
                  render: (_, r: any) => (
                    <Button
                      size="small"
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      loading={markPaidMutation.isPending}
                      onClick={() => markPaidMutation.mutate(r.id)}
                    >
                      Mark Paid
                    </Button>
                  ),
                },
              ]}
            />
          </AnimatedCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <AnimatedCard title="System Environment" hoverLift>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Master Database">{data.system.database}</Descriptions.Item>
              <Descriptions.Item label="Laravel">{data.system.laravel_version}</Descriptions.Item>
              <Descriptions.Item label="PHP">{data.system.php_version}</Descriptions.Item>
              <Descriptions.Item label="Environment">
                <Tag color="blue">{data.system.environment}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Storage Symlink">
                <StatusBadge status={data.system.storage_linked ? 'linked' : 'unlinked'} />
              </Descriptions.Item>
            </Descriptions>
          </AnimatedCard>
        </Col>

        <Col xs={24} lg={14}>
          <AnimatedCard title={`Recent Platform Activity (${periodLabel})`} hoverLift>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={data.recent_activities}
              columns={[
                { title: 'Action', dataIndex: 'action', key: 'action', render: (v) => <code>{v}</code> },
                { title: 'Description', dataIndex: 'description', key: 'description' },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  key: 'status',
                  render: (s) => <StatusBadge status={s} />,
                },
                {
                  title: 'Time (BS / AD)',
                  dataIndex: 'created_at',
                  render: (v) => <DualDateText value={v} />,
                },
              ]}
            />
          </AnimatedCard>
        </Col>
      </Row>
    </AnimatedPage>
  );
};
