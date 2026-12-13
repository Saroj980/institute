import React, { useState } from 'react';
import { ClearOutlined, LinkOutlined, PlayCircleOutlined, DisconnectOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Col,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import { apiClient } from '../../shared/api/client';
import { AnimatedCard, AnimatedPage, ConfirmActionWidget, StatusBadge, notify } from '../../widgets';

interface AllowedCommand {
  command: string;
  label: string;
  description: string;
  group: string;
  dangerous: boolean;
}

export const SystemMaintenancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedCommand, setSelectedCommand] = useState<string>('optimize:clear');
  const [lastOutput, setLastOutput] = useState<{
    command: string;
    status: string;
    output: string;
    duration_ms: number;
  } | null>(null);

  const statusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: async () =>
      (
        await apiClient.get<{
          storage_linked: boolean;
          public_storage_path: string;
          allowed_commands: AllowedCommand[];
        }>('/system/status')
      ).data,
  });

  const commandLogsQuery = useQuery({
    queryKey: ['command-logs'],
    queryFn: async () => (await apiClient.get('/system/logs/commands')).data,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['system-status'] });
    queryClient.invalidateQueries({ queryKey: ['command-logs'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const cacheMutation = useMutation({
    mutationFn: async (target: string) =>
      (await apiClient.post('/system/cache/clear', { target })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setLastOutput(res.data);
      refreshAll();
    },
    onError: (err: any) => {
      notify.error('Cache Clear Failed', err?.response?.data?.message || 'Unable to clear cache');
    },
  });

  const storageMutation = useMutation({
    mutationFn: async (action: 'link' | 'unlink') =>
      (await apiClient.post('/system/storage/link', { action })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setLastOutput(res.data);
      refreshAll();
    },
    onError: (err: any) => {
      notify.error('Storage Operation Failed', err?.response?.data?.message || 'Storage action failed');
    },
  });

  const runCommandMutation = useMutation({
    mutationFn: async (command: string) =>
      (await apiClient.post('/system/commands/run', { command })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setLastOutput(res.data);
      refreshAll();
    },
    onError: (err: any) => {
      notify.error('Command Execution Failed', err?.response?.data?.message || 'Command failed');
    },
  });

  const isLinked = statusQuery.data?.storage_linked ?? false;

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          System Maintenance & Artisan Controls
        </Typography.Title>
        <Typography.Text type="secondary">
          Clear Laravel caches, manage public storage symlinks, and run allowlisted Artisan commands with full audit logging.
        </Typography.Text>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <AnimatedCard title="Cache Management" hoverLift>
            <Space wrap>
              <Button
                type="primary"
                icon={<ClearOutlined />}
                loading={cacheMutation.isPending}
                onClick={() => cacheMutation.mutate('optimize:clear')}
              >
                Clear All Caches (optimize:clear)
              </Button>
              <Button onClick={() => cacheMutation.mutate('cache:clear')}>App Cache</Button>
              <Button onClick={() => cacheMutation.mutate('config:clear')}>Config Cache</Button>
              <Button onClick={() => cacheMutation.mutate('route:clear')}>Route Cache</Button>
              <Button onClick={() => cacheMutation.mutate('view:clear')}>View Cache</Button>
            </Space>
          </AnimatedCard>
        </Col>

        <Col xs={24} lg={12}>
          <AnimatedCard title="Public Storage Symlink" hoverLift>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                Current Status:{' '}
                <StatusBadge status={isLinked ? 'linked' : 'unlinked'} />
              </div>
              <Space>
                <Button
                  type="primary"
                  icon={<LinkOutlined />}
                  disabled={isLinked}
                  loading={storageMutation.isPending}
                  onClick={() => storageMutation.mutate('link')}
                >
                  Storage Link
                </Button>
                <ConfirmActionWidget
                  title="Unlink public storage?"
                  description="Public files served via /storage will become inaccessible until re-linked."
                  onConfirm={() => storageMutation.mutate('unlink')}
                  okText="Unlink"
                >
                  <Button
                    danger
                    icon={<DisconnectOutlined />}
                    disabled={!isLinked}
                    loading={storageMutation.isPending}
                  >
                    Storage Unlink
                  </Button>
                </ConfirmActionWidget>
              </Space>
            </Space>
          </AnimatedCard>
        </Col>
      </Row>

      <AnimatedCard title="Allowlisted Laravel Artisan Runner" style={{ marginBottom: 16 }}>
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            style={{ width: 340 }}
            value={selectedCommand}
            onChange={setSelectedCommand}
            options={(statusQuery.data?.allowed_commands || []).map((c) => ({
              value: c.command,
              label: `${c.command} — ${c.label}`,
            }))}
          />
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            loading={runCommandMutation.isPending}
            onClick={() => runCommandMutation.mutate(selectedCommand)}
          >
            Run Command
          </Button>
        </Space>

        {lastOutput && (
          <Alert
            type={lastOutput.status === 'success' ? 'success' : 'error'}
            message={`Command: php artisan ${lastOutput.command} (${lastOutput.duration_ms}ms)`}
            description={
              <pre
                style={{
                  margin: '8px 0 0',
                  padding: 12,
                  background: '#0F172A',
                  color: '#E2E8F0',
                  borderRadius: 8,
                  maxHeight: 240,
                  overflow: 'auto',
                  fontSize: 12,
                }}
              >
                {lastOutput.output}
              </pre>
            }
          />
        )}
      </AnimatedCard>

      <AnimatedCard title="Command Execution History">
        <Table
          rowKey="id"
          size="small"
          loading={commandLogsQuery.isLoading}
          dataSource={commandLogsQuery.data?.data || []}
          pagination={{ pageSize: 10 }}
          columns={[
            { title: 'Command', dataIndex: 'command', render: (v) => <code>{v}</code> },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (s) => <StatusBadge status={s} />,
            },
            { title: 'Duration', dataIndex: 'duration_ms', render: (ms) => `${ms} ms` },
            { title: 'Executed By', render: (_, r: any) => r.user?.email || 'System' },
            { title: 'Time', dataIndex: 'created_at' },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
