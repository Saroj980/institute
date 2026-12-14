import React, { useState } from 'react';
import {
  ArrowLeftOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EditOutlined,
  FileTextOutlined,
  MailOutlined,
  PhoneOutlined,
  ScheduleOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Col,
  Descriptions,
  Empty,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, formatTime12h, notify } from '../../widgets';

const DAYS_OF_WEEK: Record<number, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

const ATT_STATUS_COLORS: Record<string, string> = {
  present: 'green',
  late: 'orange',
  half_day: 'gold',
  absent: 'red',
  on_leave: 'purple',
};

export const TenantInstructorDetailPage: React.FC = () => {
  const { personId } = useParams<{ personId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [filterProgramId, setFilterProgramId] = useState<number | undefined>();
  const [filterSemesterId, setFilterSemesterId] = useState<number | undefined>();
  const [filterBatchId, setFilterBatchId] = useState<number | undefined>();
  const [filterShift, setFilterShift] = useState<string | undefined>();
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState<number[]>([]);

  const detailQuery = useQuery({
    queryKey: ['tenant-instructor-360', personId],
    enabled: Boolean(personId),
    queryFn: async () =>
      (await tenantClient.get<{ data: any }>(`/tenant/persons/${personId}/instructor-360`)).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    enabled: assignModalOpen,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters'],
    enabled: assignModalOpen,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters')).data.data,
  });

  const allCoursesQuery = useQuery({
    queryKey: ['tenant-all-courses'],
    enabled: assignModalOpen,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/courses')).data.data,
  });

  const allSectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    enabled: assignModalOpen,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const saveAssignmentsMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post(`/tenant/persons/${personId}/instructor-assignments`, {
          course_ids: selectedCourseIds,
          section_ids: selectedSectionIds,
        })
      ).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAssignModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['tenant-instructor-360', personId] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-teacher-attendance'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Unable to save assignments.'),
  });

  const data = detailQuery.data;
  const person = data?.person;
  const ip = person?.instructor_profile;
  const branch = data?.branch;
  const courses = data?.assigned_courses || [];
  const sections = data?.class_sections || [];
  const routines = data?.routines || [];
  const attSummary = data?.attendance_summary || {
    total: 0,
    present: 0,
    late: 0,
    half_day: 0,
    absent: 0,
    on_leave: 0,
  };
  const attRecords = data?.attendance_records || [];
  const documents = data?.documents || [];

  const isPartTime = String(ip?.employment_type || '').toLowerCase() === 'part_time';

  const openAssignModal = () => {
    setSelectedCourseIds(courses.map((c: any) => c.id));
    setSelectedSectionIds(sections.map((s: any) => s.id));
    setFilterProgramId(undefined);
    setFilterSemesterId(undefined);
    setFilterBatchId(undefined);
    setFilterShift(undefined);
    setAssignModalOpen(true);
  };

  const modalSemesters = (semestersQuery.data || []).filter(
    (sem: any) => !filterProgramId || sem.program_id === filterProgramId
  );

  const allModalBatches = (programsQuery.data || []).flatMap((p: any) =>
    (p.batches || []).map((b: any) => ({ ...b, program_id: b.program_id ?? p.id, program_code: p.code }))
  );
  const modalBatches = allModalBatches.filter((b: any) => {
    if (filterProgramId && b.program_id !== filterProgramId) return false;
    if (filterSemesterId && b.current_semester_id && b.current_semester_id !== filterSemesterId) return false;
    return true;
  });

  const allModalSections = allSectionsQuery.data || [];
  const availableShifts = Array.from(
    new Set(
      allModalSections
        .filter((s: any) => {
          if (filterProgramId && s.program_id !== filterProgramId) return false;
          if (filterSemesterId && s.semester_id && s.semester_id !== filterSemesterId) return false;
          if (filterBatchId && s.batch_id !== filterBatchId) return false;
          return true;
        })
        .map((s: any) => s.shift)
        .filter(Boolean)
    )
  );

  const modalCourses = (allCoursesQuery.data || []).filter((c: any) => {
    if (filterProgramId && c.program_id !== filterProgramId) return false;
    if (filterSemesterId && c.semester_id !== filterSemesterId) return false;
    return true;
  });

  const modalSections = allModalSections.filter((s: any) => {
    if (filterProgramId && s.program_id !== filterProgramId) return false;
    if (filterSemesterId && s.semester_id && s.semester_id !== filterSemesterId) return false;
    if (filterBatchId && s.batch_id !== filterBatchId) return false;
    if (filterShift && s.shift !== filterShift) return false;
    return true;
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/app/module/instructors')}>
              Back to Instructors
            </Button>
          </Space>
          <Space>
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => navigate(`/app/module/instructors/${personId}/edit`)}
            >
              Edit Instructor
            </Button>
          </Space>
        </div>

        <AnimatedCard loading={detailQuery.isLoading}>
          {!person && !detailQuery.isLoading ? (
            <Empty description="Instructor profile not found." />
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <Avatar size={64} icon={<UserOutlined />} style={{ backgroundColor: '#1D4ED8', flexShrink: 0 }} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Typography.Title level={3} style={{ margin: 0 }}>
                      {person?.full_name_en}
                    </Typography.Title>
                    <Tag color={isPartTime ? 'purple' : 'geekblue'}>
                      {isPartTime ? 'Part-Time (No Time Restriction)' : 'Regular / Full-Time'}
                    </Tag>
                    <Tag color={person?.status === 'active' ? 'green' : 'default'}>
                      {(person?.status || 'active').toUpperCase()}
                    </Tag>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 6, color: '#475569', fontSize: 13 }}>
                    <span>
                      Code: <strong>{ip?.employee_code || '—'}</strong>
                    </span>
                    {branch && (
                      <span>
                        Branch: <strong>{branch.code} — {branch.name}</strong>
                      </span>
                    )}
                    {person?.primary_phone && (
                      <span>
                        <PhoneOutlined style={{ marginRight: 5 }} />
                        {person.primary_phone}
                      </span>
                    )}
                    {person?.primary_email && (
                      <span>
                        <MailOutlined style={{ marginRight: 5 }} />
                        {person.primary_email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </AnimatedCard>

        <Row gutter={[12, 12]}>
          <Col xs={12} sm={6}>
            <AnimatedCard>
              <Statistic title="Assigned Courses" value={courses.length} prefix={<BookOutlined />} />
            </AnimatedCard>
          </Col>
          <Col xs={12} sm={6}>
            <AnimatedCard>
              <Statistic title="Class Routines" value={routines.length} prefix={<ScheduleOutlined />} />
            </AnimatedCard>
          </Col>
          <Col xs={12} sm={6}>
            <AnimatedCard>
              <Statistic
                title="Present Days"
                value={attSummary.present}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#16A34A' }}
              />
            </AnimatedCard>
          </Col>
          <Col xs={12} sm={6}>
            <AnimatedCard>
              <Statistic
                title="Late / Half Day / Absent"
                value={`${attSummary.late} / ${attSummary.half_day} / ${attSummary.absent}`}
                prefix={<ClockCircleOutlined />}
              />
            </AnimatedCard>
          </Col>
        </Row>

        <AnimatedCard>
          <Tabs
            items={[
              {
                key: 'overview',
                label: (
                  <span>
                    <UserOutlined /> Personal &amp; Employment
                  </span>
                ),
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }}>
                      <Descriptions.Item label="Full Name (EN)">{person?.full_name_en || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Full Name (NP)">{person?.full_name_np || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Employee Code">{ip?.employee_code || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Gender">{person?.gender || '—'}</Descriptions.Item>
                      <Descriptions.Item label="DOB (AD / BS)">
                        {person?.dob_ad || '—'} {person?.dob_bs ? `(${person.dob_bs} BS)` : ''}
                      </Descriptions.Item>
                      <Descriptions.Item label="Phone">{person?.primary_phone || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Email">{person?.primary_email || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Citizenship No.">{person?.citizenship_number || '—'}</Descriptions.Item>
                      <Descriptions.Item label="Qualification">{ip?.qualification_summary || '—'}</Descriptions.Item>
                      <Descriptions.Item label="CTEVT ToT Certified">
                        <Tag color={ip?.ctevt_tot_certified ? 'green' : 'default'}>
                          {ip?.ctevt_tot_certified ? 'Yes' : 'No'}
                        </Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label="Joining Date">
                        {ip?.joining_date_ad || '—'} {ip?.joining_date_bs ? `(${ip.joining_date_bs} BS)` : ''}
                      </Descriptions.Item>
                      <Descriptions.Item label="Employment Mode">
                        {isPartTime ? 'Part-Time (No Time Restriction)' : 'Full-Time / Regular'}
                      </Descriptions.Item>
                    </Descriptions>

                    {(person?.addresses || []).length > 0 && (
                      <div>
                        <Typography.Title level={5} style={{ marginBottom: 8 }}>
                          Addresses
                        </Typography.Title>
                        <Table
                          rowKey="id"
                          size="small"
                          pagination={false}
                          dataSource={person.addresses}
                          columns={[
                            {
                              title: 'Type',
                              dataIndex: 'address_type',
                              render: (v: string) => <Tag>{(v || '').toUpperCase()}</Tag>,
                            },
                            { title: 'Ward', dataIndex: 'ward_number', render: (v: string) => v || '—' },
                            { title: 'Tole / Street', dataIndex: 'tole_street', render: (v: string) => v || '—' },
                            { title: 'Full Address', dataIndex: 'full_address_text', render: (v: string) => v || '—' },
                          ]}
                        />
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: 'academics',
                label: (
                  <span>
                    <BookOutlined /> Academics &amp; Routines ({courses.length + routines.length})
                  </span>
                ),
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <Typography.Text type="secondary">
                        View or manage assigned Programs, Subjects / Courses, and Batch Sections for this instructor.
                      </Typography.Text>
                      <Button type="primary" icon={<SettingOutlined />} onClick={openAssignModal}>
                        Manage Courses &amp; Sections
                      </Button>
                    </div>

                    {courses.length === 0 && sections.length === 0 && (
                      <Empty description="This instructor is not assigned to any courses or batch sections yet.">
                        <Button type="primary" icon={<SettingOutlined />} onClick={openAssignModal}>
                          Assign Courses &amp; Batch Sections
                        </Button>
                      </Empty>
                    )}

                    <div>
                      <Typography.Title level={5} style={{ marginBottom: 8 }}>
                        Assigned Subjects / Courses ({courses.length})
                      </Typography.Title>
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={courses}
                        locale={{ emptyText: 'No courses assigned yet.' }}
                        columns={[
                          { title: 'Code', dataIndex: 'code', width: 120 },
                          { title: 'Subject Name', dataIndex: 'name' },
                          {
                            title: 'Program',
                            render: (_: unknown, r: any) => `${r.program_code} — ${r.program_name}`,
                          },
                          { title: 'Semester', dataIndex: 'semester_name', render: (v: string) => v || '—' },
                          { title: 'Credit Hrs', dataIndex: 'credit_hours', width: 100 },
                        ]}
                      />
                    </div>

                    <div>
                      <Typography.Title level={5} style={{ marginBottom: 8 }}>
                        Class In-Charge / Sections ({sections.length})
                      </Typography.Title>
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={sections}
                        locale={{ emptyText: 'Not assigned as class instructor to any section.' }}
                        columns={[
                          { title: 'Section', dataIndex: 'name' },
                          { title: 'Program', render: (_: unknown, r: any) => `${r.program_code} — ${r.program_name}` },
                          { title: 'Batch', dataIndex: 'batch_name' },
                          { title: 'Shift', dataIndex: 'shift', render: (v: string) => <Tag>{(v || '').toUpperCase()}</Tag> },
                          { title: 'Room', dataIndex: 'room_label', render: (v: string) => v || '—' },
                        ]}
                      />
                    </div>

                    <div>
                      <Typography.Title level={5} style={{ marginBottom: 8 }}>
                        Weekly Class Routines ({routines.length})
                      </Typography.Title>
                      <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={routines}
                        locale={{ emptyText: 'No class routines scheduled.' }}
                        columns={[
                          {
                            title: 'Day',
                            dataIndex: 'day_of_week',
                            render: (d: number) => DAYS_OF_WEEK[d] || `Day ${d}`,
                          },
                          {
                            title: 'Time',
                            render: (_: unknown, r: any) => `${formatTime12h(r.start_time)} – ${formatTime12h(r.end_time)}`,
                          },
                          {
                            title: 'Subject',
                            render: (_: unknown, r: any) => (r.course_name ? `${r.course_code} — ${r.course_name}` : '—'),
                          },
                          {
                            title: 'Program / Batch / Section',
                            render: (_: unknown, r: any) => `${r.program_code} • ${r.batch_name} • ${r.section_name}`,
                          },
                          { title: 'Room', dataIndex: 'room_label', render: (v: string) => v || '—' },
                        ]}
                      />
                    </div>
                  </div>
                ),
              },
              {
                key: 'attendance',
                label: (
                  <span>
                    <CalendarOutlined /> Attendance History ({attRecords.length})
                  </span>
                ),
                children: (
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={attRecords}
                    pagination={{ pageSize: 15 }}
                    locale={{ emptyText: 'No attendance records found yet.' }}
                    columns={[
                      {
                        title: 'Date',
                        render: (_: unknown, r: any) => (
                          <div>
                            <strong>{r.attendance_date_ad}</strong>
                            {r.attendance_date_bs && (
                              <span style={{ color: '#64748B', marginLeft: 8 }}>{r.attendance_date_bs} BS</span>
                            )}
                          </div>
                        ),
                      },
                      {
                        title: 'Program / Batch / Shift',
                        render: (_: unknown, r: any) =>
                          `${r.program_code || r.program_name || 'General'}${r.batch_name ? ` • ${r.batch_name}` : ''}${r.shift ? ` • ${r.shift}` : ''}`,
                      },
                      { title: 'Check In', dataIndex: 'check_in_time', render: (v: string) => formatTime12h(v) },
                      { title: 'Check Out', dataIndex: 'check_out_time', render: (v: string) => formatTime12h(v) },
                      {
                        title: 'Status',
                        dataIndex: 'status',
                        render: (s: string) => (
                          <Tag color={ATT_STATUS_COLORS[s] || 'default'}>{(s || '').replace('_', ' ').toUpperCase()}</Tag>
                        ),
                      },
                      { title: 'Remarks', dataIndex: 'remarks', render: (v: string) => v || '—' },
                    ]}
                  />
                ),
              },
              {
                key: 'documents',
                label: (
                  <span>
                    <FileTextOutlined /> Documents ({documents.length})
                  </span>
                ),
                children: (
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={documents}
                    locale={{ emptyText: 'No documents uploaded.' }}
                    columns={[
                      { title: 'Document Type', dataIndex: 'document_type' },
                      { title: 'Title', dataIndex: 'title' },
                      {
                        title: 'Verification',
                        dataIndex: 'verification_status',
                        render: (v: string) => <Tag color={v === 'verified' ? 'green' : 'orange'}>{v}</Tag>,
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
        </AnimatedCard>
      </div>

      <Modal
        open={assignModalOpen}
        title="Manage Instructor Course & Section Assignments"
        width={780}
        onCancel={() => setAssignModalOpen(false)}
        onOk={() => saveAssignmentsMutation.mutate()}
        confirmLoading={saveAssignmentsMutation.isPending}
        okText="Save Assignments"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 12 }}>
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12}>
              <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                Program / Course
              </Typography.Text>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: '100%' }}
                placeholder="All Programs"
                value={filterProgramId}
                onChange={(val) => {
                  setFilterProgramId(val);
                  setFilterSemesterId(undefined);
                  setFilterBatchId(undefined);
                  setFilterShift(undefined);
                }}
                options={(programsQuery.data || []).map((p: any) => ({
                  value: p.id,
                  label: `${p.code} — ${p.name}`,
                }))}
              />
            </Col>

            {modalSemesters.length > 0 && (
              <Col xs={24} sm={12}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                  Semester / Phase
                </Typography.Text>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: '100%' }}
                  placeholder="All Semesters"
                  value={filterSemesterId}
                  onChange={(val) => {
                    setFilterSemesterId(val);
                    setFilterBatchId(undefined);
                    setFilterShift(undefined);
                  }}
                  options={modalSemesters.map((sem: any) => ({
                    value: sem.id,
                    label: `${sem.name}${sem.program_code ? ` (${sem.program_code})` : ''}`,
                  }))}
                />
              </Col>
            )}

            {modalBatches.length > 0 && (
              <Col xs={24} sm={12}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                  Batch
                </Typography.Text>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: '100%' }}
                  placeholder="All Batches"
                  value={filterBatchId}
                  onChange={(val) => {
                    setFilterBatchId(val);
                    setFilterShift(undefined);
                  }}
                  options={modalBatches.map((b: any) => ({
                    value: b.id,
                    label: `${b.name}${b.program_code ? ` (${b.program_code})` : ''}`,
                  }))}
                />
              </Col>
            )}

            {availableShifts.length > 0 && (
              <Col xs={24} sm={12}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
                  Shift
                </Typography.Text>
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder="All Shifts"
                  value={filterShift}
                  onChange={setFilterShift}
                  options={availableShifts.map((sh) => ({
                    value: sh,
                    label: String(sh).toUpperCase(),
                  }))}
                />
              </Col>
            )}
          </Row>

          <div>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Assigned Subjects / Courses
            </Typography.Text>
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="Select subjects/courses taught by this instructor"
              value={selectedCourseIds}
              onChange={setSelectedCourseIds}
              loading={allCoursesQuery.isLoading}
              options={modalCourses.map((c: any) => ({
                value: c.id,
                label: `${c.code} — ${c.name} (${c.program_code || ''}${c.semester_name ? ` • ${c.semester_name}` : ''})`,
              }))}
            />
          </div>

          <div>
            <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
              Class In-Charge (Batch &amp; Section / Shift)
            </Typography.Text>
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="Select batch sections assigned to this instructor"
              value={selectedSectionIds}
              onChange={setSelectedSectionIds}
              loading={allSectionsQuery.isLoading}
              options={modalSections.map((s: any) => ({
                value: s.id,
                label: `${s.program_code || s.program_name} • ${s.batch_name} — ${s.name} (${s.shift})`,
              }))}
            />
          </div>
        </div>
      </Modal>
    </AnimatedPage>
  );
};
