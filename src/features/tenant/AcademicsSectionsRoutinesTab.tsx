import React, { useEffect, useState } from 'react';
import { ClockCircleOutlined, DeleteOutlined, EditOutlined, PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Collapse,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, notify } from '../../widgets';
import { EnrolledStudentsTable } from './EnrolledStudentsTable';

export const AcademicsSectionsRoutinesTab: React.FC<{
  programs: any[];
  batches: any[];
  semesters?: any[];
  courses: any[];
  instructors: any[];
}> = ({ programs, batches, semesters = [], courses, instructors }) => {
  const queryClient = useQueryClient();
  const [secModalOpen, setSecModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<any | null>(null);
  const [assignSection, setAssignSection] = useState<any | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [routModalOpen, setRoutModalOpen] = useState(false);
  const [secForm] = Form.useForm();
  const [routForm] = Form.useForm();

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const routinesQuery = useQuery({
    queryKey: ['tenant-class-routines'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/routines')).data.data,
  });

  const sectionStudentsQuery = useQuery({
    queryKey: ['tenant-section-students', assignSection?.id],
    enabled: Boolean(assignSection?.id),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>(`/tenant/academics/sections/${assignSection.id}/students`)).data.data,
  });

  useEffect(() => {
    if (sectionStudentsQuery.data && assignSection) {
      setSelectedStudentIds(
        sectionStudentsQuery.data
          .filter((st: any) => st.section_id === assignSection.id)
          .map((st: any) => st.student_profile_id)
      );
    }
  }, [sectionStudentsQuery.data, assignSection]);

  const assignStudentsMutation = useMutation({
    mutationFn: async () =>
      (
        await tenantClient.post(`/tenant/academics/sections/${assignSection.id}/assign-students`, {
          student_profile_ids: selectedStudentIds,
        })
      ).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setAssignSection(null);
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-section-students'] });
    },
    onError: (err: any) => notify.error('Assign Error', err?.response?.data?.message || 'Unable to assign students'),
  });

  const saveSectionMutation = useMutation({
    mutationFn: async (vals: any) =>
      editingSection
        ? (await tenantClient.put(`/tenant/academics/sections/${editingSection.id}`, { ...vals, code: vals.code || editingSection.code })).data
        : (await tenantClient.post('/tenant/academics/sections', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setSecModalOpen(false);
      setEditingSection(null);
      secForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
    },
    onError: (err: any) => notify.error('Group Error', err?.response?.data?.message || 'Unable to save group'),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/academics/sections/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-routines'] });
    },
    onError: (err: any) => notify.error('Delete Error', err?.response?.data?.message || 'Unable to delete group'),
  });

  const saveRoutineMutation = useMutation({
    mutationFn: async (vals: any) => (await tenantClient.post('/tenant/academics/routines', vals)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setRoutModalOpen(false);
      routForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-class-routines'] });
    },
    onError: (err: any) => notify.error('Routine Error', err?.response?.data?.message || 'Unable to add routine'),
  });

  const deleteRoutineMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/academics/routines/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-class-routines'] });
    },
  });

  const sections = sectionsQuery.data || [];
  const routines = routinesQuery.data || [];
  const watchedProgId = Form.useWatch('program_id', secForm);
  const modalBatches = batches.filter((b: any) => !watchedProgId || b.program_id === watchedProgId);
  const modalSemesters = semesters.filter((s: any) => !watchedProgId || s.program_id === watchedProgId);

  return (
    <Row gutter={[16, 16]}>
      <Col span={24}>
        <AnimatedCard
          title="Shifts &amp; Student Groups (Same Shift / Parallel Classes)"
          extra={
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingSection(null);
                secForm.resetFields();
                secForm.setFieldsValue({ program_id: programs[0]?.id, shift: 'morning', time_slot: '07:00 AM - 09:00 AM' });
                setSecModalOpen(true);
              }}
            >
              Add Shift / Student Group
            </Button>
          }
        >
          {programs.length === 0 && sections.length === 0 ? (
            <Empty description="No shifts or student groups configured yet." />
          ) : (
            <Collapse
              accordion={false}
              defaultActiveKey={programs.slice(0, 1).map((p: any) => String(p.id))}
              items={programs.map((p: any) => {
                const progSections = sections.filter((s: any) => s.program_id === p.id);
                const progStudents = p.students || [];

                const sectionsTable = (rows: any[]) => (
                  <Table
                    rowKey="id"
                    size="small"
                    loading={sectionsQuery.isLoading}
                    dataSource={rows}
                    pagination={false}
                    locale={{ emptyText: 'No groups yet. Click Add Group above to create one.' }}
                    columns={[
                      {
                        title: 'Group / Section',
                        render: (_: any, s: any) => (
                          <div>
                            <strong style={{ color: '#021D6E' }}>{s.name}</strong>{' '}
                            <Tag color="blue">{s.shift.toUpperCase()}</Tag>
                            <div style={{ fontSize: 12, color: '#64748B' }}>
                              {s.batch_name}
                              {s.semester_name ? ` • ${s.semester_name}` : ''}
                            </div>
                          </div>
                        ),
                      },
                      { title: 'Semester / Phase', dataIndex: 'semester_name', render: (sem: string) => sem || '—' },
                      { title: 'Time Slot', dataIndex: 'time_slot', render: (t: string) => t || '—' },
                      { title: 'Room / Lab', dataIndex: 'room_label', render: (r: string) => r || '—' },
                      { title: 'Instructor', dataIndex: 'instructor_name', render: (n: string) => n || 'Unassigned' },
                      { title: 'Students', dataIndex: 'student_count', width: 90, render: (c: number) => <strong>{c}</strong> },
                      {
                        title: 'Action',
                        width: 210,
                        render: (_: any, s: any) => (
                          <Space size={6} style={{ whiteSpace: 'nowrap' }}>
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<TeamOutlined />}
                              onClick={() => {
                                setSelectedStudentIds([]);
                                setAssignSection(s);
                              }}
                            >
                              Assign
                            </Button>
                            <Button
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => {
                                setEditingSection(s);
                                secForm.setFieldsValue(s);
                                setSecModalOpen(true);
                              }}
                            />
                            <Popconfirm
                              title="Delete this shift group?"
                              okText="Delete"
                              okButtonProps={{ danger: true }}
                              onConfirm={() => deleteSectionMutation.mutate(s.id)}
                            >
                              <Button
                                size="small"
                                danger
                                icon={<DeleteOutlined />}
                                loading={deleteSectionMutation.isPending}
                              />
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                );

                const sessionGroupsMap = new Map<string, { label: string; rows: any[] }>();
                for (const s of progSections) {
                  const key = String(s.academic_session_id || 'default');
                  const label = s.session_name || p.academic_session_name || 'Default / Current Session';
                  if (!sessionGroupsMap.has(key)) {
                    sessionGroupsMap.set(key, { label, rows: [] });
                  }
                  sessionGroupsMap.get(key)!.rows.push(s);
                }
                const sessionGroups = Array.from(sessionGroupsMap.entries());

                return {
                  key: String(p.id),
                  label: <strong style={{ color: '#021D6E', fontSize: 14.5 }}>{p.name}</strong>,
                  extra: (
                    <Space size={8} onClick={(e) => e.stopPropagation()}>
                      <Tag color={(p.enrolled_count || 0) > 0 ? 'green' : 'default'} style={{ borderRadius: 6, margin: 0 }}>
                        {p.enrolled_count || 0} Enrolled
                      </Tag>
                      <Tag style={{ borderRadius: 6, margin: 0 }}>
                        {progSections.length} {progSections.length === 1 ? 'Group' : 'Groups'}
                      </Tag>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setEditingSection(null);
                          secForm.resetFields();
                          secForm.setFieldsValue({
                            program_id: p.id,
                            batch_id: batches.find((b: any) => b.program_id === p.id)?.id,
                            shift: 'morning',
                            time_slot: '07:00 AM - 09:00 AM',
                          });
                          setSecModalOpen(true);
                        }}
                      >
                        Add Group
                      </Button>
                    </Space>
                  ),
                  children:
                    progSections.length > 0 ? (
                      <Collapse
                        size="small"
                        accordion={false}
                        defaultActiveKey={sessionGroups.map(([k]) => k)}
                        items={sessionGroups.map(([k, grp]) => ({
                          key: k,
                          label: <strong style={{ color: '#0F172A' }}>Session Year: {grp.label}</strong>,
                          extra: <Tag>{grp.rows.length} {grp.rows.length === 1 ? 'Group' : 'Groups'}</Tag>,
                          children: sectionsTable(grp.rows),
                        }))}
                      />
                    ) : (
                      <Collapse
                        size="small"
                        defaultActiveKey={['direct-session']}
                        items={[
                          {
                            key: 'direct-session',
                            label: (
                              <strong style={{ color: '#0F172A' }}>
                                Session Year: {p.academic_session_name || 'Current / Default Session'}
                              </strong>
                            ),
                            extra: (
                              <Tag color={progStudents.length > 0 ? 'green' : 'default'}>
                                {progStudents.length} Enrolled (Direct — No Shift/Group)
                              </Tag>
                            ),
                            children: (
                              <EnrolledStudentsTable
                                students={progStudents}
                                rowKey="enrollment_id"
                                showBatch={false}
                                emptyText="No shift groups or enrolled students yet. Click Add Group above to create one."
                              />
                            ),
                          },
                        ]}
                      />
                    ),
                };
              })}
            />
          )}
        </AnimatedCard>
      </Col>

      <Col span={24}>
        <AnimatedCard
          title={
            <Space>
              <ClockCircleOutlined style={{ color: '#032DA1' }} />
              <span>Weekly Class Routine (Sun–Fri)</span>
            </Space>
          }
          extra={
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              disabled={sections.length === 0}
              onClick={() => {
                routForm.resetFields();
                routForm.setFieldsValue({ section_id: sections[0]?.id, day_of_week: 'sunday', start_time: '07:00', end_time: '08:00' });
                setRoutModalOpen(true);
              }}
            >
              Add Routine Slot
            </Button>
          }
        >
          <Table
            rowKey="id"
            size="small"
            loading={routinesQuery.isLoading}
            dataSource={routines}
            columns={[
              { title: 'Day', dataIndex: 'day_of_week', render: (d: string) => <Tag color="geekblue">{d.toUpperCase()}</Tag> },
              { title: 'Time', render: (_: any, r: any) => `${r.start_time} – ${r.end_time}` },
              { title: 'Group / Shift', render: (_: any, r: any) => `${r.program_name} • ${r.section_name} (${r.shift})` },
              { title: 'Subject', dataIndex: 'course_name', render: (c: string) => c || '—' },
              { title: 'Instructor', dataIndex: 'instructor_name', render: (i: string) => i || '—' },
              { title: 'Room', dataIndex: 'room_label', render: (rm: string) => rm || '—' },
              {
                title: '',
                width: 50,
                render: (_: any, r: any) => (
                  <Popconfirm title="Remove slot?" onConfirm={() => deleteRoutineMutation.mutate(r.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                ),
              },
            ]}
          />
        </AnimatedCard>
      </Col>

      <Modal
        title={editingSection ? `Edit Group: ${editingSection.name}` : 'Add Shift / Student Group'}
        open={secModalOpen}
        onCancel={() => {
          setSecModalOpen(false);
          setEditingSection(null);
        }}
        onOk={() => secForm.submit()}
        confirmLoading={saveSectionMutation.isPending}
      >
        <Form form={secForm} layout="vertical" onFinish={(v) => saveSectionMutation.mutate(v)}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="program_id" label="Program / Course" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingSection)}
                  onChange={() => {
                    secForm.setFieldValue('batch_id', undefined);
                    secForm.setFieldValue('semester_id', undefined);
                  }}
                  options={programs.map((p: any) => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="batch_id" label="Batch" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingSection)}
                  options={modalBatches.map((b: any) => ({ value: b.id, label: b.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="semester_id" label="Semester / Phase (Optional)">
                <Select
                  allowClear
                  placeholder="Optional — link to a specific semester/phase"
                  options={modalSemesters.map((s: any) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="name" label="Group / Section Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Morning Group A" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="shift" label="Shift" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'morning', label: 'Morning' },
                    { value: 'day', label: 'Day' },
                    { value: 'evening', label: 'Evening' },
                    { value: 'weekend', label: 'Weekend' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="time_slot" label="Time Slot">
                <Input placeholder="e.g. 07:00 AM - 09:00 AM" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="room_label" label="Room / Lab">
                <Input placeholder="e.g. Room 101" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="capacity" label="Capacity">
                <InputNumber min={1} style={{ width: '100%' }} placeholder="30" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="Add Class Routine Slot"
        open={routModalOpen}
        onCancel={() => setRoutModalOpen(false)}
        onOk={() => routForm.submit()}
        confirmLoading={saveRoutineMutation.isPending}
      >
        <Form form={routForm} layout="vertical" onFinish={(v) => saveRoutineMutation.mutate(v)}>
          <Form.Item name="section_id" label="Shift / Student Group" rules={[{ required: true }]}>
            <Select options={sections.map((s: any) => ({ value: s.id, label: `${s.program_name} • ${s.name} (${s.shift})` }))} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="course_id" label="Subject">
                <Select allowClear options={courses.map((c: any) => ({ value: c.id, label: c.name }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="instructor_profile_id" label="Instructor">
                <Select allowClear options={instructors.map((i: any) => ({ value: i.instructor_profile_id, label: i.full_name_en }))} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="day_of_week" label="Day" rules={[{ required: true }]}>
                <Select
                  options={['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((d) => ({
                    value: d,
                    label: d.charAt(0).toUpperCase() + d.slice(1),
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="start_time" label="Start Time" rules={[{ required: true }]}>
                <Input placeholder="07:00" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="end_time" label="End Time" rules={[{ required: true }]}>
                <Input placeholder="08:00" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="room_label" label="Room / Lab">
            <Input placeholder="e.g. Lab 2" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={assignSection ? `Assign Students to ${assignSection.name}` : 'Assign Students'}
        open={Boolean(assignSection)}
        onCancel={() => setAssignSection(null)}
        onOk={() => assignStudentsMutation.mutate()}
        okText={`Assign Selected (${selectedStudentIds.length})`}
        okButtonProps={{ disabled: selectedStudentIds.length === 0 }}
        confirmLoading={assignStudentsMutation.isPending}
        width={680}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 13, color: '#64748B' }}>
            Batch: <strong>{assignSection?.batch_name}</strong>
          </span>
          <Space>
            <Button
              size="small"
              onClick={() =>
                setSelectedStudentIds(
                  (sectionStudentsQuery.data || [])
                    .filter((st: any) => !st.section_id)
                    .map((st: any) => st.student_profile_id)
                )
              }
            >
              Select Unassigned
            </Button>
            <Button
              size="small"
              onClick={() =>
                setSelectedStudentIds((sectionStudentsQuery.data || []).map((st: any) => st.student_profile_id))
              }
            >
              Select All
            </Button>
          </Space>
        </div>

        <Table
          rowKey="student_profile_id"
          size="small"
          loading={sectionStudentsQuery.isLoading}
          dataSource={sectionStudentsQuery.data || []}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: 'No active enrolled students found in this batch.' }}
          rowSelection={{
            selectedRowKeys: selectedStudentIds,
            onChange: (keys) => setSelectedStudentIds(keys as number[]),
          }}
          columns={[
            { title: 'Roll', dataIndex: 'roll_number', width: 70, render: (r: string) => r || '—' },
            { title: 'Student Name', dataIndex: 'full_name_en', render: (n: string) => <strong>{n}</strong> },
            {
              title: 'Current Group',
              render: (_: any, st: any) =>
                st.section_name ? (
                  <Tag color={st.section_id === assignSection?.id ? 'purple' : 'default'}>{st.section_name}</Tag>
                ) : (
                  <Tag color="orange">Unassigned</Tag>
                ),
            },
          ]}
        />
      </Modal>
    </Row>
  );
};
