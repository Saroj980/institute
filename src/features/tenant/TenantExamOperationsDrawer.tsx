import React, { useState } from 'react';
import {
  CalendarOutlined,
  DeleteOutlined,
  PlusOutlined,
  TeamOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { DualDatePicker, StatusBadge, notify } from '../../widgets';

interface Props {
  exam: any | null;
  open: boolean;
  onClose: () => void;
}

export const TenantExamOperationsDrawer: React.FC<Props> = ({ exam, open, onClose }) => {
  const queryClient = useQueryClient();
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const [selectedSchemeId, setSelectedSchemeId] = useState<number | undefined>();

  const [scheduleForm] = Form.useForm();
  const [examinerForm] = Form.useForm();
  const [candidateForm] = Form.useForm();

  const overviewQuery = useQuery({
    queryKey: ['tenant-exam-operations', exam?.id],
    enabled: Boolean(open && exam?.id),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/exams/${exam.id}/operations`)).data.data,
  });

  const coursesQuery = useQuery({
    queryKey: ['tenant-courses', exam?.program_id],
    enabled: Boolean(open && exam?.program_id),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses', { params: { program_id: exam.program_id } })).data.data,
  });

  const assessmentSchemesQuery = useQuery({
    queryKey: ['tenant-assessment-schemes'],
    enabled: Boolean(open),
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/assessment-schemes')).data.data,
  });

  const instructorsQuery = useQuery({
    queryKey: ['tenant-instructors-list'],
    enabled: Boolean(open),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/persons', { params: { role: 'instructor' } })).data.data,
  });

  const refreshOverview = async () => {
    await queryClient.invalidateQueries({ queryKey: ['tenant-exam-operations', exam?.id] });
    await queryClient.invalidateQueries({ queryKey: ['tenant-exams'] });
  };

  const snapshotMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post(`/tenant/exams/${exam.id}/subjects/snapshot`, {
          course_ids: selectedCourseIds,
          assessment_scheme_id: selectedSchemeId || exam.assessment_scheme_id,
        })
      ).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setSelectedCourseIds([]);
      await refreshOverview();
    },
    onError: (err: any) => notify.error('Snapshot Error', err?.response?.data?.message || 'Unable to snapshot subjects'),
  });

  const addScheduleMutation = useMutation({
    mutationFn: async (vals: any) => {
      const payload = {
        ...vals,
        exam_date_ad: vals.exam_date_dual?.ad,
        exam_date_bs: vals.exam_date_dual?.bs,
      };
      delete payload.exam_date_dual;
      return (await tenantClient.post(`/tenant/exams/${exam.id}/schedules`, payload)).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      scheduleForm.resetFields();
      await refreshOverview();
    },
    onError: (err: any) => notify.error('Schedule Error', err?.response?.data?.message || 'Unable to save schedule'),
  });

  const deleteScheduleMutation = useMutation({
    mutationFn: async (scheduleId: number) => (await tenantClient.delete(`/tenant/exams/schedules/${scheduleId}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshOverview();
    },
  });

  const addExaminerMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post(`/tenant/exams/${exam.id}/examiners`, vals)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      examinerForm.resetFields();
      await refreshOverview();
    },
    onError: (err: any) => notify.error('Examiner Error', err?.response?.data?.message || 'Unable to assign examiner'),
  });

  const deleteExaminerMutation = useMutation({
    mutationFn: async (examinerId: number) => (await tenantClient.delete(`/tenant/exams/examiners/${examinerId}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshOverview();
    },
  });

  const generateCandidatesMutation = useMutation({
    mutationFn: async (vals: any) =>
      (await tenantClient.post(`/tenant/exams/${exam.id}/candidates/generate`, vals)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshOverview();
    },
    onError: (err: any) => notify.error('Candidate Error', err?.response?.data?.message || 'Unable to generate candidates'),
  });

  const updateCandidateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: any }) =>
      (await tenantClient.patch(`/tenant/exams/candidates/${id}`, payload)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await refreshOverview();
    },
  });

  const overview = overviewQuery.data;
  const subjects = overview?.subjects || [];
  const schedules = overview?.schedules || [];
  const examiners = overview?.examiners || [];
  const candidates = overview?.candidates || [];
  const programCourses = (coursesQuery.data || []).filter(
    (c: any) => !exam?.semester_id || !c.semester_id || Number(c.semester_id) === Number(exam.semester_id)
  );
  const schemes = assessmentSchemesQuery.data || [];
  const instructors = instructorsQuery.data || [];

  return (
    <Drawer
      title={exam ? `${exam.name} (${exam.code}) — Exam Operations` : 'Exam Operations'}
      open={open}
      onClose={onClose}
      width={920}
    >
      <Tabs
        items={[
          {
            key: 'subjects',
            label: `Subjects & Components (${subjects.length})`,
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Row gutter={12} align="bottom">
                  <Col xs={24} md={11}>
                    <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                      Select Curriculum Subjects
                    </Typography.Text>
                    <Select
                      mode="multiple"
                      style={{ width: '100%' }}
                      placeholder="Pick subjects from curriculum..."
                      value={selectedCourseIds}
                      onChange={setSelectedCourseIds}
                      options={programCourses.map((c: any) => ({
                        value: c.id,
                        label: `${c.code} — ${c.name}`,
                      }))}
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                      Assessment Scheme
                    </Typography.Text>
                    <Select
                      style={{ width: '100%' }}
                      placeholder="Use exam default scheme"
                      allowClear
                      value={selectedSchemeId ?? exam?.assessment_scheme_id}
                      onChange={setSelectedSchemeId}
                      options={schemes.map((s: any) => ({
                        value: s.id,
                        label: `${s.name} (v${s.version_no})`,
                      }))}
                    />
                  </Col>
                  <Col xs={24} md={5}>
                    <Button
                      type="primary"
                      block
                      icon={<PlusOutlined />}
                      disabled={selectedCourseIds.length === 0}
                      loading={snapshotMutation.isPending}
                      onClick={() => snapshotMutation.mutate()}
                    >
                      Snapshot
                    </Button>
                  </Col>
                </Row>

                <Table
                  rowKey="id"
                  size="small"
                  loading={overviewQuery.isLoading}
                  dataSource={subjects}
                  pagination={false}
                  locale={{ emptyText: <Empty description="No subjects snapshotted yet." /> }}
                  columns={[
                    {
                      title: 'Subject',
                      render: (_: any, s: any) => (
                        <div>
                          <strong>{s.subject_name_snapshot || s.course_name}</strong>
                          <div style={{ fontSize: 12, color: '#64748B' }}>
                            <code>{s.subject_code_snapshot || s.course_code}</code>
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Components Snapshot',
                      render: (_: any, s: any) => (
                        <Space size={[4, 4]} wrap>
                          {(s.components || []).map((c: any) => (
                            <Tag key={c.id} color={c.category === 'practical' ? 'cyan' : 'blue'}>
                              {c.name_snapshot} ({Number(c.maximum_marks)})
                            </Tag>
                          ))}
                        </Space>
                      ),
                    },
                    {
                      title: 'Full / Pass',
                      width: 110,
                      render: (_: any, s: any) => `${Number(s.full_marks ?? 100)} / ${Number(s.pass_marks ?? 40)}`,
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            key: 'schedules',
            label: (
              <span>
                <CalendarOutlined /> Schedule ({schedules.length})
              </span>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Form form={scheduleForm} layout="vertical" onFinish={(v) => addScheduleMutation.mutate(v)}>
                  <Row gutter={10}>
                    <Col xs={24} md={8}>
                      <Form.Item name="exam_subject_id" label="Exam Subject" rules={[{ required: true }]}>
                        <Select
                          placeholder="Select subject"
                          options={subjects.map((s: any) => ({
                            value: s.id,
                            label: `${s.subject_code_snapshot || s.course_code} — ${s.subject_name_snapshot || s.course_name}`,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="exam_date_dual" label="Exam Date (AD / BS)" rules={[{ required: true }]}>
                        <DualDatePicker />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={4}>
                      <Form.Item name="start_time" label="Start Time" rules={[{ required: true }]} initialValue="10:00">
                        <Input placeholder="10:00" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={4}>
                      <Form.Item name="end_time" label="End Time" rules={[{ required: true }]} initialValue="13:00">
                        <Input placeholder="13:00" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={8}>
                      <Form.Item name="venue" label="Venue / Room / Lab">
                        <Input placeholder="e.g. Hall A / Computer Lab 2" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Item name="exam_mode" label="Mode" initialValue="written" rules={[{ required: true }]}>
                        <Select
                          options={[
                            { value: 'written', label: 'Written' },
                            { value: 'practical', label: 'Practical' },
                            { value: 'oral', label: 'Oral / Viva' },
                            { value: 'online', label: 'Online' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={10} style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 24 }}>
                      <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={addScheduleMutation.isPending}>
                        Add Schedule
                      </Button>
                    </Col>
                  </Row>
                </Form>

                <Table
                  rowKey="id"
                  size="small"
                  dataSource={schedules}
                  pagination={false}
                  columns={[
                    { title: 'Subject', dataIndex: 'subject_name_snapshot' },
                    {
                      title: 'Date',
                      render: (_: any, r: any) => `${r.exam_date_bs || r.exam_date_ad} (${r.start_time}–${r.end_time})`,
                    },
                    { title: 'Venue', dataIndex: 'venue', render: (v: string) => v || '—' },
                    { title: 'Mode', dataIndex: 'exam_mode', render: (m: string) => <Tag>{m}</Tag> },
                    {
                      title: 'Action',
                      width: 70,
                      render: (_: any, r: any) => (
                        <Popconfirm title="Remove schedule?" onConfirm={() => deleteScheduleMutation.mutate(r.id)}>
                          <Button size="small" danger icon={<DeleteOutlined />} />
                        </Popconfirm>
                      ),
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            key: 'examiners',
            label: (
              <span>
                <UserSwitchOutlined /> Examiners ({examiners.length})
              </span>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Form form={examinerForm} layout="vertical" onFinish={(v) => addExaminerMutation.mutate(v)}>
                  <Row gutter={10}>
                    <Col xs={24} md={7}>
                      <Form.Item name="exam_subject_id" label="Exam Subject" rules={[{ required: true }]}>
                        <Select
                          placeholder="Select subject"
                          options={subjects.map((s: any) => ({
                            value: s.id,
                            label: s.subject_name_snapshot || s.course_name,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item name="instructor_profile_id" label="Internal Instructor (Optional)">
                        <Select
                          allowClear
                          placeholder="Pick staff"
                          options={instructors.map((i: any) => ({
                            value: i.instructor_profile_id,
                            label: i.full_name_en,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={5}>
                      <Form.Item name="examiner_name" label="Or External Name">
                        <Input placeholder="External examiner name" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={4}>
                      <Form.Item name="examiner_role" label="Role" initialValue="teacher" rules={[{ required: true }]}>
                        <Select
                          options={[
                            { value: 'teacher', label: 'Teacher' },
                            { value: 'internal', label: 'Internal' },
                            { value: 'external', label: 'External' },
                            { value: 'assessor', label: 'Assessor' },
                            { value: 'invigilator', label: 'Invigilator' },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={2} style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 24 }}>
                      <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={addExaminerMutation.isPending}>
                        Add
                      </Button>
                    </Col>
                  </Row>
                </Form>

                <Table
                  rowKey="id"
                  size="small"
                  dataSource={examiners}
                  pagination={false}
                  columns={[
                    { title: 'Subject', dataIndex: 'subject_name_snapshot' },
                    { title: 'Examiner', dataIndex: 'examiner_name', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Role', dataIndex: 'examiner_role', render: (r: string) => <Tag color="geekblue">{r}</Tag> },
                    {
                      title: 'Action',
                      width: 70,
                      render: (_: any, r: any) => (
                        <Popconfirm title="Remove examiner?" onConfirm={() => deleteExaminerMutation.mutate(r.id)}>
                          <Button size="small" danger icon={<DeleteOutlined />} />
                        </Popconfirm>
                      ),
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            key: 'candidates',
            label: (
              <span>
                <TeamOutlined /> Candidates & Roll ({candidates.length})
              </span>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Form
                  form={candidateForm}
                  layout="inline"
                  initialValues={{ require_active_enrollment: true, require_fee_clearance: false }}
                  onFinish={(v) => generateCandidatesMutation.mutate(v)}
                >
                  <Form.Item name="require_active_enrollment" label="Active Enrollment" valuePropName="checked">
                    <Switch size="small" />
                  </Form.Item>
                  <Form.Item name="min_attendance_percent" label="Min Attendance %">
                    <InputNumber min={0} max={100} placeholder="Optional" style={{ width: 95 }} />
                  </Form.Item>
                  <Form.Item name="require_fee_clearance" label="Fee Clearance" valuePropName="checked">
                    <Switch size="small" />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={generateCandidatesMutation.isPending}>
                      Generate Candidates & Roll
                    </Button>
                  </Form.Item>
                </Form>

                <Table
                  rowKey="id"
                  size="small"
                  dataSource={candidates}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Roll No.', dataIndex: 'roll_number', render: (r: string) => <code>{r}</code> },
                    {
                      title: 'Student',
                      render: (_: any, c: any) => (
                        <div>
                          <strong>{c.full_name_en}</strong>
                          <div style={{ fontSize: 12, color: '#64748B' }}>{c.student_number}</div>
                        </div>
                      ),
                    },
                    {
                      title: 'Eligibility',
                      dataIndex: 'eligibility_status',
                      render: (st: string) => <StatusBadge status={st} />,
                    },
                    { title: 'Notes', dataIndex: 'eligibility_notes', render: (n: string) => n || '—' },
                    {
                      title: 'Toggle',
                      width: 140,
                      render: (_: any, c: any) => (
                        <Select
                          size="small"
                          value={c.eligibility_status}
                          style={{ width: 125 }}
                          onChange={(val) => updateCandidateMutation.mutate({ id: c.id, payload: { eligibility_status: val } })}
                          options={[
                            { value: 'eligible', label: 'Eligible' },
                            { value: 'ineligible', label: 'Ineligible' },
                            { value: 'withheld', label: 'Withheld' },
                            { value: 'withdrawn', label: 'Withdrawn' },
                          ]}
                        />
                      ),
                    },
                  ]}
                />
              </div>
            ),
          },
        ]}
      />
    </Drawer>
  );
};
