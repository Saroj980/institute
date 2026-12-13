import React, { useState } from 'react';
import { ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Input, Select, Space, Table, Tabs, Typography } from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, StatusBadge } from '../../widgets';

interface ActivityLogRow {
  id: number;
  category?: string;
  action: string;
  description?: string;
  status?: string;
  ip_address?: string;
  created_at: string;
  user?: { id: number; name: string; email: string } | null;
}

interface CommandLogRow {
  id: number;
  command: string;
  status: string;
  duration_ms?: number;
  output?: string;
  created_at: string;
  user?: { id: number; name: string; email: string } | null;
}

export const LogsPage: React.FC = () => {
  const [activitySearch, setActivitySearch] = useState('');
  const [activityStatus, setActivityStatus] = useState<string | undefined>(undefined);
  const [activityPage, setActivityPage] = useState(1);
  const [commandPage, setCommandPage] = useState(1);

  const activityLogsQuery = useQuery({
    queryKey: ['activity-logs', activityPage, activitySearch, activityStatus],
    queryFn: async () =>
      (
        await apiClient.get('/system/logs/activities', {
          params: {
            page: activityPage,
            ...(activitySearch ? { search: activitySearch } : {}),
            ...(activityStatus ? { status: activityStatus } : {}),
          },
        })
      ).data,
  });

  const commandLogsQuery = useQuery({
    queryKey: ['command-logs', commandPage],
    queryFn: async () =>
      (
        await apiClient.get('/system/logs/commands', {
          params: { page: commandPage },
        })
      ).data,
  });

  const laravelLogsQuery = useQuery({
    queryKey: ['laravel-logs'],
    queryFn: async () =>
      (
        await apiClient.get<{
          exists: boolean;
          size_bytes: number;
          total_lines?: number;
          lines: string[];
        }>('/system/logs/laravel', { params: { lines: 200 } })
      ).data,
  });

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Logs & Activity
        </Typography.Title>
        <Typography.Text type="secondary">
          Platform audit trail, Artisan command runs, and Laravel application logs.
        </Typography.Text>
      </div>

      <AnimatedCard>
        <Tabs
          items={[
            {
              key: 'activities',
              label: 'Activity Logs',
              children: (
                <>
                  <Space style={{ marginBottom: 16 }} wrap>
                    <Input.Search
                      allowClear
                      placeholder="Search action or description"
                      style={{ width: 260 }}
                      onSearch={(value) => {
                        setActivityPage(1);
                        setActivitySearch(value.trim());
                      }}
                    />
                    <Select
                      allowClear
                      placeholder="Filter by status"
                      style={{ width: 160 }}
                      value={activityStatus}
                      onChange={(value) => {
                        setActivityPage(1);
                        setActivityStatus(value);
                      }}
                      options={[
                        { label: 'Success', value: 'success' },
                        { label: 'Failed', value: 'failed' },
                        { label: 'Warning', value: 'warning' },
                      ]}
                    />
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={() => activityLogsQuery.refetch()}
                      loading={activityLogsQuery.isFetching}
                    >
                      Refresh
                    </Button>
                  </Space>

                  <Table<ActivityLogRow>
                    rowKey="id"
                    loading={activityLogsQuery.isLoading}
                    dataSource={activityLogsQuery.data?.data ?? []}
                    pagination={{
                      current: activityLogsQuery.data?.current_page ?? 1,
                      pageSize: activityLogsQuery.data?.per_page ?? 20,
                      total: activityLogsQuery.data?.total ?? 0,
                      onChange: (page) => setActivityPage(page),
                    }}
                    columns={[
                      {
                        title: 'Time',
                        dataIndex: 'created_at',
                        width: 180,
                      },
                      {
                        title: 'User',
                        key: 'user',
                        width: 180,
                        render: (_, row) => row.user?.name || 'System',
                      },
                      {
                        title: 'Category',
                        dataIndex: 'category',
                        width: 130,
                        render: (val) => val || '-',
                      },
                      {
                        title: 'Action',
                        dataIndex: 'action',
                        width: 180,
                      },
                      {
                        title: 'Description',
                        dataIndex: 'description',
                        render: (val) => val || '-',
                      },
                      {
                        title: 'Status',
                        dataIndex: 'status',
                        width: 110,
                        render: (val) => (val ? <StatusBadge status={val} /> : '-'),
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'commands',
              label: 'Command Logs',
              children: (
                <>
                  <Space style={{ marginBottom: 16 }}>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={() => commandLogsQuery.refetch()}
                      loading={commandLogsQuery.isFetching}
                    >
                      Refresh
                    </Button>
                  </Space>

                  <Table<CommandLogRow>
                    rowKey="id"
                    loading={commandLogsQuery.isLoading}
                    dataSource={commandLogsQuery.data?.data ?? []}
                    pagination={{
                      current: commandLogsQuery.data?.current_page ?? 1,
                      pageSize: commandLogsQuery.data?.per_page ?? 20,
                      total: commandLogsQuery.data?.total ?? 0,
                      onChange: (page) => setCommandPage(page),
                    }}
                    columns={[
                      {
                        title: 'Time',
                        dataIndex: 'created_at',
                        width: 180,
                      },
                      {
                        title: 'User',
                        key: 'user',
                        width: 180,
                        render: (_, row) => row.user?.name || 'System',
                      },
                      {
                        title: 'Command',
                        dataIndex: 'command',
                      },
                      {
                        title: 'Duration',
                        dataIndex: 'duration_ms',
                        width: 110,
                        render: (val) => (typeof val === 'number' ? `${val} ms` : '-'),
                      },
                      {
                        title: 'Status',
                        dataIndex: 'status',
                        width: 110,
                        render: (val) => <StatusBadge status={val} />,
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'laravel',
              label: 'Laravel Logs',
              children: (
                <>
                  <Space style={{ marginBottom: 16 }}>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={() => laravelLogsQuery.refetch()}
                      loading={laravelLogsQuery.isFetching}
                    >
                      Refresh
                    </Button>
                    {laravelLogsQuery.data?.exists && (
                      <Typography.Text type="secondary">
                        Showing latest {laravelLogsQuery.data.lines.length} of{' '}
                        {laravelLogsQuery.data.total_lines ?? laravelLogsQuery.data.lines.length} lines
                      </Typography.Text>
                    )}
                  </Space>

                  <pre
                    style={{
                      margin: 0,
                      padding: 16,
                      borderRadius: 8,
                      background: '#0f172a',
                      color: '#e2e8f0',
                      fontSize: 12,
                      lineHeight: 1.5,
                      maxHeight: 520,
                      overflow: 'auto',
                    }}
                  >
                    {laravelLogsQuery.isLoading
                      ? 'Loading Laravel logs...'
                      : laravelLogsQuery.data?.exists
                        ? laravelLogsQuery.data.lines.join('\n') || 'Log file is empty.'
                        : 'No laravel.log file found yet.'}
                  </pre>
                </>
              ),
            },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};

