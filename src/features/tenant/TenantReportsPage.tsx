import React, { useEffect, useState } from 'react';
import {
  BankOutlined,
  BarChartOutlined,
  DownloadOutlined,
  FileTextOutlined,
  SolutionOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Col, Empty, Row, Select, Space, Statistic, Table, Tabs, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage } from '../../widgets';

export const TenantReportsPage: React.FC = () => {
  const [sessionId, setSessionId] = useState<number | 'all' | undefined>();
  const [branchId, setBranchId] = useState<number | undefined>();

  const dashboardQuery = useQuery({
    queryKey: ['tenant-dashboard-report', sessionId ?? 'default', branchId ?? 'all'],
    queryFn: async () =>
      (
        await tenantClient.get('/tenant/dashboard', {
          params: {
            ...(sessionId !== undefined ? { academic_session_id: sessionId } : {}),
            ...(branchId ? { branch_id: branchId } : {}),
          },
        })
      ).data,
  });

  useEffect(() => {
    if (sessionId === undefined && dashboardQuery.data?.selected_session_id !== undefined) {
      setSessionId(dashboardQuery.data.selected_session_id);
    }
  }, [dashboardQuery.data?.selected_session_id, sessionId]);

  const feesQuery = useQuery({
    queryKey: ['tenant-fee-assignments-report'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/fees/assignments')).data.data,
  });

  const examsQuery = useQuery({
    queryKey: ['tenant-exams-report'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams')).data.data,
  });

  const data = dashboardQuery.data;
  const sessions: any[] = data?.academic_sessions || [];
  const branches: any[] = data?.branches || [];
  const programBreakdown: any[] = data?.program_breakdown || [];
  const branchBreakdown: any[] = data?.branch_breakdown || [];
  const feeAssignments: any[] = feesQuery.data || [];
  const exams: any[] = examsQuery.data || [];

  const totalAssignedFees = feeAssignments.reduce((acc, f) => acc + Number(f.base_amount ?? f.amount ?? 0), 0);
  const totalDiscounts = feeAssignments.reduce((acc, f) => acc + Number(f.discount_amount || 0), 0);
  const netPayableFees = Math.max(0, totalAssignedFees - totalDiscounts);

  const exportProgramCsv = () => {
    const header = ['Program Code', 'Program Name', 'Enrolled Students', 'Seat Capacity', 'Semesters', 'Branches'];
    const rows = programBreakdown.map((p) => [
      p.program_code,
      `"${String(p.program_name || '').replace(/"/g, '""')}"`,
      p.enrolled_count,
      p.seat_capacity,
      `"${(p.semesters || []).map((s: any) => `${s.name}: ${s.count}`).join('; ')}"`,
      `"${(p.branches || []).map((b: any) => `${b.branch_code}: ${b.count}`).join('; ')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `enrollment-report-${data?.selected_session_name || 'all'}.csv`;
    a.click();
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <Typography.Title level={4} style={{ margin: 0, color: '#021D6E' }}>
            <BarChartOutlined /> &nbsp;Reports &amp; Analytics
          </Typography.Title>
          <Typography.Text type="secondary">
            Session-wise and branch-wise enrollment, financial, and examination summaries.
          </Typography.Text>
        </div>
        <Space wrap>
          <Select
            popupMatchSelectWidth={false}
            style={{ minWidth: 210 }}
            value={sessionId ?? data?.selected_session_id ?? 'all'}
            onChange={setSessionId}
            options={[
              { value: 'all', label: 'All Academic Sessions' },
              ...sessions.map((s: any) => ({
                value: s.id,
                label: `${s.name}${s.is_current ? ' (Current)' : ''}`,
              })),
            ]}
          />
          <Select
            allowClear
            popupMatchSelectWidth={false}
            style={{ minWidth: 200 }}
            placeholder="All Branches"
            value={branchId}
            onChange={setBranchId}
            options={branches.map((b: any) => ({
              value: b.id,
              label: `${b.code} — ${b.name}`,
            }))}
          />
          <Button icon={<DownloadOutlined />} onClick={exportProgramCsv} disabled={programBreakdown.length === 0}>
            Export CSV
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
        <Col xs={12} md={6}>
          <AnimatedCard>
            <Statistic
              title="Enrolled Students"
              value={Number(data?.stats?.enrolled_students || 0)}
              prefix={<SolutionOutlined style={{ color: '#032DA1' }} />}
            />
          </AnimatedCard>
        </Col>
        <Col xs={12} md={6}>
          <AnimatedCard>
            <Statistic
              title="Active Programs"
              value={programBreakdown.length}
              prefix={<BankOutlined style={{ color: '#0D9488' }} />}
            />
          </AnimatedCard>
        </Col>
        <Col xs={12} md={6}>
          <AnimatedCard>
            <Statistic
              title="Net Fee Assigned (NPR)"
              value={netPayableFees}
              prefix={<WalletOutlined style={{ color: '#D97706' }} />}
            />
          </AnimatedCard>
        </Col>
        <Col xs={12} md={6}>
          <AnimatedCard>
            <Statistic
              title="Master Exams"
              value={exams.length}
              prefix={<FileTextOutlined style={{ color: '#7C3AED' }} />}
            />
          </AnimatedCard>
        </Col>
      </Row>

      <AnimatedCard>
        <Tabs
          items={[
            {
              key: 'enrollment',
              label: 'Program & Branch Enrollment Report',
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <Table
                    rowKey="program_id"
                    size="small"
                    loading={dashboardQuery.isLoading}
                    dataSource={programBreakdown}
                    pagination={false}
                    locale={{ emptyText: dashboardQuery.isLoading ? <span /> : <Empty description="No program enrollment data." /> }}
                    columns={[
                      {
                        title: 'Program',
                        render: (_: any, p: any) => (
                          <div>
                            <Tag color="blue">{p.program_code}</Tag>
                            <strong>{p.program_name}</strong>
                          </div>
                        ),
                      },
                      {
                        title: 'Enrolled',
                        dataIndex: 'enrolled_count',
                        width: 100,
                        render: (c: number) => <Tag color={c > 0 ? 'green' : 'default'}>{c}</Tag>,
                      },
                      {
                        title: 'Capacity',
                        dataIndex: 'seat_capacity',
                        width: 100,
                        render: (cap: number) => (cap > 0 ? cap : 'Unlimited'),
                      },
                      {
                        title: 'Branch Breakdown',
                        render: (_: any, p: any) => (
                          <Space size={4} wrap>
                            {(p.branches || []).map((b: any) => (
                              <Tag key={b.branch_name} color="purple">
                                {b.branch_code}: {b.count}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: 'Semester Breakdown',
                        render: (_: any, p: any) => (
                          <Space size={4} wrap>
                            {(p.semesters || []).map((s: any) => (
                              <Tag key={s.name} color="geekblue">
                                {s.name}: {s.count}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      },
                    ]}
                  />

                  <Table
                    rowKey="branch_id"
                    size="small"
                    loading={dashboardQuery.isLoading}
                    dataSource={branchBreakdown}
                    pagination={false}
                    locale={{ emptyText: dashboardQuery.isLoading ? <span /> : <Empty description="No branch enrollment data." /> }}
                    columns={[
                      {
                        title: 'Branch',
                        render: (_: any, b: any) => (
                          <Space>
                            <Tag color="blue">{b.branch_code}</Tag>
                            <strong>{b.branch_name}</strong>
                          </Space>
                        ),
                      },
                      { title: 'Enrolled Students', dataIndex: 'enrolled_count', width: 150 },
                      {
                        title: 'Programs in Branch',
                        render: (_: any, b: any) => (
                          <Space size={4} wrap>
                            {(b.programs || []).map((p: any) => (
                              <Tag key={p.program_id}>
                                {p.program_code}: {p.count}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'fees',
              label: `Fee Assignments (${feeAssignments.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  loading={feesQuery.isLoading}
                  dataSource={feeAssignments}
                  pagination={{ pageSize: 12 }}
                  locale={{ emptyText: feesQuery.isLoading ? <span /> : <Empty description="No fee assignments yet." /> }}
                  columns={[
                    { title: 'Student', dataIndex: 'student_name', render: (v: string) => <strong>{v || '—'}</strong> },
                    { title: 'Fee Type', dataIndex: 'fee_type_name' },
                    { title: 'Amount', dataIndex: 'base_amount', render: (v: number, r: any) => `NPR ${Number(v ?? r.amount ?? 0).toLocaleString()}` },
                    { title: 'Discount', dataIndex: 'discount_amount', render: (v: number) => `NPR ${Number(v || 0).toLocaleString()}` },
                    { title: 'Status', dataIndex: 'status', render: (s: string) => <Tag>{s}</Tag> },
                  ]}
                />
              ),
            },
            {
              key: 'exams',
              label: `Examinations (${exams.length})`,
              children: (
                <Table
                  rowKey="id"
                  size="small"
                  loading={examsQuery.isLoading}
                  dataSource={exams}
                  pagination={{ pageSize: 12 }}
                  locale={{ emptyText: examsQuery.isLoading ? <span /> : <Empty description="No exams found." /> }}
                  columns={[
                    { title: 'Code', dataIndex: 'code', render: (v: string) => <code>{v}</code> },
                    { title: 'Exam Name', dataIndex: 'name', render: (v: string) => <strong>{v}</strong> },
                    { title: 'Type', dataIndex: 'exam_type', render: (v: string) => <Tag>{v}</Tag> },
                    { title: 'Status', dataIndex: 'status', render: (v: string) => <Tag color={v === 'published' ? 'green' : 'blue'}>{v}</Tag> },
                  ]}
                />
              ),
            },
          ]}
        />
      </AnimatedCard>
    </AnimatedPage>
  );
};
