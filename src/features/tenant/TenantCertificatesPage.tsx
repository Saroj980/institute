import React, { useMemo, useState } from 'react';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  PrinterOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, type DualDateValue, formatBsCompact, notify } from '../../widgets';

type CertType = 'leaving_character' | 'character' | 'transfer' | 'transfer_character' | 'achievement' | 'eca';

const CERT_LABELS: Record<CertType, string> = {
  leaving_character: 'Leaving / Character',
  character: 'Character Certificate',
  transfer: 'Transfer Certificate',
  transfer_character: 'Transfer & Character',
  achievement: 'Achievement',
  eca: 'ECA / Appreciation',
};

export const TenantCertificatesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [certTypeTab, setCertTypeTab] = useState<'all' | CertType>('all');
  const [programId, setProgramId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<any | null>(null);
  const [issueDualDate, setIssueDualDate] = useState<DualDateValue>(() => {
    const ad = dayjs().format('YYYY-MM-DD');
    return { ad, bs: formatBsCompact(ad) };
  });
  const [printing, setPrinting] = useState(false);
  const [form] = Form.useForm();
  const watchedCertType = Form.useWatch('certificate_type', form) || 'leaving_character';

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () =>
      (
        await tenantClient.get<{
          data: Array<{
            id: number;
            code: string;
            name: string;
            batches?: Array<{ id: number; name: string; program_id?: number }>;
          }>;
        }>('/tenant/programs')
      ).data.data,
  });

  const studentsQuery = useQuery({
    queryKey: ['tenant-cert-students'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/certificates/students')).data.data,
  });

  const certificatesQuery = useQuery({
    queryKey: ['tenant-certificates', certTypeTab, programId, batchId],
    queryFn: async () =>
      (
        await tenantClient.get<{ data: any[] }>('/tenant/certificates', {
          params: {
            ...(certTypeTab !== 'all' ? { certificate_type: certTypeTab } : {}),
            ...(programId ? { program_id: programId } : {}),
            ...(batchId ? { batch_id: batchId } : {}),
          },
        })
      ).data.data,
  });

  const filteredBatches = useMemo(() => {
    const all = (programsQuery.data || []).flatMap((p) =>
      (p.batches || []).map((b) => ({ ...b, program_id: b.program_id ?? p.id })),
    );
    return programId ? all.filter((b) => b.program_id === programId) : all;
  }, [programsQuery.data, programId]);

  const filteredCertificates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = certificatesQuery.data || [];
    if (!q) return list;
    return list.filter(
      (c) =>
        (c.full_name_en || '').toLowerCase().includes(q) ||
        (c.student_number || '').toLowerCase().includes(q) ||
        String(c.serial_no || '').toLowerCase().includes(q) ||
        (c.achievement_title || '').toLowerCase().includes(q),
    );
  }, [certificatesQuery.data, search]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const vals = await form.validateFields();
      const payload = {
        ...vals,
        issued_date_ad: issueDualDate.ad || dayjs().format('YYYY-MM-DD'),
        issued_date_bs: issueDualDate.bs || undefined,
      };
      if (editingCert?.id) {
        return (await tenantClient.put(`/tenant/certificates/${editingCert.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/certificates', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      setEditingCert(null);
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificates'] });
    },
    onError: (err: any) => notify.error('Save Failed', err?.response?.data?.message || 'Could not save certificate.'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/certificates/${id}`)).data,
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      void queryClient.invalidateQueries({ queryKey: ['tenant-certificates'] });
    },
    onError: (err: any) => notify.error('Delete Failed', err?.response?.data?.message || 'Could not revoke certificate.'),
  });

  const handlePrint = async (ids?: number[]) => {
    const targetIds = ids && ids.length > 0 ? ids : selectedIds;
    if (!targetIds.length) {
      notify.error('Select Certificates', 'Please select at least one certificate to print.');
      return;
    }
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/certificates/pdf-url', {
        params: { ids: targetIds.join(',') },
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

  const openIssueModal = () => {
    setEditingCert(null);
    form.resetFields();
    const ad = dayjs().format('YYYY-MM-DD');
    setIssueDualDate({ ad, bs: formatBsCompact(ad) });
    form.setFieldsValue({
      certificate_type: certTypeTab === 'all' ? 'leaving_character' : certTypeTab,
      character_remark: 'Good',
    });
    setModalOpen(true);
  };

  const openEditModal = (cert: any) => {
    setEditingCert(cert);
    setIssueDualDate({
      ad: cert.issued_date_ad || dayjs().format('YYYY-MM-DD'),
      bs: cert.issued_date_bs || formatBsCompact(dayjs().format('YYYY-MM-DD')),
    });
    form.setFieldsValue({
      student_profile_id: cert.student_profile_id,
      academic_session_id: cert.academic_session_id,
      program_id: cert.program_id,
      batch_id: cert.batch_id,
      certificate_type: cert.certificate_type,
      serial_no: cert.serial_no,
      regd_no: cert.regd_no,
      course_duration_label: cert.course_duration_label,
      from_year_bs: cert.from_year_bs,
      from_year_ad: cert.from_year_ad,
      exam_year_bs: cert.exam_year_bs,
      exam_year_ad: cert.exam_year_ad,
      division_or_gpa: cert.division_or_gpa,
      character_remark: cert.character_remark || 'Good',
      achievement_title: cert.achievement_title,
      achievement_position: cert.achievement_position,
      event_year_bs: cert.event_year_bs,
      remarks: cert.remarks,
    });
    setModalOpen(true);
  };

  const handleStudentSelect = (studentProfileId: number) => {
    const st = (studentsQuery.data || []).find((s) => s.student_profile_id === studentProfileId);
    if (!st) return;
    form.setFieldsValue({
      academic_session_id: st.academic_session_id,
      program_id: st.program_id,
      batch_id: st.batch_id,
      regd_no: st.regd_no || '',
      course_duration_label: st.course_duration_label || '',
      from_year_bs: st.from_year_bs || '',
      from_year_ad: st.from_year_ad || '',
    });
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              Student Certificates (mPDF)
            </Typography.Title>
            <Typography.Text type="secondary">
              Issue &amp; print Leaving/Character, Transfer, Achievement, and ECA Certificates in A4 Landscape mPDF format.
            </Typography.Text>
          </div>
          <Space>
            {selectedIds.length > 0 && (
              <Button icon={<PrinterOutlined />} loading={printing} onClick={() => handlePrint()}>
                Bulk Print ({selectedIds.length})
              </Button>
            )}
            <Button icon={<SafetyCertificateOutlined />} onClick={() => navigate('/app/certificates/issuance')}>
              Certificate Issuance
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openIssueModal}>
              Issue Certificate
            </Button>
          </Space>
        </div>

        <AnimatedCard>
          <Tabs
            activeKey={certTypeTab}
            onChange={(k) => {
              setCertTypeTab(k as 'all' | CertType);
              setSelectedIds([]);
            }}
            items={[
              { key: 'all', label: <span><SafetyCertificateOutlined /> All Certificates</span> },
              { key: 'leaving_character', label: 'Leaving / Character' },
              { key: 'character', label: 'Character' },
              { key: 'transfer_character', label: 'Transfer & Character' },
              { key: 'achievement', label: <span><TrophyOutlined /> Achievement</span> },
              { key: 'eca', label: 'ECA / Appreciation' },
            ]}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              placeholder="Search student, S.No., or title..."
              style={{ width: 250 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              allowClear
              placeholder="All Programs"
              style={{ width: 210 }}
              value={programId}
              onChange={(v) => {
                setProgramId(v);
                setBatchId(undefined);
              }}
              options={(programsQuery.data || []).map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
            />
            <Select
              allowClear
              placeholder="All Batches"
              style={{ width: 175 }}
              value={batchId}
              onChange={setBatchId}
              options={filteredBatches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </div>

          <Table
            rowKey="id"
            loading={certificatesQuery.isLoading}
            dataSource={filteredCertificates}
            bordered
            size="middle"
            rowSelection={{
              selectedRowKeys: selectedIds,
              onChange: (keys) => setSelectedIds(keys as number[]),
            }}
            pagination={{ pageSize: 20, showSizeChanger: true }}
            scroll={{ x: 960 }}
            columns={[
              { title: 'S.No.', dataIndex: 'serial_no', width: 75, render: (v: string) => <strong>{v}</strong> },
              {
                title: 'Student',
                key: 'student',
                render: (_: unknown, c: any) => (
                  <div>
                    <div style={{ fontWeight: 600, color: '#0F172A' }}>{c.full_name_en}</div>
                    <div style={{ fontSize: 12, color: '#64748B' }}>
                      <code>{c.student_number}</code> • {c.program_name || '—'}
                    </div>
                  </div>
                ),
              },
              {
                title: 'Certificate Type',
                dataIndex: 'certificate_type',
                width: 175,
                render: (t: CertType) => <Tag color="blue">{CERT_LABELS[t] || t}</Tag>,
              },
              {
                title: 'Details / Result',
                key: 'details',
                render: (_: unknown, c: any) =>
                  c.certificate_type === 'achievement' || c.certificate_type === 'eca' ? (
                    <div style={{ fontSize: 12 }}>
                      <strong>{c.achievement_title || '—'}</strong>
                      {c.achievement_position && <Tag color="gold" style={{ marginLeft: 6 }}>{c.achievement_position}</Tag>}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12 }}>
                      <span>Exam: {c.exam_year_bs || '—'} BS</span>
                      {c.division_or_gpa && <Tag color="green" style={{ marginLeft: 6 }}>{c.division_or_gpa}</Tag>}
                    </div>
                  ),
              },
              {
                title: 'Issued Date',
                key: 'issued',
                width: 135,
                render: (_: unknown, c: any) => (
                  <div style={{ fontSize: 12 }}>
                    <div style={{ fontWeight: 600 }}>{c.issued_date_bs || '—'} BS</div>
                    <div style={{ color: '#64748B' }}>{c.issued_date_ad || ''}</div>
                  </div>
                ),
              },
              {
                title: 'Actions',
                key: 'actions',
                width: 165,
                render: (_: unknown, c: any) => (
                  <Space size={6}>
                    <Button size="small" type="primary" ghost icon={<PrinterOutlined />} onClick={() => handlePrint([c.id])}>
                      Print
                    </Button>
                    <Button size="small" icon={<EditOutlined />} onClick={() => openEditModal(c)} />
                    <Popconfirm title="Revoke this certificate?" onConfirm={() => deleteMutation.mutate(c.id)}>
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        </AnimatedCard>
      </div>

      <Modal
        open={modalOpen}
        title={editingCert ? 'Edit Certificate' : 'Issue Student Certificate'}
        width={760}
        onCancel={() => {
          setModalOpen(false);
          setEditingCert(null);
        }}
        onOk={() => saveMutation.mutate()}
        confirmLoading={saveMutation.isPending}
        okText={editingCert ? 'Update Certificate' : 'Issue Certificate'}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="certificate_type" label="Certificate Type" rules={[{ required: true }]}>
                <Select
                  options={Object.entries(CERT_LABELS).map(([k, label]) => ({ value: k, label }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="student_profile_id" label="Select Student" rules={[{ required: true, message: 'Select a student' }]}>
                <Select
                  showSearch
                  disabled={Boolean(editingCert)}
                  optionFilterProp="label"
                  placeholder="Search student name or code..."
                  onChange={handleStudentSelect}
                  options={(studentsQuery.data || []).map((s) => ({
                    value: s.student_profile_id,
                    label: `${s.full_name_en} (${s.student_number})`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="academic_session_id" hidden><Input /></Form.Item>
          <Form.Item name="program_id" hidden><Input /></Form.Item>
          <Form.Item name="batch_id" hidden><Input /></Form.Item>

          <Row gutter={12}>
            <Col xs={12} sm={6}>
              <Form.Item name="serial_no" label="S.No. (Auto if empty)">
                <Input placeholder="e.g. 38" />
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

          {watchedCertType === 'achievement' || watchedCertType === 'eca' ? (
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
