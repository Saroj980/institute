import React, { useState } from 'react';
import {
  CloudUploadOutlined,
  EyeOutlined,
  ReloadOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Drawer, Progress, Space, Table, Tabs, Tag, Typography } from 'antd';
import { apiClient } from '../../shared/api/client';
import {
  AnimatedCard,
  AnimatedPage,
  PipelineFlowInfographic,
  StatusBadge,
  notify,
} from '../../widgets';

export const TenantDatabasesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [inspectDb, setInspectDb] = useState<any | null>(null);
  const [inspectFilter, setInspectFilter] = useState<'all' | 'migrated' | 'pending'>('all');
  const [masterFilter, setMasterFilter] = useState<'all' | 'migrated' | 'pending'>('all');

  const dbQuery = useQuery({
    queryKey: ['tenant-databases'],
    queryFn: async () =>
      (
        await apiClient.get<{
          servers: any[];
          databases: any[];
          jobs: any[];
          master_migrations: { total: number; migrated: number; pending: number; details: any[] };
        }>('/databases')
      ).data,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['tenant-databases'] });
  };

  const migrateMutation = useMutation({
    mutationFn: async (dbId: number) => (await apiClient.post(`/databases/${dbId}/migrate`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      invalidate();
    },
    onError: (err: any) => notify.error('Migration Failed', err?.response?.data?.message || 'Error running migrations'),
  });

  const seedMutation = useMutation({
    mutationFn: async (dbId: number) => (await apiClient.post(`/databases/${dbId}/seed`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      invalidate();
    },
    onError: (err: any) => notify.error('Seed Failed', err?.response?.data?.message || 'Error seeding tenant DB'),
  });

  const migrateAllMutation = useMutation({
    mutationFn: async () => (await apiClient.post('/databases/migrate-all')).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      invalidate();
    },
    onError: (err: any) => notify.error('Batch Migration Failed', err?.response?.data?.message || 'Error'),
  });

  const masterMigrateMutation = useMutation({
    mutationFn: async () => (await apiClient.post('/databases/master/migrate')).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      invalidate();
    },
  });

  const masterSeedMutation = useMutation({
    mutationFn: async () => (await apiClient.post('/databases/master/seed')).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      invalidate();
    },
  });

  const servers = dbQuery.data?.servers || [];
  const databases = dbQuery.data?.databases || [];
  const jobs = dbQuery.data?.jobs || [];
  const masterMig = dbQuery.data?.master_migrations;

  const readyDbs = databases.filter((d: any) => d.status === 'ready').length;
  const upToDateDbs = databases.filter((d: any) => (d.migration_summary?.pending ?? 0) === 0).length;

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
            Tenant Databases, Migrations & Seeds
          </Typography.Title>
          <Typography.Text type="secondary">
            Track migrated vs remaining migrations, run tenant seeders, and manage Master & Tenant schemas from Admin.
          </Typography.Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => dbQuery.refetch()}>
            Refresh
          </Button>
          <Button
            type="primary"
            icon={<SyncOutlined />}
            loading={migrateAllMutation.isPending}
            onClick={() => migrateAllMutation.mutate()}
          >
            Migrate All Tenants
          </Button>
        </Space>
      </div>

      <div style={{ marginBottom: 16 }}>
        <PipelineFlowInfographic
          title="Database & Schema Pipeline"
          stages={[
            { label: 'DB Servers', value: servers.length, subtext: 'Active hosts', accent: '#032DA1' },
            { label: 'Tenant DBs', value: databases.length, subtext: 'Provisioned schemas', accent: '#0E7490' },
            { label: 'Ready DBs', value: readyDbs, subtext: 'Verified online', accent: '#12B76A' },
            { label: 'Up-to-Date Schemas', value: upToDateDbs, subtext: '0 pending migrations', accent: '#7C3AED' },
            { label: 'Provision Jobs', value: jobs.length, subtext: 'Logged runs', accent: '#F79009' },
          ]}
        />
      </div>

      <AnimatedCard>
        <Tabs
          items={[
            {
              key: 'databases',
              label: `Tenant Databases (${databases.length})`,
              children: (
                <Table
                  rowKey="id"
                  loading={dbQuery.isLoading}
                  dataSource={databases}
                  columns={[
                    { title: 'Database Name', dataIndex: 'database_name', render: (v) => <code>{v}</code> },
                    {
                      title: 'Institution',
                      render: (_, r: any) =>
                        r.institution_code ? (
                          <span>
                            <Tag color="blue">{r.institution_code}</Tag> {r.institution_name}
                          </span>
                        ) : (
                          'Unassigned'
                        ),
                    },
                    {
                      title: 'Migrations Progress',
                      render: (_, r: any) => {
                        const sum = r.migration_summary || { total: 0, migrated: 0, pending: 0 };
                        const pct = sum.total > 0 ? Math.round((sum.migrated / sum.total) * 100) : 100;
                        return (
                          <div style={{ minWidth: 170 }}>
                            <Progress percent={pct} size="small" status={sum.pending > 0 ? 'active' : 'success'} />
                            <Space size={4}>
                              <Tag
                                color="success"
                                style={{ cursor: 'pointer' }}
                                onClick={() => {
                                  setInspectFilter('migrated');
                                  setInspectDb(r);
                                }}
                              >
                                {sum.migrated} Migrated
                              </Tag>
                              {sum.pending > 0 && (
                                <Tag
                                  color="warning"
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    setInspectFilter('pending');
                                    setInspectDb(r);
                                  }}
                                >
                                  {sum.pending} Pending →
                                </Tag>
                              )}
                            </Space>
                          </div>
                        );
                      },
                    },
                    {
                      title: 'Last Seed',
                      render: (_, r: any) =>
                        r.last_seed ? (
                          <div>
                            <StatusBadge status={r.last_seed.status} />
                            <div style={{ fontSize: 11, color: '#64748B' }}>{r.last_seed.created_at}</div>
                          </div>
                        ) : (
                          <Tag>Not seeded</Tag>
                        ),
                    },
                    { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
                    {
                      title: 'Actions',
                      render: (_, r: any) => (
                        <Space wrap>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => {
                              setInspectFilter('all');
                              setInspectDb(r);
                            }}
                          >
                            Track
                          </Button>
                          <Button
                            size="small"
                            icon={<SyncOutlined />}
                            loading={migrateMutation.isPending}
                            onClick={() => migrateMutation.mutate(r.id)}
                          >
                            Migrate
                          </Button>
                          <Button
                            size="small"
                            icon={<CloudUploadOutlined />}
                            loading={seedMutation.isPending}
                            onClick={() => seedMutation.mutate(r.id)}
                          >
                            Seed
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'master',
              label: `Master DB (${masterMig?.migrated ?? 0}/${masterMig?.total ?? 0})`,
              children: (
                <>
                  <Space style={{ marginBottom: 16 }}>
                    <Button
                      type="primary"
                      icon={<SyncOutlined />}
                      loading={masterMigrateMutation.isPending}
                      onClick={() => masterMigrateMutation.mutate()}
                    >
                      Run Master Migrations
                    </Button>
                    <Button
                      icon={<CloudUploadOutlined />}
                      loading={masterSeedMutation.isPending}
                      onClick={() => masterSeedMutation.mutate()}
                    >
                      Run Master Seeders
                    </Button>
                    {masterMig && (
                      <Space>
                        <Tag
                          color={masterFilter === 'all' ? 'blue' : 'default'}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setMasterFilter('all')}
                        >
                          All ({masterMig.total})
                        </Tag>
                        <Tag
                          color="success"
                          style={{ cursor: 'pointer' }}
                          onClick={() => setMasterFilter('migrated')}
                        >
                          {masterMig.migrated} Migrated
                        </Tag>
                        <Tag
                          color={masterMig.pending > 0 ? 'warning' : 'default'}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setMasterFilter('pending')}
                        >
                          {masterMig.pending} Pending
                        </Tag>
                      </Space>
                    )}
                  </Space>

                  <Table
                    rowKey="name"
                    size="small"
                    pagination={{ pageSize: 12 }}
                    dataSource={(masterMig?.details || []).filter((m: any) =>
                      masterFilter === 'all' ? true : m.status === masterFilter
                    )}
                    columns={[
                      { title: 'Migration File', dataIndex: 'name', render: (n) => <code>{n}</code> },
                      {
                        title: 'Status',
                        dataIndex: 'status',
                        render: (s) => (
                          <Tag
                            color={s === 'migrated' ? 'success' : 'warning'}
                            style={{ cursor: 'pointer' }}
                            onClick={() => setMasterFilter(s)}
                          >
                            {s}
                          </Tag>
                        ),
                      },
                      { title: 'Batch', dataIndex: 'batch', render: (b) => b ?? '—' },
                      {
                        title: 'Action',
                        render: (_, row: any) =>
                          row.status === 'pending' ? (
                            <Button
                              size="small"
                              type="primary"
                              loading={masterMigrateMutation.isPending}
                              onClick={() => masterMigrateMutation.mutate()}
                            >
                              Proceed
                            </Button>
                          ) : (
                            '—'
                          ),
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'servers',
              label: `Database Servers (${servers.length})`,
              children: (
                <Table
                  rowKey="id"
                  dataSource={servers}
                  pagination={false}
                  columns={[
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Host', dataIndex: 'host', render: (v) => <code>{v}</code> },
                    { title: 'Port', dataIndex: 'port' },
                    { title: 'Secret Ref', dataIndex: 'secret_ref', render: (v) => <code>{v}</code> },
                    {
                      title: 'Default',
                      dataIndex: 'is_default',
                      render: (d) => <Tag color={d ? 'blue' : 'default'}>{d ? 'Default' : 'Secondary'}</Tag>,
                    },
                    {
                      title: 'Status',
                      dataIndex: 'is_active',
                      render: (a) => <StatusBadge status={a ? 'active' : 'disabled'} />,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'jobs',
              label: `Provisioning Jobs (${jobs.length})`,
              children: (
                <Table
                  rowKey="id"
                  dataSource={jobs}
                  columns={[
                    { title: 'Institution', render: (_, r: any) => `${r.institution_code} — ${r.institution_name}` },
                    { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
                    { title: 'Current Step', dataIndex: 'current_step', render: (s) => <code>{s}</code> },
                    { title: 'Started', dataIndex: 'started_at' },
                    { title: 'Completed', dataIndex: 'completed_at' },
                  ]}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Drawer
        title={inspectDb ? `Migration & Seed Tracker: ${inspectDb.database_name}` : 'Tracker'}
        open={!!inspectDb}
        onClose={() => setInspectDb(null)}
        width={720}
      >
        {inspectDb && (
          <>
            <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }} wrap>
              <Space>
                <Tag
                  color={inspectFilter === 'all' ? 'blue' : 'default'}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setInspectFilter('all')}
                >
                  All ({inspectDb.migration_summary?.total ?? 0})
                </Tag>
                <Tag
                  color="success"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setInspectFilter('migrated')}
                >
                  {inspectDb.migration_summary?.migrated ?? 0} Migrated
                </Tag>
                <Tag
                  color="warning"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setInspectFilter('pending')}
                >
                  {inspectDb.migration_summary?.pending ?? 0} Pending
                </Tag>
              </Space>

              <Space>
                <Button
                  type="primary"
                  icon={<SyncOutlined />}
                  loading={migrateMutation.isPending}
                  onClick={() => migrateMutation.mutate(inspectDb.id)}
                >
                  {(inspectDb.migration_summary?.pending ?? 0) > 0
                    ? 'Proceed Pending Migrations'
                    : 'Run Migrations'}
                </Button>
                <Button
                  icon={<CloudUploadOutlined />}
                  loading={seedMutation.isPending}
                  onClick={() => seedMutation.mutate(inspectDb.id)}
                >
                  Run Tenant Seeder
                </Button>
              </Space>
            </Space>

            <Typography.Title level={5}>Tenant Migrations (Migrated vs Remaining)</Typography.Title>
            <Table
              rowKey="name"
              size="small"
              pagination={false}
              dataSource={(inspectDb.migration_summary?.details || []).filter((m: any) =>
                inspectFilter === 'all' ? true : m.status === inspectFilter
              )}
              style={{ marginBottom: 24 }}
              columns={[
                { title: 'Migration File', dataIndex: 'name', render: (n) => <code>{n}</code> },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  render: (s) => <Tag color={s === 'migrated' ? 'success' : 'warning'}>{s}</Tag>,
                },
                { title: 'Batch', dataIndex: 'batch', render: (b) => b ?? '—' },
                {
                  title: 'Action',
                  render: (_, row: any) =>
                    row.status === 'pending' ? (
                      <Button
                        size="small"
                        type="primary"
                        loading={migrateMutation.isPending}
                        onClick={() => migrateMutation.mutate(inspectDb.id)}
                      >
                        Proceed
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />

            <Typography.Title level={5}>Seed Execution History</Typography.Title>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={inspectDb.seed_logs || []}
              columns={[
                { title: 'Seeder', dataIndex: 'seeder_name' },
                { title: 'Status', dataIndex: 'status', render: (s) => <StatusBadge status={s} /> },
                { title: 'Output', dataIndex: 'output' },
                { title: 'Time', dataIndex: 'created_at' },
              ]}
            />
          </>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
