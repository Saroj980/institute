import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileProtectOutlined,
  PlusOutlined,
  SearchOutlined,
  UploadOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Col,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Steps,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, StatusBadge, formatBsCompact, notify } from '../../widgets';

interface Props {
  defaultCategory?: 'student' | 'instructor' | 'staff';
}

export const TenantPersonsPage: React.FC<Props> = ({ defaultCategory = 'student' }) => {
  const navigate = useNavigate();
  const [personStep, setPersonStep] = useState(0);
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<'student' | 'instructor' | 'staff'>(defaultCategory);
  const [search, setSearch] = useState('');
  const [filterSessionId, setFilterSessionId] = useState<number | undefined>();
  const [filterSessionInit, setFilterSessionInit] = useState(false);
  const [filterProgramId, setFilterProgramId] = useState<number | undefined>();
  const [filterBatchId, setFilterBatchId] = useState<number | undefined>();
  const [filterSectionId, setFilterSectionId] = useState<number | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailPersonId, setDetailPersonId] = useState<number | null>(null);
  const [provinceId, setProvinceId] = useState<number | undefined>();
  const [districtId, setDistrictId] = useState<number | undefined>();
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('citizenship');
  const [form] = Form.useForm();

  React.useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  const personsQuery = useQuery({
    queryKey: ['tenant-persons', category, search, filterSessionId, filterProgramId, filterBatchId, filterSectionId],
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/persons', {
          params: {
            category,
            search: search || undefined,
            ...(category === 'student'
              ? {
                  academic_session_id: filterSessionId || undefined,
                  program_id: filterProgramId || undefined,
                  batch_id: filterBatchId || undefined,
                  section_id: filterSectionId || undefined,
                }
              : {}),
          },
        })
      ).data.data,
  });

  const detailQuery = useQuery({
    queryKey: ['tenant-person-detail', detailPersonId],
    enabled: Boolean(detailPersonId),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/persons/${detailPersonId}`)).data.data,
  });

  const activeFormQuery = useQuery({
    queryKey: ['tenant-form-active', category],
    queryFn: async () => (await tenantClient.get(`/tenant/forms/${category}`)).data,
  });

  const branchesQuery = useQuery({
    queryKey: ['tenant-branches-min'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/branches')).data.data,
  });

  const typesQuery = useQuery({
    queryKey: ['tenant-lookup-types-all'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/types')).data.data,
  });

  const provincesQuery = useQuery({
    queryKey: ['tenant-provinces'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/regions/provinces')).data.data,
  });

  const districtsQuery = useQuery({
    queryKey: ['tenant-districts', provinceId],
    enabled: Boolean(provinceId),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/regions/districts', { params: { province_id: provinceId } })).data.data,
  });

  const municipalitiesQuery = useQuery({
    queryKey: ['tenant-municipalities', districtId],
    enabled: Boolean(districtId),
    queryFn: async () =>
      (await tenantClient.get<{ data: any[] }>('/tenant/regions/municipalities', { params: { district_id: districtId } })).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    enabled: category === 'student',
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    enabled: category === 'student',
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    enabled: category === 'student',
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const watchedStudentProgramId = Form.useWatch('program_id', form);
  const watchedStudentBatchId = Form.useWatch('batch_id', form);

  const createMutation = useMutation({
    mutationFn: async (vals: any) => {
      const dobAd = vals.dob_ad_picker ? vals.dob_ad_picker.format('YYYY-MM-DD') : null;
      const dobBs = dobAd ? formatBsCompact(dobAd) : vals.dob_bs || null;
      const payload = {
        ...vals,
        profile_category: category,
        dob_ad: dobAd,
        dob_bs: dobBs,
        form_version_id: activeFormQuery.data?.active_version?.id,
      };
      delete payload.dob_ad_picker;
      return (await tenantClient.post('/tenant/persons', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setCreateOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
    },
    onError: (err: any) => notify.error('Create Failed', err?.response?.data?.message || 'Unable to create profile'),
  });

  const verifyDocMutation = useMutation({
    mutationFn: async ({ personId, docId, status }: { personId: number; docId: number; status: string }) =>
      (await tenantClient.patch(`/tenant/persons/${personId}/documents/${docId}/verify`, { verification_status: status })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-person-detail', detailPersonId] });
    },
  });

  const toggleGuardianMutation = useMutation({
    mutationFn: async ({ linkId, enabled }: { linkId: number; enabled: boolean }) =>
      (await tenantClient.patch(`/tenant/persons/guardians/${linkId}/portal-access`, { portal_access_enabled: enabled })).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: ['tenant-person-detail', detailPersonId] });
    },
  });

  const handleUploadDoc = async (file: File) => {
    if (!detailPersonId) return false;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', docTitle || file.name);
    fd.append('document_type_code', docType);
    fd.append('profile_category', category);
    fd.append('sensitivity', 'confidential');
    try {
      const res = await tenantClient.post(`/tenant/persons/${detailPersonId}/documents`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      notify.fromApiResponse(res.data);
      setDocTitle('');
      queryClient.invalidateQueries({ queryKey: ['tenant-person-detail', detailPersonId] });
    } catch (err: any) {
      notify.error('Upload Failed', err?.response?.data?.message || 'Document upload failed');
    }
    return false;
  };

  const handleDownloadDoc = async (doc: any) => {
    if (!detailPersonId) return;
    try {
      const res = await tenantClient.get(`/tenant/persons/${detailPersonId}/documents/${doc.id}/download`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: doc.mime_type || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      notify.error('Access Denied', err?.response?.data?.message || 'Unable to download private document');
    }
  };

  const designations = (typesQuery.data || []).filter((t: any) => t.category === 'designation' && t.is_active);
  const departments = (typesQuery.data || []).filter((t: any) => t.category === 'department' && t.is_active);
  const customDynamicFields: any[] = (activeFormQuery.data?.active_version?.fields || []).filter(
    (f: any) => !f.is_system && f.status === 'active' && !['file', 'image'].includes(f.field_type)
  );

  const detail = detailQuery.data;

  const filterSessions = sessionsQuery.data || [];

  React.useEffect(() => {
    if (category === 'student' && !filterSessionInit && filterSessions.length > 0) {
      const current = filterSessions.find((s: any) => s.is_current) || filterSessions[0];
      setFilterSessionId(current.id);
      setFilterSessionInit(true);
    }
  }, [category, filterSessionInit, filterSessions]);
  const allFilterPrograms = programsQuery.data || [];
  const filterPrograms = allFilterPrograms.filter(
    (p: any) => !filterSessionId || !p.academic_session_id || p.academic_session_id === filterSessionId
  );
  const allFilterBatches = allFilterPrograms.flatMap((p: any) =>
    (p.batches || []).map((b: any) => ({ ...b, program_id: b.program_id ?? p.id }))
  );
  const filterBatches = allFilterBatches.filter((b: any) => {
    if (filterSessionId && b.academic_session_id && b.academic_session_id !== filterSessionId) return false;
    if (filterProgramId && b.program_id !== filterProgramId) return false;
    return true;
  });
  const filterSections = (sectionsQuery.data || []).filter((s: any) => {
    if (filterSessionId && s.academic_session_id && s.academic_session_id !== filterSessionId) return false;
    if (filterProgramId && s.program_id !== filterProgramId) return false;
    if (filterBatchId && s.batch_id !== filterBatchId) return false;
    return true;
  });

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {category === 'student'
              ? 'Students Directory'
              : category === 'instructor'
                ? 'Instructors / Faculty Directory'
                : 'Non-Teaching Staff Directory'}
          </Typography.Title>
          <Typography.Text type="secondary">
            {category === 'student'
              ? 'Manage student profiles, guardians, BS/AD dates, and private documents.'
              : category === 'instructor'
                ? 'Manage teaching faculty, designations, qualifications, and private documents.'
                : 'Manage administrative and support staff profiles and private documents.'}
          </Typography.Text>
        </div>
        <Space>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search name, code, phone..."
            style={{ width: 250 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() =>
              navigate(
                category === 'student'
                  ? '/app/module/students/create'
                  : category === 'instructor'
                    ? '/app/module/instructors/create'
                    : '/app/module/staff/create'
              )
            }
          >
            Add {category === 'student' ? 'Student' : category === 'instructor' ? 'Instructor' : 'Staff'}
          </Button>
        </Space>
      </div>

      {category === 'student' && (
        <AnimatedCard style={{ marginBottom: 16 }}>
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12} md={6}>
              <Typography.Text strong style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
                Academic Session
              </Typography.Text>
              <Select
                allowClear
                style={{ width: '100%' }}
                placeholder="All Sessions"
                value={filterSessionId}
                onChange={(val) => {
                  setFilterSessionId(val);
                  setFilterProgramId(undefined);
                  setFilterBatchId(undefined);
                  setFilterSectionId(undefined);
                }}
                options={filterSessions.map((s: any) => ({
                  value: s.id,
                  label: s.is_current ? `${s.name} (Current)` : s.name,
                }))}
              />
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Typography.Text strong style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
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
                  setFilterBatchId(undefined);
                  setFilterSectionId(undefined);
                }}
                options={filterPrograms.map((p: any) => ({
                  value: p.id,
                  label: `${p.code} — ${p.name}`,
                }))}
              />
            </Col>
            {filterBatches.length > 0 && (
              <Col xs={24} sm={12} md={6}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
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
                    setFilterSectionId(undefined);
                  }}
                  options={filterBatches.map((b: any) => ({
                    value: b.id,
                    label: b.name,
                  }))}
                />
              </Col>
            )}
            {filterSections.length > 0 && (
              <Col xs={24} sm={12} md={6}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
                  Group / Shift (Section)
                </Typography.Text>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: '100%' }}
                  placeholder="All Groups"
                  value={filterSectionId}
                  onChange={setFilterSectionId}
                  options={filterSections.map((s: any) => ({
                    value: s.id,
                    label: `${s.name} (${s.shift}) — ${s.batch_name}`,
                  }))}
                />
              </Col>
            )}
          </Row>
        </AnimatedCard>
      )}

      <AnimatedCard>
        <Table
          rowKey="id"
          loading={personsQuery.isLoading}
          dataSource={personsQuery.data || []}
          locale={{ emptyText: <Empty description={`No ${category} profiles yet. Click Add to register one.`} /> }}
          columns={[
            {
              title: category === 'student' ? 'Student / IDs' : 'Person / Code',
              render: (_: any, r: any) => (
                <Space>
                  <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#032DA1' }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {r.full_name_en} {r.full_name_np ? `(${r.full_name_np})` : ''}
                    </div>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      <code>{r.student_number || r.instructor_code || r.staff_code || r.person_code}</code>
                      {r.iemis_id ? ` • IEMIS: ${r.iemis_id}` : ''}
                    </Typography.Text>
                  </div>
                </Space>
              ),
            },
            ...(category === 'student'
              ? [
                  {
                    title: 'Program, Intake & Semester',
                    render: (_: any, r: any) =>
                      r.program_name ? (
                        <div>
                          <div style={{ fontWeight: 500, color: '#021D6E' }}>{r.program_name}</div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {r.semester_name || '—'}
                            {r.intake_name ? ` • ${r.intake_name}` : ''}
                            {r.batch_name ? ` • ${r.batch_name}` : ''}
                          </Typography.Text>
                        </div>
                      ) : (
                        <Typography.Text type="secondary">Not Enrolled</Typography.Text>
                      ),
                  },
                  {
                    title: 'Guardian',
                    render: (_: any, r: any) =>
                      r.guardian_name ? (
                        <div>
                          <div style={{ fontWeight: 500 }}>
                            {r.guardian_name}{' '}
                            {r.guardian_relation ? <Tag style={{ fontSize: 11 }}>{r.guardian_relation}</Tag> : null}
                          </div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {r.guardian_phone || '—'}
                          </Typography.Text>
                        </div>
                      ) : (
                        '—'
                      ),
                  },
                ]
              : []),
            {
              title: 'Contact No.',
              render: (_: any, r: any) => (
                <div>
                  <div>{r.primary_phone || '—'}</div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {r.primary_email || '—'}
                  </Typography.Text>
                </div>
              ),
            },
            ...(category !== 'student'
              ? [
                  {
                    title: 'Designation & Department',
                    render: (_: any, r: any) => {
                      const empType = r.instructor_employment_type || r.staff_employment_type;
                      return (
                        <div>
                          <div style={{ fontWeight: 500, color: '#0F172A' }}>
                            {r.designation_name || '—'}
                          </div>
                          <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                            {r.department_name || 'No Department'}
                            {empType && (
                              <Tag
                                color={empType === 'part_time' ? 'purple' : 'geekblue'}
                                style={{ marginLeft: 6, fontSize: 11 }}
                              >
                                {empType === 'part_time' ? 'Part-Time' : empType === 'visiting' ? 'Visiting' : 'Regular'}
                              </Tag>
                            )}
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    title: 'DOB (BS / AD)',
                    render: (_: any, r: any) => (
                      <span style={{ fontSize: 12.5 }}>
                        {r.dob_bs ? `${r.dob_bs} BS` : '—'} {r.dob_ad ? `/ ${r.dob_ad}` : ''}
                      </span>
                    ),
                  },
                ]
              : []),
            {
              title: 'Status',
              dataIndex: 'status',
              render: (s: string) => <StatusBadge status={s} />,
            },
            {
              title: 'Actions',
              render: (_: any, r: any) => (
                <Space size={6}>
                  {(category === 'student' || r.student_number) && (
                    <>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        onClick={() => navigate(`/app/module/students/${r.id}`)}
                      >
                        Profile
                      </Button>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => navigate(`/app/module/students/${r.id}/edit`)}
                      >
                        Edit
                      </Button>
                    </>
                  )}
                  {category === 'instructor' && !r.student_number && (
                    <>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        onClick={() => navigate(`/app/module/instructors/${r.id}`)}
                      >
                        Profile
                      </Button>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => navigate(`/app/module/instructors/${r.id}/edit`)}
                      >
                        Edit
                      </Button>
                    </>
                  )}
                  {category === 'staff' && !r.student_number && (
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => navigate(`/app/module/staff/${r.id}/edit`)}
                    >
                      Edit
                    </Button>
                  )}
                  <Button size="small" icon={<EyeOutlined />} onClick={() => setDetailPersonId(r.id)}>
                    Quick View
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </AnimatedCard>

      {/* Create Person Modal */}
      <Modal
        title={`Register New ${category === 'student' ? 'Student' : category === 'instructor' ? 'Instructor' : 'Staff'}`}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        afterClose={() => setPersonStep(0)}
        width={820}
        footer={[
          <Button key="cancel" onClick={() => setCreateOpen(false)}>
            Cancel
          </Button>,
          personStep > 0 ? (
            <Button key="prev" onClick={() => setPersonStep((s) => Math.max(0, s - 1))}>
              Previous
            </Button>
          ) : null,
          personStep < 2 ? (
            <Button
              key="next"
              type="primary"
              onClick={async () => {
                try {
                  if (personStep === 0) {
                    await form.validateFields(['first_name', 'last_name']);
                  }
                  setPersonStep((s) => s + 1);
                } catch {
                  // inline validation
                }
              }}
            >
              Next
            </Button>
          ) : (
            <Button
              key="submit"
              type="primary"
              loading={createMutation.isPending}
              onClick={() => form.submit()}
            >
              Save &amp; Register
            </Button>
          ),
        ].filter(Boolean)}
      >
        <Steps
          current={personStep}
          size="small"
          style={{ marginBottom: 20 }}
          items={[
            { title: 'Personal Identity' },
            { title: category === 'student' ? 'Student Details' : 'Employment Details' },
            { title: category === 'student' ? 'Address & Guardian' : 'Address & Extra' },
          ]}
        />
        <Form form={form} layout="vertical" onFinish={(vals) => createMutation.mutate(vals)}>
          <div style={{ display: personStep === 0 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={8}>
                <Form.Item name="first_name" label="First Name" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Aarav" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="middle_name" label="Middle Name">
                  <Input placeholder="Optional" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="last_name" label="Last Name" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Shrestha" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="full_name_np" label="Full Name (नेपाली)">
                  <Input placeholder="e.g. आरव श्रेष्ठ" />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="gender" label="Gender">
                  <Select
                    allowClear
                    placeholder="Select gender"
                    options={[
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                      { value: 'other', label: 'Other' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="dob_ad_picker" label="Date of Birth (AD)">
                  <DatePicker style={{ width: '100%' }} placeholder="Select DOB" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="primary_phone" label="Mobile Number">
                  <Input placeholder="e.g. +977-98XXXXXXXX" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="primary_email" label="Email Address">
                  <Input placeholder="e.g. name@institute.edu.np" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="citizenship_number" label="Citizenship / NID No.">
                  <Input placeholder="e.g. 27-01-78-01234" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ display: personStep === 1 ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={24} md={8}>
                <Form.Item name="branch_id" label="Branch">
                  <Select
                    placeholder="Select branch"
                    options={(branchesQuery.data || []).map((b: any) => ({ value: b.id, label: `${b.code} — ${b.name}` }))}
                  />
                </Form.Item>
              </Col>
              {category === 'student' ? (
                <>
                  <Col xs={24} md={8}>
                    <Form.Item name="program_id" label="Program / Course">
                      <Select
                        allowClear
                        placeholder="Enroll into program"
                        onChange={() => {
                          form.setFieldValue('batch_id', undefined);
                          form.setFieldValue('section_id', undefined);
                        }}
                        options={(programsQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="batch_id" label="Batch / Intake">
                      <Select
                        allowClear
                        placeholder="Select batch"
                        onChange={() => form.setFieldValue('section_id', undefined)}
                        options={(
                          (programsQuery.data || []).find((p: any) => p.id === watchedStudentProgramId)?.batches || []
                        ).map((b: any) => ({ value: b.id, label: b.name }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="section_id" label="Shift / Student Group">
                      <Select
                        allowClear
                        placeholder="Assign shift/group"
                        options={(sectionsQuery.data || [])
                          .filter((s: any) => (!watchedStudentProgramId || s.program_id === watchedStudentProgramId) && (!watchedStudentBatchId || s.batch_id === watchedStudentBatchId))
                          .map((s: any) => ({ value: s.id, label: `${s.name} (${s.shift})` }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="iemis_id" label="IEMIS ID (String)">
                      <Input placeholder="e.g. 00124589 (leading 0 preserved)" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="ctevt_reg_number" label="CTEVT Registration No.">
                      <Input placeholder="Optional for CTEVT programs" />
                    </Form.Item>
                  </Col>
                </>
              ) : (
                <>
                  <Col xs={24} md={8}>
                    <Form.Item name="designation_type_id" label="Designation">
                      <Select
                        allowClear
                        placeholder="Select designation"
                        options={designations.map((d: any) => ({ value: d.id, label: d.name }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={8}>
                    <Form.Item name="department_type_id" label="Department">
                      <Select
                        allowClear
                        placeholder="Select department"
                        options={departments.map((d: any) => ({ value: d.id, label: d.name }))}
                      />
                    </Form.Item>
                  </Col>
                </>
              )}
            </Row>
          </div>

          <div style={{ display: personStep === 2 ? 'block' : 'none' }}>
            <Divider titlePlacement="left" style={{ marginTop: 0 }}>Permanent Address (Nepal Regions)</Divider>
            <Row gutter={12}>
              <Col xs={24} md={6}>
                <Form.Item name={['address', 'province_id']} label="Province">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Province"
                    onChange={(v) => {
                      setProvinceId(v);
                      setDistrictId(undefined);
                      form.setFieldValue(['address', 'district_id'], undefined);
                      form.setFieldValue(['address', 'municipality_id'], undefined);
                    }}
                    options={(provincesQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name={['address', 'district_id']} label="District">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="District"
                    onChange={(v) => {
                      setDistrictId(v);
                      form.setFieldValue(['address', 'municipality_id'], undefined);
                    }}
                    options={(districtsQuery.data || []).map((d: any) => ({ value: d.id, label: d.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name={['address', 'municipality_id']} label="Municipality">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Municipality"
                    options={(municipalitiesQuery.data || []).map((m: any) => ({ value: m.id, label: m.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name={['address', 'ward_number']} label="Ward No.">
                  <Input placeholder="e.g. 05" />
                </Form.Item>
              </Col>
            </Row>

            {category === 'student' && (
              <>
                <Divider titlePlacement="left">Guardian & Emergency Contact</Divider>
                <Row gutter={12}>
                  <Col xs={24} md={8}>
                    <Form.Item name={['guardian', 'full_name_en']} label="Guardian Full Name">
                      <Input placeholder="e.g. Hari Shrestha" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={6}>
                    <Form.Item name={['guardian', 'relationship']} label="Relationship" initialValue="father">
                      <Select
                        options={[
                          { value: 'father', label: 'Father' },
                          { value: 'mother', label: 'Mother' },
                          { value: 'guardian', label: 'Guardian' },
                          { value: 'other', label: 'Other' },
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={6}>
                    <Form.Item name={['guardian', 'phone']} label="Guardian Phone">
                      <Input placeholder="+977-98XXXXXXXX" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={4}>
                    <Form.Item name={['guardian', 'portal_access_enabled']} label="Portal Access" valuePropName="checked" initialValue={false}>
                      <Switch />
                    </Form.Item>
                  </Col>
                </Row>
              </>
            )}

            {customDynamicFields.length > 0 && (
              <>
                <Divider titlePlacement="left">Additional Custom Form Fields</Divider>
                <Row gutter={12}>
                  {customDynamicFields.map((f: any) => (
                    <Col xs={24} md={12} key={f.id}>
                      <Form.Item name={['dynamic_fields', f.field_key]} label={`${f.label_en}${f.label_np ? ` (${f.label_np})` : ''}`}>
                        {['single_select', 'multi_select'].includes(f.field_type) ? (
                          <Select
                            mode={f.field_type === 'multi_select' ? 'multiple' : undefined}
                            placeholder={f.placeholder || `Select ${f.label_en}`}
                            options={(f.options || []).map((o: any) => ({ value: o.option_code, label: o.label_en }))}
                          />
                        ) : (
                          <Input placeholder={f.placeholder || `Enter ${f.label_en}`} />
                        )}
                      </Form.Item>
                    </Col>
                  ))}
                </Row>
              </>
            )}
          </div>
        </Form>
      </Modal>

      {/* Person Detail & Private Documents Drawer */}
      <Drawer
        title={detail ? `${detail.full_name_en} (${detail.person_code})` : 'Person Profile'}
        open={Boolean(detailPersonId)}
        onClose={() => setDetailPersonId(null)}
        width={800}
        extra={
          detail?.student_profile ? (
            <Button
              type="primary"
              onClick={() => {
                setDetailPersonId(null);
                navigate(`/app/module/students/${detail.id}`);
              }}
            >
              Open Full Profile
            </Button>
          ) : detail?.instructor_profile ? (
            <Button
              type="primary"
              onClick={() => {
                setDetailPersonId(null);
                navigate(`/app/module/instructors/${detail.id}`);
              }}
            >
              Open Full Profile
            </Button>
          ) : null
        }
      >
        {detailQuery.isLoading || !detail ? (
          <Spin />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: '16px 20px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, #EEF3FF 0%, #ffffff 100%)',
                border: '1px solid #D5DFF2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Space size={14}>
                <Avatar size={48} icon={<UserOutlined />} style={{ backgroundColor: '#032DA1' }} />
                <div>
                  <Space size={8} align="center">
                    <Typography.Title level={5} style={{ margin: 0, color: '#021D6E' }}>
                      {detail.full_name_en}
                    </Typography.Title>
                    <StatusBadge status={detail.status} />
                  </Space>
                  <div style={{ fontSize: 12.5, color: '#6b6b85', marginTop: 2 }}>
                    {detail.full_name_np ? `${detail.full_name_np} • ` : ''}
                    {detail.person_code}
                    {detail.student_profile?.student_number ? ` • Student #${detail.student_profile.student_number}` : ''}
                  </div>
                </div>
              </Space>
              <Space wrap>
                {detail.primary_phone && <Tag style={{ borderRadius: 6 }}>{detail.primary_phone}</Tag>}
                {detail.primary_email && <Tag style={{ borderRadius: 6 }}>{detail.primary_email}</Tag>}
              </Space>
            </div>

            <Tabs
              items={[
                {
                  key: 'overview',
                  label: 'Profile & Details',
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <AnimatedCard size="small" title="Identity & Contact">
                        <Descriptions bordered size="small" column={2}>
                          <Descriptions.Item label="Person Code">{detail.person_code}</Descriptions.Item>
                          <Descriptions.Item label="Gender">{detail.gender || '—'}</Descriptions.Item>
                          <Descriptions.Item label="Full Name (EN)">{detail.full_name_en}</Descriptions.Item>
                          <Descriptions.Item label="Full Name (नेपाली)">{detail.full_name_np || '—'}</Descriptions.Item>
                          <Descriptions.Item label="Phone">{detail.primary_phone || '—'}</Descriptions.Item>
                          <Descriptions.Item label="Email">{detail.primary_email || '—'}</Descriptions.Item>
                          <Descriptions.Item label="DOB (BS / AD)">
                            {detail.dob_bs ? `${detail.dob_bs} BS` : '—'} / {detail.dob_ad || '—'}
                          </Descriptions.Item>
                          <Descriptions.Item label="Citizenship">{detail.citizenship_number || '—'}</Descriptions.Item>
                        </Descriptions>
                      </AnimatedCard>

                      {detail.student_profile && (
                        <AnimatedCard size="small" title="Academic & Institutional">
                          <Descriptions bordered size="small" column={2}>
                            <Descriptions.Item label="Student No.">{detail.student_profile.student_number}</Descriptions.Item>
                            <Descriptions.Item label="IEMIS ID">{detail.student_profile.iemis_id || '—'}</Descriptions.Item>
                            <Descriptions.Item label="CTEVT Reg. No.">{detail.student_profile.ctevt_reg_number || '—'}</Descriptions.Item>
                            <Descriptions.Item label="Enrollment Status">{detail.student_profile.enrollment_status || '—'}</Descriptions.Item>
                            {(detail.enrollments || []).map((enr: any) => (
                              <React.Fragment key={enr.id}>
                                <Descriptions.Item label="Program / Course">
                                  <strong>{enr.program_name}</strong> (<code>{enr.program_code}</code>)
                                </Descriptions.Item>
                                <Descriptions.Item label="Semester / Batch">
                                  {enr.semester_name || 'First Term'}
                                  {enr.batch_name ? ` • ${enr.batch_name}` : ''}
                                  {enr.section_name ? ` • ${enr.section_name}` : ''}
                                </Descriptions.Item>
                                <Descriptions.Item label="Roll No.">{enr.roll_number || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Enrolled Date">{enr.enrolled_date_ad || '—'}</Descriptions.Item>
                              </React.Fragment>
                            ))}
                          </Descriptions>
                        </AnimatedCard>
                      )}

                      {(detail.addresses || []).length > 0 && (
                        <AnimatedCard size="small" title="Addresses">
                          {detail.addresses.map((a: any) => (
                            <div
                              key={a.id}
                              style={{
                                padding: '10px 14px',
                                border: '1px solid #D5DFF2',
                                borderRadius: 8,
                                marginBottom: 8,
                                background: '#fbfbfe',
                              }}
                            >
                              <Tag color="purple" style={{ borderRadius: 6, textTransform: 'capitalize' }}>{a.address_type}</Tag>{' '}
                              {[a.province_name, a.district_name, a.municipality_name, a.ward_number ? `Ward ${a.ward_number}` : null, a.full_address_text]
                                .filter(Boolean)
                                .join(', ') || '—'}
                            </div>
                          ))}
                        </AnimatedCard>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'guardians',
                  label: `Guardians (${(detail.guardians || []).length})`,
                  children: (
                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={detail.guardians || []}
                      columns={[
                        { title: 'Name', dataIndex: 'full_name_en' },
                        { title: 'Relation', dataIndex: 'relationship', render: (r: string) => <Tag>{r}</Tag> },
                        { title: 'Phone', dataIndex: 'phone' },
                        {
                          title: 'Portal Access',
                          render: (_: any, g: any) => (
                            <Switch
                              checked={Boolean(g.portal_access_enabled)}
                              onChange={(checked) => toggleGuardianMutation.mutate({ linkId: g.link_id, enabled: checked })}
                            />
                          ),
                        },
                      ]}
                    />
                  ),
                },
                {
                  key: 'documents',
                  label: (
                    <span>
                      <FileProtectOutlined /> Private Documents ({(detail.documents || []).length})
                    </span>
                  ),
                  children: (
                    <>
                    <Space wrap style={{ marginBottom: 14 }}>
                      <Select
                        value={docType}
                        onChange={setDocType}
                        style={{ width: 170 }}
                        options={[
                          { value: 'citizenship', label: 'Citizenship' },
                          { value: 'marksheet', label: 'Marksheet / Transcript' },
                          { value: 'photo', label: 'Passport Photo' },
                          { value: 'character_cert', label: 'Character Certificate' },
                          { value: 'other', label: 'Other Document' },
                        ]}
                      />
                      <Input
                        placeholder="Document Title (e.g. SEE Marksheet)"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        style={{ width: 240 }}
                      />
                      <Upload showUploadList={false} beforeUpload={handleUploadDoc} accept=".pdf,.jpg,.jpeg,.png,.webp">
                        <Button type="primary" icon={<UploadOutlined />}>
                          Upload Private File
                        </Button>
                      </Upload>
                    </Space>

                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={detail.documents || []}
                      columns={[
                        { title: 'Title', dataIndex: 'title', render: (t: string, d: any) => <strong>{t || d.original_filename}</strong> },
                        { title: 'Type', dataIndex: 'document_type_code', render: (c: string) => <Tag>{c}</Tag> },
                        {
                          title: 'Verification',
                          dataIndex: 'verification_status',
                          render: (s: string) => <StatusBadge status={s} />,
                        },
                        {
                          title: 'Actions',
                          render: (_: any, d: any) => (
                            <Space>
                              <Button size="small" icon={<DownloadOutlined />} onClick={() => handleDownloadDoc(d)}>
                                View
                              </Button>
                              {d.verification_status !== 'verified' && (
                                <Button
                                  size="small"
                                  type="primary"
                                  icon={<CheckCircleOutlined />}
                                  onClick={() => verifyDocMutation.mutate({ personId: detail.id, docId: d.id, status: 'verified' })}
                                >
                                  Verify
                                </Button>
                              )}
                            </Space>
                          ),
                        },
                      ]}
                    />
                  </>
                ),
              },
            ]}
          />
          </div>
        )}
      </Drawer>
    </AnimatedPage>
  );
};
