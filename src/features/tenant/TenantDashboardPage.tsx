import React, { useEffect, useState } from 'react';
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  BankOutlined,
  BookOutlined,
  BranchesOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CheckCircleOutlined,
  WalletOutlined,
  NotificationOutlined,
  PlusOutlined,
  SolutionOutlined,
  TeamOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Col, Progress, Row, Space, Spin, Table, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { useTenantAuth } from '../../shared/auth/TenantAuthContext';
import {
  AnimatedCard,
  AnimatedPage,
  ColumnBarInfographic,
  DualDateText,
  StatusBadge,
  formatBsDate,
} from '../../widgets';

const ACADEMIC_LABELS: Record<string, string> = {
  annual_class_section: 'Annual Class / Section',
  semester_program: 'Semester / Program',
  course_batch_session: 'Course–Batch–Session',
  ctevt_competency_batch: 'CTEVT Competency & Batch',
  hybrid_school_technical: 'Hybrid School + Technical (TECS)',
};

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'GOOD MORNING';
  if (hour >= 12 && hour < 17) return 'GOOD AFTERNOON';
  if (hour >= 17 && hour < 21) return 'GOOD EVENING';
  return 'GOOD NIGHT';
}

export const TenantDashboardPage: React.FC = () => {
  const { institution, user } = useTenantAuth();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['tenant-dashboard'],
    queryFn: async () => (await tenantClient.get('/tenant/dashboard')).data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });
  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });
  const coursesQuery = useQuery({
    queryKey: ['tenant-courses'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses')).data.data,
  });
  const intakesQuery = useQuery({
    queryKey: ['tenant-intakes'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/intakes')).data.data,
  });

  if (isLoading || !data) {
    return (
      <div style={{ padding: 64, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const academicModel = data.academic_config?.academic_model;
  const branchesActive = Number(data.stats?.branches_active || 0);
  const branchesTotal = Math.max(Number(data.stats?.branches_total || 1), 1);
  const branchPct = Math.round((branchesActive / branchesTotal) * 100);

  const usersActive = Number(data.stats?.users_active || 0);
  const rolesTotal = Number(data.stats?.roles_total || 0);
  const entitledModules = Number(data.stats?.entitled_modules || 0);
  const auditWeek = Number(data.stats?.audit_week || 0);
  const auditToday = Number(data.stats?.audit_today || 0);

  const auditTodayPct = auditWeek > 0 ? Math.min(100, Math.round((auditToday / auditWeek) * 100)) : 0;
  const usersPerRolePct = rolesTotal > 0 ? Math.min(100, Math.round((usersActive / rolesTotal) * 100)) : 0;

  const todayFormatted = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const glassCardStyle: React.CSSProperties = {
    background: 'rgba(255, 255, 255, 0.13)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 14,
    padding: '16px 18px',
    backdropFilter: 'blur(8px)',
    height: '100%',
    cursor: 'pointer',
    transition: 'background 0.2s ease, transform 0.2s ease',
  };

  const quickActionStyle: React.CSSProperties = {
    background: 'rgba(255, 255, 255, 0.15)',
    border: '1px solid rgba(255, 255, 255, 0.22)',
    color: '#ffffff',
    borderRadius: 10,
    fontWeight: 600,
    fontSize: 12.5,
    textTransform: 'none',
    letterSpacing: 0,
    height: 38,
    padding: '0 16px',
    boxShadow: 'none',
  };

  const kpiCards = [
    {
      title: 'ACTIVE BRANCHES',
      value: branchesActive,
      icon: <BranchesOutlined />,
      iconBg: '#EEF3FF',
      iconColor: '#032DA1',
      onClick: () => navigate('/app/branches'),
    },
    {
      title: 'ACTIVE USERS',
      value: usersActive,
      icon: <TeamOutlined />,
      iconBg: '#e6f9f5',
      iconColor: '#0d9488',
      onClick: () => navigate('/app/roles'),
    },
    {
      title: 'ENTITLED MODULES',
      value: entitledModules,
      icon: <AppstoreOutlined />,
      iconBg: '#fef7e6',
      iconColor: '#d97706',
      onClick: undefined,
    },
    {
      title: 'RECENT ACTIVITY (7D)',
      value: auditWeek,
      icon: <AuditOutlined />,
      iconBg: '#fdeef2',
      iconColor: '#e11d48',
      onClick: () => navigate('/app/audit-logs'),
    },
  ];

  return (
    <AnimatedPage>
      {/* Gradient Hero Overview Card */}
      <div
        style={{
          borderRadius: 18,
          background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 50%, #1D4ED8 100%)',
          padding: '24px 26px',
          marginBottom: 22,
          color: '#ffffff',
          boxShadow: '0 18px 42px rgba(3, 45, 161, 0.24)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Top Greeting & Institution Info Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.16)',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 0.7,
                marginBottom: 10,
              }}
            >
              {getGreeting(now)}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', color: '#ffffff' }}>
                {user?.name || 'Admin'}
              </span>
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.18)',
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}
              >
                • {user?.role || 'Institution Admin'}
              </span>
            </div>

            <Space size={8} wrap>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.14)',
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                <BankOutlined /> {institution?.name} ({institution?.code})
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.14)',
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                <CalendarOutlined /> {formatBsDate(now, false)} BS • {todayFormatted} • {timeFormatted}
              </span>
            </Space>
          </div>

          {/* Right Institution Profile Glass Pill */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.14)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              borderRadius: 14,
              padding: '12px 18px',
              backdropFilter: 'blur(8px)',
              minWidth: 250,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 0.6 }}>
              Academic Structure
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 3 }}>
              {academicModel ? ACADEMIC_LABELS[academicModel] || academicModel : institution?.type?.name || 'School ERP'}
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <Button
                size="small"
                style={{ ...quickActionStyle, height: 30, fontSize: 11.5, padding: '0 10px' }}
                icon={<BranchesOutlined />}
                onClick={() => navigate('/app/branches')}
              >
                Branches
              </Button>
              <Button
                size="small"
                style={{ ...quickActionStyle, height: 30, fontSize: 11.5, padding: '0 10px' }}
                icon={<PlusOutlined />}
                onClick={() => navigate('/app/roles')}
              >
                Invite User
              </Button>
            </div>
          </div>
        </div>

        {/* 3 Glass Stat Sub-Cards */}
        <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
          <Col xs={24} md={8}>
            <div style={glassCardStyle} onClick={() => navigate('/app/branches')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6, opacity: 0.9 }}>
                  <BranchesOutlined /> &nbsp;CAMPUS BRANCHES
                </span>
                <ArrowRightOutlined style={{ opacity: 0.8 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <Progress
                  type="circle"
                  percent={branchPct}
                  size={74}
                  strokeColor="#fbbf24"
                  railColor="rgba(255,255,255,0.22)"
                  format={() => (
                    <span style={{ color: '#ffffff', fontWeight: 700, fontSize: 15 }}>
                      {branchesActive}/{branchesTotal}
                    </span>
                  )}
                />
                <div style={{ fontSize: 13 }}>
                  <div style={{ fontWeight: 600 }}>{branchesActive} Active Campus</div>
                  <div style={{ opacity: 0.82, fontSize: 12 }}>{branchesTotal} Total Configured</div>
                </div>
              </div>
            </div>
          </Col>

          <Col xs={24} md={8}>
            <div style={glassCardStyle} onClick={() => navigate('/app/roles')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6, opacity: 0.9 }}>
                  <TeamOutlined /> &nbsp;USERS &amp; ROLES
                </span>
                <ArrowRightOutlined style={{ opacity: 0.8 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <Progress
                  type="circle"
                  percent={usersPerRolePct}
                  size={74}
                  strokeColor="#34d399"
                  railColor="rgba(255,255,255,0.22)"
                  format={() => (
                    <span style={{ color: '#ffffff', fontWeight: 700, fontSize: 16 }}>{usersActive}</span>
                  )}
                />
                <div style={{ fontSize: 13 }}>
                  <div style={{ fontWeight: 600 }}>{usersActive} Active Accounts</div>
                  <div style={{ opacity: 0.82, fontSize: 12 }}>{rolesTotal} Roles Configured</div>
                </div>
              </div>
            </div>
          </Col>

          <Col xs={24} md={8}>
            <div style={glassCardStyle} onClick={() => navigate('/app/audit-logs')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6, opacity: 0.9 }}>
                  <CheckCircleOutlined /> &nbsp;MODULES &amp; ACTIVITY
                </span>
                <ArrowRightOutlined style={{ opacity: 0.8 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <Progress
                  type="circle"
                  percent={auditTodayPct}
                  size={74}
                  strokeColor="#2dd4bf"
                  railColor="rgba(255,255,255,0.22)"
                  format={() => (
                    <span style={{ color: '#ffffff', fontWeight: 700, fontSize: 16 }}>{entitledModules}</span>
                  )}
                />
                <div style={{ fontSize: 13 }}>
                  <div style={{ fontWeight: 600 }}>{entitledModules} Enabled Modules</div>
                  <div style={{ opacity: 0.82, fontSize: 12 }}>
                    {auditToday} events today • {auditWeek} (7d)
                  </div>
                </div>
              </div>
            </div>
          </Col>
        </Row>

        {/* Quick Action Pill Row */}
        <Space size={10} wrap>
          <Button
            style={quickActionStyle}
            icon={<UserAddOutlined />}
            onClick={() => navigate('/app/module/admissions/new')}
          >
            Student Admission
          </Button>
          <Button
            style={quickActionStyle}
            icon={<SolutionOutlined />}
            onClick={() => navigate('/app/module/students')}
          >
            Students
          </Button>
          <Button
            style={quickActionStyle}
            icon={<WalletOutlined />}
            onClick={() => navigate('/app/module/fees')}
          >
            Fees &amp; Structures
          </Button>
          <Button
            style={quickActionStyle}
            icon={<CalendarOutlined />}
            onClick={() => navigate('/app/module/attendance')}
          >
            Attendance
          </Button>
          <Button
            style={quickActionStyle}
            icon={<NotificationOutlined />}
            onClick={() => navigate('/app/module/notices')}
          >
            Add Notice
          </Button>
        </Space>
      </div>

      {/* 4 Crisp White Horizontal KPI Cards */}
      <Row gutter={[18, 18]} style={{ marginBottom: 22 }}>
        {kpiCards.map((kpi) => (
          <Col xs={12} sm={12} lg={6} key={kpi.title}>
            <AnimatedCard
              hoverLift
              onClick={kpi.onClick}
              style={{
                cursor: kpi.onClick ? 'pointer' : 'default',
                height: '100%',
              }}
              styles={{ body: { padding: '18px 20px' } }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: kpi.iconBg,
                    color: kpi.iconColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    flexShrink: 0,
                  }}
                >
                  {kpi.icon}
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: '#021D6E',
                      lineHeight: 1.15,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {kpi.value.toLocaleString()}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: '#64748b',
                      letterSpacing: 0.5,
                      marginTop: 3,
                    }}
                  >
                    {kpi.title}
                  </div>
                </div>
              </div>
            </AnimatedCard>
          </Col>
        ))}
      </Row>

      {/* Academic Configuration Progress & Quick Actions (Screen 1 Design) */}
      {(() => {
        const sessionsList = sessionsQuery.data || [];
        const programsList = programsQuery.data || [];
        const coursesList = coursesQuery.data || [];
        const intakesList = intakesQuery.data || [];
        const batchesCount = programsList.reduce((acc: number, p: any) => acc + (p.batches?.length || 0), 0);

        const setupSteps = [
          {
            label: 'Academic Year',
            count: sessionsList.length,
            done: sessionsList.length > 0,
            path: '/app/module/academic-sessions',
            icon: <CalendarOutlined />,
          },
          {
            label: 'Programs / Courses',
            count: programsList.length,
            done: programsList.length > 0,
            path: '/app/module/programs',
            icon: <BankOutlined />,
          },
          {
            label: 'Curriculum & Subjects',
            count: coursesList.length,
            done: coursesList.length > 0,
            path: '/app/module/courses',
            icon: <BookOutlined />,
          },
          {
            label: 'Intakes',
            count: intakesList.length,
            done: intakesList.length > 0,
            path: '/app/module/intakes',
            icon: <CalendarOutlined />,
          },
          {
            label: 'Batches & Shifts',
            count: batchesCount,
            done: batchesCount > 0,
            path: '/app/module/batches',
            icon: <TeamOutlined />,
          },
        ];
        const completedCount = setupSteps.filter((s) => s.done).length;
        const pct = Math.round((completedCount / setupSteps.length) * 100);

        return (
          <Row gutter={[20, 20]} style={{ marginBottom: 22 }}>
            <Col xs={24} lg={15}>
              <AnimatedCard title="Configuration Progress" extra={<Tag color={pct === 100 ? 'green' : 'purple'}>{pct}%</Tag>}>
                <Progress percent={pct} strokeColor="#12B76A" showInfo={false} style={{ marginBottom: 16 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {setupSteps.map((step) => (
                    <div
                      key={step.path}
                      onClick={() => navigate(step.path)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: '1px solid #E6ECF8',
                        background: '#faf9fe',
                        cursor: 'pointer',
                      }}
                    >
                      <Space size={10}>
                        <CheckCircleFilled style={{ color: step.done ? '#12B76A' : '#cbd5e1', fontSize: 17 }} />
                        <span style={{ fontWeight: 600, color: '#021D6E' }}>
                          {step.label} ({step.count})
                        </span>
                      </Space>
                      <ArrowRightOutlined style={{ color: '#64748b', fontSize: 12 }} />
                    </div>
                  ))}
                </div>
              </AnimatedCard>
            </Col>

            <Col xs={24} lg={9}>
              <AnimatedCard title="Quick Actions" style={{ height: '100%' }}>
                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                  <Button block icon={<PlusOutlined />} onClick={() => navigate('/app/module/academic-sessions')}>
                    Add Academic Year
                  </Button>
                  <Button block icon={<PlusOutlined />} onClick={() => navigate('/app/module/programs')}>
                    Add Program
                  </Button>
                  <Button block icon={<PlusOutlined />} onClick={() => navigate('/app/module/intakes')}>
                    Add Intake
                  </Button>
                  <Button block icon={<PlusOutlined />} onClick={() => navigate('/app/module/batches')}>
                    Add Batch
                  </Button>
                  <Button block type="primary" icon={<UserAddOutlined />} onClick={() => navigate('/app/module/admissions/new')}>
                    Student Admission
                  </Button>
                </Space>
              </AnimatedCard>
            </Col>
          </Row>
        );
      })()}

      {/* Balanced 2-Column Workspace */}
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={10}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            {(data.users_by_role || []).some((r: any) => Number(r.users_count) > 0) && (
              <ColumnBarInfographic
                title="Staff & Portal Roles"
                subtitle="Active users by role"
                items={(data.users_by_role || [])
                  .filter((r: any) => Number(r.users_count) > 0)
                  .slice(0, 6)
                  .map((r: any, idx: number) => ({
                    label: r.name.replace('Institute ', '').replace('Officer', 'Off.'),
                    value: Number(r.users_count || 0),
                    color: ['#032DA1', '#0E7490', '#12B76A', '#1D4ED8', '#F79009', '#2E90FA'][idx % 6],
                    hint: `${r.name}: ${r.users_count} user(s)`,
                  }))}
              />
            )}

            <AnimatedCard
              title="Campus Branches"
              extra={
                <Button size="small" type="link" onClick={() => navigate('/app/branches')}>
                  Manage →
                </Button>
              }
            >
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={data.branches || []}
                columns={[
                  {
                    title: 'Code',
                    dataIndex: 'code',
                    width: 90,
                    render: (c) => (
                      <Tag
                        style={{
                          borderRadius: 6,
                          background: '#EEF3FF',
                          color: '#032DA1',
                          borderColor: '#D5DFF2',
                          fontWeight: 600,
                        }}
                      >
                        {c}
                      </Tag>
                    ),
                  },
                  {
                    title: 'Branch',
                    render: (_, r: any) => (
                      <span>
                        <strong style={{ color: '#021D6E' }}>{r.name}</strong>
                        {r.is_main && (
                          <Tag color="purple" style={{ marginLeft: 6, borderRadius: 6 }}>
                            Main
                          </Tag>
                        )}
                      </span>
                    ),
                  },
                  {
                    title: 'Status',
                    dataIndex: 'status',
                    width: 100,
                    render: (s) => <StatusBadge status={s} />,
                  },
                ]}
              />
            </AnimatedCard>
          </Space>
        </Col>

        <Col xs={24} lg={14}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            <AnimatedCard
              title="Recent Institution Activity"
              extra={
                <Button size="small" type="link" onClick={() => navigate('/app/audit-logs')}>
                  View All →
                </Button>
              }
            >
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={data.recent_audits || []}
                locale={{ emptyText: 'No activity recorded yet.' }}
                columns={[
                  {
                    title: 'Action',
                    dataIndex: 'action',
                    width: 170,
                    render: (a) => (
                      <code style={{ color: '#032DA1', fontSize: 12 }}>{a}</code>
                    ),
                  },
                  { title: 'Description', dataIndex: 'description' },
                  {
                    title: 'Time (BS/AD)',
                    dataIndex: 'created_at',
                    width: 150,
                    render: (v) => <DualDateText value={v} />,
                  },
                ]}
              />
            </AnimatedCard>

            <AnimatedCard
              title={
                <Space>
                  <BankOutlined style={{ color: '#032DA1' }} />
                  <span>Active Modules</span>
                </Space>
              }
            >
              <Space size={[8, 8]} wrap>
                {(institution?.enabled_modules || []).map((m) => (
                  <Tag
                    key={m.code}
                    style={{
                      padding: '4px 12px',
                      fontSize: 12.5,
                      borderRadius: 8,
                      background: '#f6f7fb',
                      color: '#334155',
                      border: '1px solid #e2dff0',
                      margin: 0,
                    }}
                  >
                    {m.name}
                  </Tag>
                ))}
              </Space>
            </AnimatedCard>
          </Space>
        </Col>
      </Row>
    </AnimatedPage>
  );
};
