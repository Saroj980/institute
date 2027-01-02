import React from 'react';
import {
  ArrowLeftOutlined,
  BookOutlined,
  CalendarOutlined,
  EditOutlined,
  WalletOutlined,
  FileTextOutlined,
  HistoryOutlined,
  IdcardOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Col,
  Descriptions,
  Empty,
  Row,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge } from '../../widgets';

export const TenantStudentDetailPage: React.FC = () => {
  const { personId } = useParams<{ personId: string }>();
  const navigate = useNavigate();

  const detailQuery = useQuery({
    queryKey: ['tenant-student-360', personId],
    enabled: Boolean(personId),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/persons/${personId}/student-360`)).data.data,
  });

  const data = detailQuery.data;
  const person = data?.person;
  const enrollments = data?.enrollments || [];
  const attendance = data?.attendance || { summary: {}, records: [] };
  const fees = data?.fees?.assignments || [];
  const exams = data?.exams || { candidates: [], marks: [] };
  const history = data?.history || [];
  const primaryEnrollment = enrollments[0];

  const totalFeeNet = fees.reduce(
    (sum: number, f: any) =>
      sum + Number(f.net_amount ?? Math.max(0, Number(f.base_amount ?? f.amount ?? 0) - Number(f.discount_amount || 0))),
    0
  );

  return (
    <AnimatedPage>
      <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/app/module/students')}>
          Back to Students Directory
        </Button>
        {personId && (
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => navigate(`/app/module/students/${personId}/edit`)}
          >
            Edit Student Profile
          </Button>
        )}
      </div>

      {detailQuery.isLoading ? (
        <AnimatedCard loading />
      ) : !person ? (
        <AnimatedCard>
          <Empty description="Student record not found." />
        </AnimatedCard>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Hero Header */}
          <div
            style={{
              background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 58%, #1D4ED8 100%)',
              borderRadius: 16,
              padding: '22px 24px',
              color: '#FFFFFF',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <Space size={8} wrap>
                  <Tag color="blue" style={{ margin: 0 }}>{person.person_code}</Tag>
                  {person.student_profile?.student_number && (
                    <Tag color="cyan" style={{ margin: 0 }}>Student #{person.student_profile.student_number}</Tag>
                  )}
                  <Tag color={person.status === 'active' ? 'green' : 'default'} style={{ margin: 0 }}>
                    {String(person.status || 'active').toUpperCase()}
                  </Tag>
                </Space>
                <Typography.Title level={3} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                  {person.full_name_en} {person.full_name_np ? `(${person.full_name_np})` : ''}
                </Typography.Title>
                <Typography.Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13.5 }}>
                  {primaryEnrollment
                    ? `${primaryEnrollment.program_name}${primaryEnrollment.semester_name ? ` • ${primaryEnrollment.semester_name}` : ''}${primaryEnrollment.batch_name ? ` • ${primaryEnrollment.batch_name}` : ''}`
                    : 'No active program enrollment'}
                </Typography.Text>
              </div>
              <Space direction="vertical" size={4} style={{ textAlign: 'right' }}>
                {person.primary_phone && <Tag color="geekblue" style={{ margin: 0 }}>{person.primary_phone}</Tag>}
                {person.primary_email && <Tag color="purple" style={{ margin: 0 }}>{person.primary_email}</Tag>}
              </Space>
            </div>
          </div>

          {/* Summary KPI Strip */}
          <Row gutter={[14, 14]}>
            <Col xs={12} md={6}>
              <AnimatedCard>
                <Statistic
                  title="Enrolled Programs"
                  value={enrollments.length}
                  prefix={<BookOutlined style={{ color: '#032DA1' }} />}
                />
              </AnimatedCard>
            </Col>
            <Col xs={12} md={6}>
              <AnimatedCard>
                <Statistic
                  title="Attendance Rate"
                  value={attendance.summary?.percent != null ? `${attendance.summary.percent}%` : '—'}
                  prefix={<CalendarOutlined style={{ color: '#059669' }} />}
                />
              </AnimatedCard>
            </Col>
            <Col xs={12} md={6}>
              <AnimatedCard>
                <Statistic
                  title="Net Fee Assigned"
                  value={`NPR ${totalFeeNet.toLocaleString()}`}
                  prefix={<WalletOutlined style={{ color: '#D97706' }} />}
                />
              </AnimatedCard>
            </Col>
            <Col xs={12} md={6}>
              <AnimatedCard>
                <Statistic
                  title="Exams Registered"
                  value={exams.candidates.length}
                  prefix={<FileTextOutlined style={{ color: '#7C3AED' }} />}
                />
              </AnimatedCard>
            </Col>
          </Row>

          {/* 360 Tabs */}
          <AnimatedCard>
            <Tabs
              items={[
                {
                  key: 'academic',
                  label: (
                    <span>
                      <IdcardOutlined /> Profile &amp; Academic
                    </span>
                  ),
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                      <Descriptions title="Identity & Contact" bordered size="small" column={{ xs: 1, md: 2 }}>
                        <Descriptions.Item label="Person Code">{person.person_code}</Descriptions.Item>
                        <Descriptions.Item label="Student No.">{person.student_profile?.student_number || '—'}</Descriptions.Item>
                        <Descriptions.Item label="Gender">{person.gender || '—'}</Descriptions.Item>
                        <Descriptions.Item label="DOB (BS / AD)">
                          {person.dob_bs || '—'} / {person.dob_ad || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="IEMIS ID">{person.student_profile?.iemis_id || '—'}</Descriptions.Item>
                        <Descriptions.Item label="CTEVT Reg. No.">{person.student_profile?.ctevt_reg_number || '—'}</Descriptions.Item>
                        <Descriptions.Item label="Citizenship">{person.citizenship_number || '—'}</Descriptions.Item>
                        <Descriptions.Item label="Admission Date">
                          {person.student_profile?.admission_date_bs || person.student_profile?.admission_date_ad || '—'}
                        </Descriptions.Item>
                      </Descriptions>

                      <div>
                        <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                          Academic Enrollments ({enrollments.length})
                        </Typography.Title>
                        <Table
                          rowKey="id"
                          size="small"
                          pagination={false}
                          dataSource={enrollments}
                          locale={{ emptyText: <Empty description="No academic enrollments found." /> }}
                          columns={[
                            {
                              title: 'Program / Course',
                              render: (_: any, e: any) => (
                                <div>
                                  <strong>{e.program_name}</strong>
                                  <div style={{ fontSize: 12, color: '#64748B' }}><code>{e.program_code}</code></div>
                                </div>
                              ),
                            },
                            { title: 'Session', dataIndex: 'session_name', render: (s: string) => s || '—' },
                            { title: 'Intake', dataIndex: 'intake_name', render: (i: string) => i || '—' },
                            { title: 'Semester / Phase', dataIndex: 'semester_name', render: (s: string) => s || '—' },
                            {
                              title: 'Batch / Shift',
                              render: (_: any, e: any) =>
                                e.batch_name || e.section_name
                                  ? `${e.batch_name || '—'}${e.section_name ? ` • ${e.section_name}` : ''}`
                                  : 'Direct Enrollment',
                            },
                            { title: 'Roll No.', dataIndex: 'roll_number', render: (r: string) => <code>{r || '—'}</code> },
                            { title: 'Enrolled Date', dataIndex: 'enrolled_date_ad' },
                            { title: 'Status', dataIndex: 'enrollment_status', render: (st: string) => <StatusBadge status={st} /> },
                          ]}
                        />
                      </div>

                      {(person.addresses || []).length > 0 && (
                        <div>
                          <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                            Addresses
                          </Typography.Title>
                          <Space direction="vertical" style={{ width: '100%' }}>
                            {person.addresses.map((a: any) => (
                              <div key={a.id} style={{ padding: '10px 14px', border: '1px solid #E2E8F5', borderRadius: 10 }}>
                                <Tag color="purple" style={{ textTransform: 'capitalize' }}>{a.address_type}</Tag>{' '}
                                {[a.province_name, a.district_name, a.municipality_name, a.ward_number ? `Ward ${a.ward_number}` : null, a.street_tole]
                                  .filter(Boolean)
                                  .join(', ')}
                              </div>
                            ))}
                          </Space>
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'attendance',
                  label: (
                    <span>
                      <CalendarOutlined /> Attendance ({attendance.summary?.total || 0})
                    </span>
                  ),
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <Space wrap>
                        <Tag color="green">Present: {attendance.summary?.present || 0}</Tag>
                        <Tag color="orange">Late: {attendance.summary?.late || 0}</Tag>
                        <Tag color="red">Absent: {attendance.summary?.absent || 0}</Tag>
                        <Tag color="blue">Excused: {attendance.summary?.excused || 0}</Tag>
                      </Space>
                      <Table
                        rowKey="id"
                        size="small"
                        dataSource={attendance.records}
                        pagination={{ pageSize: 15 }}
                        locale={{ emptyText: <Empty description="No attendance records yet." /> }}
                        columns={[
                          { title: 'Date (BS / AD)', render: (_: any, r: any) => `${r.attendance_date_bs || '—'} / ${r.attendance_date_ad}` },
                          { title: 'Group / Shift', render: (_: any, r: any) => r.section_name || '—' },
                          { title: 'Status', dataIndex: 'status', render: (st: string) => <StatusBadge status={st} /> },
                          { title: 'Remarks', dataIndex: 'remarks', render: (t: string) => t || '—' },
                        ]}
                      />
                    </div>
                  ),
                },
                {
                  key: 'fees',
                  label: (
                    <span>
                      <WalletOutlined /> Fees &amp; Payments ({fees.length})
                    </span>
                  ),
                  children: (
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={fees}
                      pagination={false}
                      locale={{ emptyText: <Empty description="No fee assignments or invoices yet." /> }}
                      columns={[
                        { title: 'Fee Type / Structure', render: (_: any, f: any) => f.fee_type_name || f.structure_name || `Fee #${f.id}` },
                        { title: 'Amount', dataIndex: 'base_amount', render: (v: any, f: any) => `NPR ${Number(v ?? f.amount ?? 0).toLocaleString()}` },
                        { title: 'Discount', dataIndex: 'discount_amount', render: (v: any) => `NPR ${Number(v || 0).toLocaleString()}` },
                        {
                          title: 'Net Payable',
                          render: (_: any, f: any) => (
                            <strong>
                              NPR {Number(f.net_amount ?? Math.max(0, Number(f.base_amount ?? f.amount ?? 0) - Number(f.discount_amount || 0))).toLocaleString()}
                            </strong>
                          ),
                        },
                        { title: 'Status', dataIndex: 'status', render: (st: string) => <StatusBadge status={st || 'active'} /> },
                      ]}
                    />
                  ),
                },
                {
                  key: 'exams',
                  label: (
                    <span>
                      <FileTextOutlined /> Examinations &amp; Results ({exams.candidates.length})
                    </span>
                  ),
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={exams.candidates}
                        locale={{ emptyText: <Empty description="No exam registrations yet." /> }}
                        columns={[
                          { title: 'Exam', render: (_: any, c: any) => <strong>{c.exam_name}</strong> },
                          { title: 'Roll No.', dataIndex: 'roll_number', render: (r: string) => <code>{r}</code> },
                          { title: 'Eligibility', dataIndex: 'eligibility_status', render: (st: string) => <StatusBadge status={st} /> },
                          { title: 'Exam Status', dataIndex: 'exam_status', render: (st: string) => <StatusBadge status={st} /> },
                        ]}
                      />

                      {exams.marks.length > 0 && (
                        <div>
                          <Typography.Title level={5} style={{ margin: '0 0 8px', color: '#021D6E' }}>
                            Subject Marks &amp; Grades
                          </Typography.Title>
                          <Table
                            rowKey="id"
                            size="small"
                            pagination={false}
                            dataSource={exams.marks}
                            columns={[
                              { title: 'Exam', dataIndex: 'exam_name' },
                              { title: 'Subject', render: (_: any, m: any) => `${m.course_code} — ${m.course_name}` },
                              { title: 'TH', dataIndex: 'theory_obtained', render: (v: any) => v ?? '—' },
                              { title: 'PR', dataIndex: 'practical_obtained', render: (v: any) => v ?? '—' },
                              { title: 'Total', dataIndex: 'total_obtained', render: (v: any) => <strong>{v}</strong> },
                              { title: 'Grade', dataIndex: 'grade_letter', render: (g: string) => <Tag color="blue">{g}</Tag> },
                              {
                                title: 'Result',
                                dataIndex: 'is_passed',
                                render: (p: boolean) => <Tag color={p ? 'green' : 'red'}>{p ? 'PASS' : 'FAIL'}</Tag>,
                              },
                            ]}
                          />
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'guardians',
                  label: (
                    <span>
                      <UserOutlined /> Guardians &amp; Documents ({(person.guardians || []).length + (person.documents || []).length})
                    </span>
                  ),
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={person.guardians || []}
                        locale={{ emptyText: <Empty description="No guardians linked." /> }}
                        columns={[
                          { title: 'Name', dataIndex: 'full_name_en', render: (n: string) => <strong>{n}</strong> },
                          {
                            title: 'Relation',
                            render: (_: any, g: any) => <Tag>{g.relationship || g.relationship_type || 'guardian'}</Tag>,
                          },
                          {
                            title: 'Phone',
                            render: (_: any, g: any) => g.phone || g.primary_phone || '—',
                          },
                          {
                            title: 'Email',
                            render: (_: any, g: any) => g.email || g.primary_email || '—',
                          },
                        ]}
                      />
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={person.documents || []}
                        locale={{ emptyText: <Empty description="No documents uploaded." /> }}
                        columns={[
                          { title: 'Document', dataIndex: 'title', render: (t: string) => <strong>{t}</strong> },
                          { title: 'Type', dataIndex: 'document_type_code', render: (c: string) => <Tag>{c}</Tag> },
                          { title: 'Verified', dataIndex: 'verification_status', render: (v: string) => <StatusBadge status={v || 'pending'} /> },
                        ]}
                      />
                    </div>
                  ),
                },
                {
                  key: 'history',
                  label: (
                    <span>
                      <HistoryOutlined /> History ({history.length})
                    </span>
                  ),
                  children:
                    history.length === 0 ? (
                      <Empty description="No audit history recorded yet." />
                    ) : (
                      <Timeline
                        items={history.map((h: any) => ({
                          dot: <SafetyCertificateOutlined style={{ color: '#032DA1' }} />,
                          children: (
                            <div>
                              <strong>{h.action}</strong> — {h.description}
                              <div style={{ fontSize: 12, color: '#64748B' }}>{h.created_at}</div>
                            </div>
                          ),
                        }))}
                      />
                    ),
                },
              ]}
            />
          </AnimatedCard>
        </div>
      )}
    </AnimatedPage>
  );
};
