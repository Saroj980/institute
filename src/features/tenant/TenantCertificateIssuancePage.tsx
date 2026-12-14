import React, { useMemo, useState } from 'react';
import {
  CheckCircleOutlined,
  EditOutlined,
  PlusCircleOutlined,
  PrinterOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Col,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, type DualDateValue, formatBsCompact, notify } from '../../widgets';

type CertType = 'leaving_character' | 'character' | 'transfer' | 'transfer_character' | 'achievement' | 'eca';

const CERT_LABELS: Record<CertType, string> = {
  leaving_character: 'Leaving / Character Certificate',
  character: 'Character Certificate',
  transfer: 'Transfer Certificate',
  transfer_character: 'Transfer & Character Certificate',
  achievement: 'Achievement Certificate',
  eca: 'ECA / Appreciation Certificate',
};

export const TenantCertificateIssuancePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [certificateType, setCertificateType] = useState<CertType>('leaving_character');
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [activeStudent, setActiveStudent] = useState<any | null>(null);
  const [editingCertId, setEditingCertId] = useState<number | null>(null);
  const [issueDualDate, setIssueDualDate] = useState<DualDateValue>(() => {
    const ad = dayjs().format('YYYY-MM-DD');
    return { ad, bs: formatBsCompact(ad) };
  });
  const [printing, setPrinting] = useState(false);
  const [selectedCertIds, setSelectedCertIds] = useState<number[]>([]);
  const [form] = Form.useForm();

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; is_current?: boolean }> }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: Array<{
            id: number;
            code: string;
            name: string;
            batches?: Array<{ id: number; name: string; program_id?: number; academic_session_id?: number }>;
          }>;
        }>('/tenant/programs')
      ).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    queryFn: async () =>
      (await tenantClient.get<{ data: Array<{ id: number; name: string; program_id?: number; batch_id?: number; academic_session_id?: number }> }>('/tenant/academics/sections')).data.data,
  });

  const studentsQuery = useQuery({
    queryKey: ['tenant-cert-issuance-students', certificateType, sessionId, programId, batchId, sectionId],
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/certificates/students', {
          params: {
            certificate_type: certificateType,
            ...(sessionId ? { academic_session_id: sessionId } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
            ...(sectionId ? { section_id: sectionId } : {}),
          },
        })
      ).data.data,
  });

  const filteredBatches = useMemo(() => {
    const all = (programsQuery.data || []).flatMap((p) =>
      (p.batches || []).map((b) => ({ ...b, program_id: b.program_id ?? p.id })),
    );
    return all.filter((b) => {
      if (sessionId && b.academic_session_id && b.academic_session_id !== sessionId) return false;
      if (programId && b.program_id && b.program_id !== programId) return false;
      return true;
    });
  }, [programsQuery.data, sessionId, programId]);

  const filteredSections = useMemo(() => {
    return (sectionsQuery.data || []).filter((s) => {
      if (sessionId && s.academic_session_id && s.academic_session_id !== sessionId) return false;
      if (programId && s.program_id && s.program_id !== programId) return false;
      if (batchId && s.batch_id && s.batch_id !== batchId) return false;
      return true;
    });
  }, [sectionsQuery.data, sessionId, programId, batchId]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = studentsQuery.data || [];
    if (!q) return list;
    return list.filter(
      (s) =>
        (s.full_name_en || '').toLowerCase().includes(q) ||
        (s.student_number || '').toLowerCase().includes(q),
    );
  }, [studentsQuery.data, search]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const vals = await form.validateFields();
      const payload = {
        ...vals,
        student_profile_id: activeStudent.student_profile_id,
        certificate_type: certificateType,
        issued_date_ad: issueDualDate.ad || dayjs().format('YYYY-MM-DD'),
        issued_date_bs: issueDualDate.bs || undefined,
      };
      if (editingCertId) {
        return (await tenantClient.put(`/tenant/certificates/${editingCertId}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/certificates', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      setActiveStudent(null);
      setEditingCertId(null);
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['tenant-cert-issuance-students'] });
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificates'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save certificate.'),
  });

  const handlePrint = async (certIds: number[]) => {
    if (!certIds.length) return;
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/certificates/pdf-url', {
        params: { ids: certIds.join(',') },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate certificate PDF.');
    } finally {
      setPrinting(false);
    }
  };

  const openGenerateOrEdit = (student: any) => {
    setActiveStudent(student);
    const ex = student.existing_certificate;
    if (ex) {
      setEditingCertId(ex.id);
      setIssueDualDate({
        ad: ex.issued_date_ad || dayjs().format('YYYY-MM-DD'),
        bs: ex.issued_date_bs || formatBsCompact(dayjs().format('YYYY-MM-DD')),
      });
      form.setFieldsValue({
        academic_session_id: student.academic_session_id,
        program_id: student.program_id,
        batch_id: student.batch_id,
        serial_no: ex.serial_no || '',
        regd_no: ex.regd_no || student.regd_no || '',
        course_duration_label: ex.course_duration_label || student.course_duration_label || '',
        from_year_bs: ex.from_year_bs || student.from_year_bs || '',
        from_year_ad: ex.from_year_ad || student.from_year_ad || '',
        exam_year_bs: ex.exam_year_bs || '',
        exam_year_ad: ex.exam_year_ad || '',
        division_or_gpa: ex.division_or_gpa || '',
        character_remark: ex.character_remark || 'Good',
        achievement_title: ex.achievement_title || '',
        achievement_position: ex.achievement_position || '',
        event_year_bs: ex.event_year_bs || '',
        remarks: ex.remarks || '',
      });
    } else {
      setEditingCertId(null);
      const ad = dayjs().format('YYYY-MM-DD');
      setIssueDualDate({ ad, bs: formatBsCompact(ad) });
      form.setFieldsValue({
        academic_session_id: student.academic_session_id,
        program_id: student.program_id,
        batch_id: student.batch_id,
        serial_no: '',
        regd_no: student.regd_no || '',
        course_duration_label: student.course_duration_label || '',
        from_year_bs: student.from_year_bs || '',
        from_year_ad: student.from_year_ad || '',
        exam_year_bs: '',
        exam_year_ad: '',
        division_or_gpa: '',
        character_remark: 'Good',
        achievement_title: '',
        achievement_position: '',
        event_year_bs: '',
        remarks: '',
      });
    }
    setModalOpen(true);
  };

  const issuedCount = filteredStudents.filter((s) => Boolean(s.existing_certificate)).length;

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Certificate Issuance Workspace
            </Typography.Title>
            <Typography.Text type="secondary">
              Filter students by Session, Program, Batch, and Shift Group — generate new certificates or edit existing ones.
            </Typography.Text>
          </div>
          <Space>
            {selectedCertIds.length > 0 && (
              <Button type="primary" icon={<PrinterOutlined />} loading={printing} onClick={() => handlePrint(selectedCertIds)}>
                Bulk Print Selected ({selectedCertIds.length})
              </Button>
            )}
            <Button icon={<SafetyCertificateOutlined />} onClick={() => navigate('/app/certificates')}>
              Issued Register
            </Button>
          </Space>
        </div>

        <AnimatedCard>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 14 }}>
            <Select
              style={{ width: 250 }}
              value={certificateType}
              onChange={(v) => {
                setCertificateType(v as CertType);
                setSelectedCertIds([]);
              }}
              options={Object.entries(CERT_LABELS).map(([k, label]) => ({ value: k, label }))}
            />
            <Select
              allowClear
              placeholder="All Sessions"
              style={{ width: 175 }}
              value={sessionId}
              onChange={(v) => {
                setSessionId(v);
                setBatchId(undefined);
                setSectionId(undefined);
              }}
              options={(sessionsQuery.data || []).map((s) => ({
                value: s.id,
                label: s.is_current ? `${s.name} (Current)` : s.name,
              }))}
            />
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="All Programs"
              style={{ width: 215 }}
              value={programId}
              onChange={(v) => {
                setProgramId(v);
                setBatchId(undefined);
                setSectionId(undefined);
              }}
              options={(programsQuery.data || []).map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
            />
            <Select
              allowClear
              placeholder="All Batches"
              style={{ width: 175 }}
              value={batchId}
              onChange={(v) => {
                setBatchId(v);
                setSectionId(undefined);
              }}
              options={filteredBatches.map((b) => ({ value: b.id, label: b.name }))}
            />
            <Select
              allowClear
              placeholder="All Shift Groups"
              style={{ width: 175 }}
              value={sectionId}
              onChange={setSectionId}
              options={filteredSections.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              placeholder="Search student name or code..."
              style={{ width: 220 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Tag color="blue">Total Students: {filteredStudents.length}</Tag>
            <Tag color="green">Generated: {issuedCount}</Tag>
            <Tag color="default">Pending: {filteredStudents.length - issuedCount}</Tag>
          </div>

          <Table
            rowKey="student_profile_id"
            loading={studentsQuery.isLoading}
            dataSource={filteredStudents}
            bordered
            size="middle"
            pagination={{ pageSize: 20, showSizeChanger: true }}
            scroll={{ x: 960 }}
            locale={{ emptyText: <Empty description="No students match the selected filters." /> }}
            rowSelection={{
              selectedRowKeys: selectedCertIds,
              getCheckboxProps: (r: any) => ({
                disabled: !r.existing_certificate,
              }),
              onChange: (_keys, rows) => {
                setSelectedCertIds(
                  rows
                    .map((r: any) => r.existing_certificate?.id)
                    .filter((id: number | undefined): id is number => Boolean(id)),
                );
              },
            }}
            columns={[
              {
                title: 'Student',
                key: 'student',
                render: (_: unknown, s: any) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar style={{ backgroundColor: '#163B8C', flexShrink: 0 }}>
                      {(s.full_name_en || '?').charAt(0).toUpperCase()}
                    </Avatar>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{s.full_name_en}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        <code>{s.student_number}</code> {s.father_name ? `• Father: ${s.father_name}` : ''}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                title: 'Program / Batch / Shift Group',
                key: 'academic',
                render: (_: unknown, s: any) => (
                  <div style={{ fontSize: 12.5 }}>
                    <div style={{ fontWeight: 600 }}>{s.program_name || '—'}</div>
                    <div style={{ color: '#64748B' }}>
                      {s.batch_name || '—'} {s.section_name ? `• ${s.section_name}` : ''}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Certificate Status',
                key: 'status',
                width: 210,
                render: (_: unknown, s: any) =>
                  s.existing_certificate ? (
                    <div>
                      <Tag color="green" icon={<CheckCircleOutlined />}>
                        Generated (S.No. {s.existing_certificate.serial_no})
                      </Tag>
                      <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                        Issued: {s.existing_certificate.issued_date_bs || '—'} BS
                      </div>
                    </div>
                  ) : (
                    <Tag>Not Generated</Tag>
                  ),
              },
              {
                title: 'Actions',
                key: 'actions',
                width: 230,
                render: (_: unknown, s: any) =>
                  s.existing_certificate ? (
                    <Space size={6}>
                      <Button size="small" icon={<EditOutlined />} onClick={() => openGenerateOrEdit(s)}>
                        Edit Details
                      </Button>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        icon={<PrinterOutlined />}
                        onClick={() => handlePrint([s.existing_certificate.id])}
                      >
                        Print PDF
                      </Button>
                    </Space>
                  ) : (
                    <Button
                      size="small"
                      type="primary"
                      icon={<PlusCircleOutlined />}
                      onClick={() => openGenerateOrEdit(s)}
                    >
                      Generate
                    </Button>
                  ),
              },
            ]}
          />
        </AnimatedCard>
      </div>

      <Modal
        open={modalOpen}
        title={
          editingCertId
            ? `Edit ${CERT_LABELS[certificateType]} — ${activeStudent?.full_name_en || ''}`
            : `Generate ${CERT_LABELS[certificateType]} — ${activeStudent?.full_name_en || ''}`
        }
        width={760}
        onCancel={() => {
          setModalOpen(false);
          setActiveStudent(null);
          setEditingCertId(null);
        }}
        onOk={() => saveMutation.mutate()}
        confirmLoading={saveMutation.isPending}
        okText={editingCertId ? 'Update Certificate' : 'Generate Certificate'}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="academic_session_id" hidden><Input /></Form.Item>
          <Form.Item name="program_id" hidden><Input /></Form.Item>
          <Form.Item name="batch_id" hidden><Input /></Form.Item>

          <Row gutter={12}>
            <Col xs={12} sm={6}>
              <Form.Item name="serial_no" label="S.No. (Auto if blank)">
                <Input placeholder="Auto" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8}>
              <Form.Item name="regd_no" label="CTEVT / IEMIS Regd. No.">
                <Input placeholder="e.g. DCE-00960-022" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item label="Issued Date (AD & BS)">
                <DualDatePicker value={issueDualDate} onChange={setIssueDualDate} />
              </Form.Item>
            </Col>
          </Row>

          {certificateType === 'achievement' || certificateType === 'eca' ? (
            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item name="achievement_title" label="Achievement / Event Title" rules={[{ required: true }]}>
                  <Input placeholder="e.g. Inter-College Hackathon 2083" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={6}>
                <Form.Item name="achievement_position" label="Position / Rank">
                  <Input placeholder="e.g. First" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={6}>
                <Form.Item name="event_year_bs" label="Event Year (BS)">
                  <Input placeholder="e.g. 2083" />
                </Form.Item>
              </Col>
            </Row>
          ) : (
            <>
              <Row gutter={12}>
                <Col xs={24} sm={8}>
                  <Form.Item name="course_duration_label" label="Course Duration / Level">
                    <Input placeholder="e.g. Three Year Course" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Item name="from_year_bs" label="From (BS)">
                    <Input placeholder="2078" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Item name="from_year_ad" label="From (AD)">
                    <Input placeholder="2022" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Item name="exam_year_bs" label="Exam (BS)">
                    <Input placeholder="2082" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Item name="exam_year_ad" label="Exam (AD)">
                    <Input placeholder="2026" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={12}>
                <Col xs={24} sm={12}>
                  <Form.Item name="division_or_gpa" label="Division / GPA">
                    <Input placeholder="e.g. FIRST Division or 3.65 GPA" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="character_remark" label="Moral Character">
                    <Input placeholder="Good" />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}
        </Form>
      </Modal>
    </AnimatedPage>
  );
};
