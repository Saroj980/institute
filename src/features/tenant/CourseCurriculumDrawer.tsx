import React, { useState } from 'react';
import { AppstoreOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { notify } from '../../widgets';

interface Props {
  program: any | null;
  open: boolean;
  onClose: () => void;
}

export const CourseCurriculumDrawer: React.FC<Props> = ({ program, open, onClose }) => {
  const queryClient = useQueryClient();
  const [phaseModalOpen, setPhaseModalOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [sessionFilter, setSessionFilter] = useState<string | number>('all');
  const [structureType, setStructureType] = useState<'single' | 'semester' | 'phase'>(program?.structure_type || 'single');

  const [phaseForm] = Form.useForm();
  const [subjectForm] = Form.useForm();

  React.useEffect(() => {
    if (program) {
      setStructureType(program.structure_type || 'single');
    }
  }, [program]);

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters', program?.id],
    enabled: Boolean(open && program?.id),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters', { params: { program_id: program.id } })).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-sessions'],
    enabled: Boolean(open),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const subjectsQuery = useQuery({
    queryKey: ['tenant-courses', program?.id, sessionFilter],
    enabled: Boolean(open && program?.id),
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/academics/courses', {
          params: {
            program_id: program.id,
            ...(sessionFilter !== 'all' ? { academic_session_id: sessionFilter } : {}),
          },
        })
      ).data.data,
  });

  const updateStructureMutation = useMutation({
    mutationFn: async (nextType: 'single' | 'semester' | 'phase') =>
      (await tenantClient.put(`/tenant/programs/${program.id}/structure`, { structure_type: nextType })).data,
    onSuccess: (res, nextType) => {
      setStructureType(nextType);
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-programs'] });
    },
  });

  const addPhaseMutation = useMutation({
    mutationFn: async (vals: any) =>
      (await tenantClient.post('/tenant/academics/semesters', { ...vals, program_id: program.id })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setPhaseModalOpen(false);
      phaseForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-semesters'] });
    },
    onError: (err: any) => notify.error('Phase Error', err?.response?.data?.message || 'Unable to add phase'),
  });

  const addSubjectMutation = useMutation({
    mutationFn: async (vals: any) =>
      (await tenantClient.post('/tenant/academics/courses', { ...vals, program_id: program.id })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setSubjectModalOpen(false);
      subjectForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-courses'] });
    },
    onError: (err: any) => notify.error('Subject Error', err?.response?.data?.message || 'Unable to add subject'),
  });

  const sessions = sessionsQuery.data || [];
  const semesters = semestersQuery.data || [];
  const subjects = subjectsQuery.data || [];

  const courseTypeTag = (type: string) => {
    const map: Record<string, { short: string; full: string; color: string }> = {
      theory: { short: 'TH', full: 'Theory', color: 'blue' },
      practical: { short: 'PR', full: 'Practical', color: 'cyan' },
      both: { short: 'TH+PR', full: 'Theory + Practical', color: 'geekblue' },
      project: { short: 'PRJ', full: 'Project', color: 'green' },
    };
    const meta = map[type] || { short: type.toUpperCase(), full: type, color: 'default' };
    return (
      <Tooltip title={meta.full}>
        <Tag color={meta.color} style={{ fontSize: 11, lineHeight: '18px', marginInlineEnd: 0 }}>
          {meta.short}
        </Tag>
      </Tooltip>
    );
  };

  const watchedSubjectType = Form.useWatch('course_type', subjectForm) || 'both';

  const openAddSubject = (presetSemesterId?: number | null) => {
    subjectForm.resetFields();
    subjectForm.setFieldsValue({
      semester_id: presetSemesterId ?? null,
      academic_session_id: typeof sessionFilter === 'number' ? sessionFilter : null,
      course_type: 'both',
      is_optional: false,
    });
    setSubjectModalOpen(true);
  };

  const subjectColumns = [
    {
      title: 'Subject',
      render: (_: any, s: any) => (
        <div>
          <Space size={6} wrap>
            <strong>{s.name}</strong>
            {Boolean(s.is_optional) && <Tag color="orange">Optional</Tag>}
            {s.academic_session_name && <Tag color="purple">{s.academic_session_name}</Tag>}
          </Space>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <code>{s.code}</code>
            {courseTypeTag(s.course_type)}
            {s.name_np ? <span>• {s.name_np}</span> : null}
          </div>
        </div>
      ),
    },
    {
      title: 'Marks (Full / Pass)',
      width: 170,
      render: (_: any, s: any) =>
        s.course_type === 'both' && s.theory_full_marks != null && s.practical_full_marks != null
          ? `${s.full_marks} / ${s.pass_marks} (TH ${s.theory_full_marks} + PR ${s.practical_full_marks})`
          : `${s.full_marks} / ${s.pass_marks}`,
    },
  ];

  return (
    <Drawer
      title={
        <Space>
          <AppstoreOutlined style={{ color: '#032DA1' }} />
          <span>{program ? `${program.name} (${program.code}) — Curriculum Setup` : 'Curriculum Setup'}</span>
        </Space>
      }
      open={open}
      onClose={onClose}
      width={760}
    >
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>
            Course Structure Mode
          </Typography.Text>
          <Segmented
            value={structureType}
            onChange={(v) => updateStructureMutation.mutate(v as 'single' | 'semester' | 'phase')}
            options={[
              { value: 'single', label: 'Single Course (Direct Subjects)' },
              { value: 'semester', label: 'Semester-wise' },
              { value: 'phase', label: 'Phase-wise' },
            ]}
          />
        </div>

        <Space wrap>
          <Select
            style={{ width: 210 }}
            value={sessionFilter}
            onChange={(v) => setSessionFilter(v)}
            options={[
              { value: 'all', label: 'All (Default + Session)' },
              { value: 'default', label: 'Default Curriculum Only' },
              ...sessions.map((s: any) => ({
                value: s.id,
                label: `Session: ${s.name}${s.is_current ? ' (Current)' : ''}`,
              })),
            ]}
          />
          {structureType !== 'single' && (
            <Button
              icon={<PlusOutlined />}
              onClick={() => {
                phaseForm.resetFields();
                phaseForm.setFieldsValue({
                  name: `${structureType === 'phase' ? 'Phase' : 'Semester'} ${semesters.length + 1}`,
                });
                setPhaseModalOpen(true);
              }}
            >
              Add {structureType === 'phase' ? 'Phase' : 'Semester'}
            </Button>
          )}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openAddSubject(null)}>
            Add Subject
          </Button>
        </Space>
      </div>

      {structureType === 'single' ? (
        <Card size="small" title={`Direct Subjects (${subjects.length})`}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            loading={subjectsQuery.isLoading}
            dataSource={subjects}
            columns={subjectColumns}
            locale={{ emptyText: <Empty description="No subjects yet. Click 'Add Subject'." /> }}
          />
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {semesters.length === 0 ? (
            <Empty description={`No ${structureType === 'phase' ? 'phases' : 'semesters'} added yet.`} />
          ) : (
            semesters.map((sem: any) => {
              const semSubjects = subjects.filter((s: any) => s.semester_id === sem.id);
              return (
                <Card
                  key={sem.id}
                  size="small"
                  title={
                    <Space>
                      <strong>{sem.name}</strong>
                      <Tag>{sem.code}</Tag>
                      <Tag color="blue">{semSubjects.length} subjects</Tag>
                    </Space>
                  }
                  extra={
                    <Button size="small" icon={<PlusOutlined />} onClick={() => openAddSubject(sem.id)}>
                      Add Subject Here
                    </Button>
                  }
                >
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={semSubjects}
                    columns={subjectColumns}
                    locale={{ emptyText: 'No subjects in this phase/semester yet.' }}
                  />
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Add Phase / Semester Modal */}
      <Modal
        title={`Add ${structureType === 'phase' ? 'Phase' : 'Semester'}`}
        open={phaseModalOpen}
        onCancel={() => setPhaseModalOpen(false)}
        onOk={() => phaseForm.submit()}
        confirmLoading={addPhaseMutation.isPending}
      >
        <Form form={phaseForm} layout="vertical" onFinish={(v) => addPhaseMutation.mutate(v)}>
          <Form.Item name="name" label="Name (English)" rules={[{ required: true }]}>
            <Input placeholder="e.g. Phase 1: Fundamentals / Semester 1" />
          </Form.Item>
          <Form.Item name="name_np" label="Name (नेपाली)">
            <Input placeholder="Optional" />
          </Form.Item>
          <Form.Item name="duration_months" label="Duration (Months)">
            <InputNumber min={1} max={36} style={{ width: '100%' }} placeholder="e.g. 6" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Subject Modal */}
      <Modal
        title="Add Subject / Module"
        open={subjectModalOpen}
        onCancel={() => setSubjectModalOpen(false)}
        onOk={() => subjectForm.submit()}
        confirmLoading={addSubjectMutation.isPending}
        width={660}
      >
        <Form form={subjectForm} layout="vertical" onFinish={(v) => addSubjectMutation.mutate(v)}>
          <Row gutter={12}>
            {structureType !== 'single' && (
              <Col span={12}>
                <Form.Item name="semester_id" label={structureType === 'phase' ? 'Phase' : 'Semester'}>
                  <Select
                    allowClear
                    placeholder="Select Phase / Semester"
                    options={semesters.map((s: any) => ({ value: s.id, label: s.name }))}
                  />
                </Form.Item>
              </Col>
            )}
            <Col span={structureType !== 'single' ? 12 : 24}>
              <Form.Item
                name="academic_session_id"
                label="Session Year (Optional)"
                tooltip="Leave empty for Default Curriculum (all sessions), or pick a session to override/add for that year only."
              >
                <Select
                  allowClear
                  placeholder="Default (All Sessions)"
                  options={sessions.map((s: any) => ({
                    value: s.id,
                    label: `${s.name}${s.is_current ? ' (Current)' : ''}`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={9}>
              <Form.Item name="code" label="Subject Code" rules={[{ required: true }]}>
                <Input placeholder="e.g. SUB-101" />
              </Form.Item>
            </Col>
            <Col span={15}>
              <Form.Item name="name" label="Subject Name" rules={[{ required: true }]}>
                <Input placeholder="e.g. Computer Fundamentals" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="course_type" label="Type" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'theory', label: 'Theory' },
                    { value: 'practical', label: 'Practical' },
                    { value: 'both', label: 'Theory + Practical' },
                    { value: 'project', label: 'Project' },
                  ]}
                />
              </Form.Item>
            </Col>
            {watchedSubjectType === 'theory' && (
              <>
                <Col span={12}>
                  <Form.Item name="theory_full_marks" label="Theory Full Marks">
                    <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="theory_pass_marks" label="Theory Pass Marks">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                  </Form.Item>
                </Col>
              </>
            )}
            {watchedSubjectType === 'practical' && (
              <>
                <Col span={12}>
                  <Form.Item name="practical_full_marks" label="Practical Full Marks">
                    <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="practical_pass_marks" label="Practical Pass Marks">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                  </Form.Item>
                </Col>
              </>
            )}
            {watchedSubjectType === 'project' && (
              <>
                <Col span={12}>
                  <Form.Item name="project_full_marks" label="Project Full Marks">
                    <InputNumber min={1} style={{ width: '100%' }} placeholder="100" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="project_pass_marks" label="Project Pass Marks">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="40" />
                  </Form.Item>
                </Col>
              </>
            )}
            {watchedSubjectType === 'both' && (
              <>
                <Col span={6}>
                  <Form.Item name="theory_full_marks" label="TH Full">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="75" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="theory_pass_marks" label="TH Pass">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="30" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="practical_full_marks" label="PR Full">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="25" />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="practical_pass_marks" label="PR Pass">
                    <InputNumber min={0} style={{ width: '100%' }} placeholder="10" />
                  </Form.Item>
                </Col>
              </>
            )}
            <Col span={24}>
              <Form.Item
                name="is_optional"
                label="Subject Requirement"
                valuePropName="checked"
                style={{ marginBottom: 0 }}
              >
                <Switch checkedChildren="Optional / Elective" unCheckedChildren="Compulsory" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Drawer>
  );
};
