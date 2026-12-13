import React, { useState } from 'react';
import { ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Select, Space, Table, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDateText } from '../../widgets';

export const TenantAuditLogsPage: React.FC = () => {
  const [category, setCategory] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ['tenant-audit-logs', category, page],
    queryFn: async () =>
      (await tenantClient.get('/tenant/audit-logs', { params: { category, page } })).data,
  });

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Institution Audit Logs
        </Typography.Title>
        <Typography.Text type="secondary">
          Track branch, user, profile, and admission activity across your institution.
        </Typography.Text>
      </div>

      <AnimatedCard>
        <Space style={{ marginBottom: 16 }}>
          <Select
            allowClear
            placeholder="Filter category"
            style={{ width: 180 }}
            value={category}
            onChange={(val) => {
              setCategory(val);
              setPage(1);
            }}
            options={[
              { value: 'branches', label: 'Branches' },
              { value: 'rbac', label: 'Roles & Users' },
              { value: 'forms', label: 'Form Builder' },
              { value: 'admissions', label: 'Admissions' },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={() => logsQuery.refetch()}>
            Refresh
          </Button>
        </Space>

        <Table
          rowKey="id"
          size="small"
          loading={logsQuery.isLoading}
          dataSource={logsQuery.data?.data || []}
          pagination={{
            current: page,
            pageSize: 20,
            total: logsQuery.data?.total || 0,
            onChange: setPage,
          }}
          columns={[
            { title: 'Category', dataIndex: 'category', render: (c) => <Tag>{c}</Tag> },
            { title: 'Action', dataIndex: 'action', render: (a) => <code>{a}</code> },
            { title: 'Description', dataIndex: 'description' },
            { title: 'Branch', dataIndex: 'branch_code', render: (b) => b ? <Tag color="blue">{b}</Tag> : 'All' },
            { title: 'User', dataIndex: 'user_email', render: (u) => u || '—' },
            { title: 'Time (BS/AD)', dataIndex: 'created_at', render: (v) => <DualDateText value={v} /> },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
