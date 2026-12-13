import React, { useState } from 'react';
import { DeleteOutlined, EditOutlined, EyeOutlined, InfoCircleOutlined, PlusOutlined, SettingOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, StatusBadge, notify } from '../../widgets';
import { TenantExamOfferingSetupDrawer } from './TenantExamOfferingSetupDrawer';

export const TenantExamOfferingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffering, setEditingOffering] = useState<any | null>(null);
  const [viewingOffering, setViewingOffering] = useState<any | null>(null);
  const [setupOffering, setSetupOffering] = useState<any | null>(null);
  const [infoSchemeModal, setInfoSchemeModal] = useState<{ type: 'assessment' | 'grading'; data: any } | null>(null);
  const [form] = Form.useForm();
  const watchedProgramId = Form.useWatch('program_id', form);

  const offeringsQuery = useQuery({
    queryKey: ['tenant-exam-offerings'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/offerings')).data.data,
  });

  const examsQuery = useQuery({
    queryKey: ['tenant-exams'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams')).data.data,
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const semestersQuery = useQuery({
    queryKey: ['tenant-semesters'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/semesters')).data.data,
  });

  const assessmentSchemesQuery = useQuery({
    queryKey: ['tenant-assessment-schemes'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/assessment-schemes')).data.data,
  });

  const gradingSchemesQuery = useQuery({
    queryKey: ['tenant-grading-schemes'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/grading-schemes')).data.data,
  });

  const saveMutation = useMutation({
    mutationFn: async (vals: any) => {
      const payload = {
        ...vals,
        start_date_ad: vals.start_dual?.ad || null,
        start_date_bs: vals.start_dual?.bs || null,
        end_date_ad: vals.end_dual?.ad || null,
        end_date_bs: vals.end_dual?.bs || null,
        result_target_ad: vals.result_dual?.ad || null,
        result_target_bs: vals.result_dual?.bs || null,
      };
      delete payload.start_dual;
      delete payload.end_dual;
      delete payload.result_dual;

      if (editingOffering) {
        return (await tenantClient.put(`/tenant/exams/offerings/${editingOffering.id}`, payload)).data;
      }
      return (await tenantClient.post('/tenant/exams/offerings', payload)).data;
    },
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      setModalOpen(false);
      setEditingOffering(null);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-offerings'] });
    },
    onError: (err: any) => notify.error('Offering Error', err?.response?.data?.message || 'Unable to save exam offering'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await tenantClient.delete(`/tenant/exams/offerings/${id}`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-offerings'] });
    },
  });

  const offerings = offeringsQuery.data || [];
  const exams = examsQuery.data || [];
  const sessions = sessionsQuery.data || [];
  const programs = programsQuery.data || [];
  const semesters = semestersQuery.data || [];
  const assessmentSchemes = assessmentSchemesQuery.data || [];
  const gradingSchemes = gradingSchemesQuery.data || [];
  const selectedProg = programs.find((p: any) => p.id === watchedProgramId);

  const openCreate = () => {
    setEditingOffering(null);
    form.resetFields();
    form.setFieldsValue({
      exam_id: exams[0]?.id,
      academic_session_id: sessions.find((s: any) => s.is_current)?.id || sessions[0]?.id,
      program_id: programs[0]?.id,
      attempt_type: 'regular',
      status: 'scheduled',
    });
    setModalOpen(true);
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <Typography.Title level={4} style={{ margin: 0, color: '#021D6E' }}>
            Exam Offerings &amp; Dates
          </Typography.Title>
          <Typography.Text type="secondary">
            Assign reusable Master Exams to Academic Years, Programs, Batches, Schemes, and Exam / Result Dates.
          </Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Configure Exam Offering
        </Button>
      </div>

      <AnimatedCard>
        <Table
          rowKey="id"
          loading={offeringsQuery.isLoading}
          dataSource={offerings}
          locale={{ emptyText: <Empty description="No exam offerings configured yet." /> }}
          columns={[
            {
              title: 'Exam',
              render: (_: any, r: any) => (
                <div>
                  <strong style={{ color: '#021D6E' }}>{r.exam_name}</strong>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    <code>{r.exam_code}</code> • <Tag>{r.attempt_type}</Tag>
                  </div>
                </div>
              ),
            },
            {
              title: 'Year / Program',
              render: (_: any, r: any) => (
                <div>
                  <strong>{r.program_name}</strong>
                  <div style={{ fontSize: 12, color: '#64748B' }}>
                    {r.session_name || 'All Years'} {r.semester_name ? `• ${r.semester_name}` : ''}
                  </div>
                </div>
              ),
            },
            {
              title: 'Batches',
              render: (_: any, r: any) => (
                <Space size={[4, 4]} wrap>
                  {(r.batches || []).length > 0
                    ? r.batches.map((b: any) => <Tag key={b.id} color="blue">{b.name}</Tag>)
                    : <Typography.Text type="secondary">All</Typography.Text>}
                </Space>
              ),
            },
            {
              title: 'Exam Dates (BS)',
              render: (_: any, r: any) =>
                r.start_date_bs || r.end_date_bs
                  ? `${r.start_date_bs || '—'} → ${r.end_date_bs || '—'}`
                  : r.start_date_ad || 'Not Set',
            },
            {
              title: 'Result Target',
              dataIndex: 'result_date_bs',
              render: (_: any, r: any) => r.result_target_bs || r.result_target_ad || '—',
            },
            { title: 'Status', dataIndex: 'status', render: (st: string) => <StatusBadge status={st} /> },
            {
              title: 'Actions',
              width: 240,
              render: (_: any, r: any) => (
                <Space size={6}>
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<SettingOutlined />}
                    onClick={() => setSetupOffering(r)}
                  >
                    Marks &amp; Order
                  </Button>
                  <Button size="small" icon={<EyeOutlined />} title="View details" onClick={() => setViewingOffering(r)} />
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setEditingOffering(r);
                      form.setFieldsValue({
                        ...r,
                        start_dual: { ad: r.start_date_ad, bs: r.start_date_bs },
                        end_dual: { ad: r.end_date_ad, bs: r.end_date_bs },
                        result_dual: { ad: r.result_target_ad, bs: r.result_target_bs },
                      });
                      setModalOpen(true);
                    }}
                  />
                  <Popconfirm title="Delete this exam offering?" onConfirm={() => deleteMutation.mutate(r.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </AnimatedCard>

      <Modal
        title={editingOffering ? `Edit Offering: ${editingOffering.exam_name}` : 'Configure Exam Offering & Dates'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        width={860}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="exam_id" label="Exam (Master)" rules={[{ required: true }]}>
                <Select
                  disabled={Boolean(editingOffering)}
                  options={exams.map((e: any) => ({ value: e.id, label: `${e.name} (${e.code})` }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="academic_session_id" label="Academic Session (Optional)">
                <Select
                  allowClear
                  placeholder="Optional — Select Year"
                  options={sessions.map((s: any) => ({ value: s.id, label: `${s.name}${s.is_current ? ' (Current)' : ''}` }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="program_id" label="Program / Course" rules={[{ required: true }]}>
                <Select
                  onChange={() => form.setFieldsValue({ semester_id: undefined, batch_ids: [] })}
                  options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="semester_id" label="Semester / Phase (Optional)">
                <Select
                  allowClear
                  options={semesters.filter((s: any) => !watchedProgramId || s.program_id === watchedProgramId).map((s: any) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="batch_ids" label="Batches (Optional)">
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="Select one or more batches"
                  options={(selectedProg?.batches || []).map((b: any) => ({ value: b.id, label: b.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="attempt_type" label="Attempt Type" initialValue="regular">
                <Select
                  options={[
                    { value: 'regular', label: 'Regular' },
                    { value: 'back_paper', label: 'Back Paper' },
                    { value: 'reexam', label: 'Re-exam' },
                    { value: 'supplementary', label: 'Supplementary' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="status" label="Status" initialValue="scheduled">
                <Select
                  options={[
                    { value: 'draft', label: 'Draft' },
                    { value: 'scheduled', label: 'Scheduled' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'evaluation', label: 'Evaluation' },
                    { value: 'published', label: 'Published' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="assessment_scheme_id" label="Assessment Scheme (Optional)">
                <Select
                  allowClear
                  options={assessmentSchemes.map((s: any) => ({ value: s.id, label: `${s.name} (v${s.version_no})` }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="grading_scheme_id" label="Grading Scheme (Optional)">
                <Select
                  allowClear
                  options={gradingSchemes.map((g: any) => ({ value: g.id, label: `${g.name} (v${g.version_no})` }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="start_dual" label="Exam Start Date (AD & BS)">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="end_dual" label="Exam End Date (AD & BS)">
                <DualDatePicker />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="result_dual" label="Target Result Date (AD & BS)">
                <DualDatePicker />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title="Exam Offering Details"
        open={Boolean(viewingOffering)}
        onClose={() => setViewingOffering(null)}
        width={720}
      >
        {viewingOffering && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #021D6E 0%, #032DA1 60%, #1D4ED8 100%)',
                borderRadius: 14,
                padding: '18px 20px',
                color: '#FFFFFF',
              }}
            >
              <Space size={8} wrap>
                <Tag color="blue" style={{ margin: 0 }}>{viewingOffering.exam_code}</Tag>
                <Tag color="cyan" style={{ margin: 0 }}>{String(viewingOffering.attempt_type || 'regular').toUpperCase()}</Tag>
                {viewingOffering.session_name && <Tag color="purple" style={{ margin: 0 }}>{viewingOffering.session_name}</Tag>}
              </Space>
              <Typography.Title level={4} style={{ color: '#FFFFFF', margin: '8px 0 4px' }}>
                {viewingOffering.exam_name}
              </Typography.Title>
              <Typography.Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13 }}>
                {viewingOffering.program_name} {viewingOffering.semester_name ? `• ${viewingOffering.semester_name}` : ''}
              </Typography.Text>
            </div>

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Status"><StatusBadge status={viewingOffering.status} /></Descriptions.Item>
              <Descriptions.Item label="Academic Session">{viewingOffering.session_name || 'All Years'}</Descriptions.Item>
              <Descriptions.Item label="Assessment Scheme">
                {viewingOffering.assessment_scheme_name ? (
                  <Space size={4}>
                    <span>{viewingOffering.assessment_scheme_name}</span>
                    <Button
                      type="text"
                      size="small"
                      icon={<InfoCircleOutlined style={{ color: '#032DA1' }} />}
                      title="View Assessment Scheme Details"
                      onClick={() => {
                        const found = assessmentSchemes.find((s: any) => s.id === viewingOffering.assessment_scheme_id);
                        if (found) setInfoSchemeModal({ type: 'assessment', data: found });
                      }}
                    />
                  </Space>
                ) : (
                  'Not Linked'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Grading Scheme">
                {viewingOffering.grading_scheme_name ? (
                  <Space size={4}>
                    <span>{viewingOffering.grading_scheme_name}</span>
                    <Button
                      type="text"
                      size="small"
                      icon={<InfoCircleOutlined style={{ color: '#032DA1' }} />}
                      title="View Grading Scheme Details"
                      onClick={() => {
                        const found = gradingSchemes.find((g: any) => g.id === viewingOffering.grading_scheme_id);
                        if (found) setInfoSchemeModal({ type: 'grading', data: found });
                      }}
                    />
                  </Space>
                ) : (
                  'Not Linked'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Exam Start">{viewingOffering.start_date_bs || viewingOffering.start_date_ad || '—'}</Descriptions.Item>
              <Descriptions.Item label="Exam End">{viewingOffering.end_date_bs || viewingOffering.end_date_ad || '—'}</Descriptions.Item>
              <Descriptions.Item label="Target Result Date" span={2}>
                {viewingOffering.result_target_bs || viewingOffering.result_target_ad || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Batches" span={2}>
                {(viewingOffering.batches || []).length > 0
                  ? viewingOffering.batches.map((b: any) => <Tag key={b.id} color="blue">{b.name}</Tag>)
                  : 'All Batches'}
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Drawer>

      <TenantExamOfferingSetupDrawer
        offering={setupOffering}
        open={Boolean(setupOffering)}
        onClose={() => setSetupOffering(null)}
      />

      <Modal
        title={
          infoSchemeModal
            ? `${infoSchemeModal.data.name} (${infoSchemeModal.data.code} v${infoSchemeModal.data.version_no})`
            : 'Scheme Details'
        }
        open={Boolean(infoSchemeModal)}
        onCancel={() => setInfoSchemeModal(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setInfoSchemeModal(null)}>
            Close
          </Button>,
        ]}
        width={680}
      >
        {infoSchemeModal?.type === 'assessment' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Profile">{String(infoSchemeModal.data.institution_profile).toUpperCase()}</Descriptions.Item>
              <Descriptions.Item label="Total Marks"><strong>{infoSchemeModal.data.total_marks}</strong></Descriptions.Item>
              <Descriptions.Item label="Pass Rule" span={2}>
                {infoSchemeModal.data.pass_rules?.[0]?.rule_type?.replace(/_/g, ' ').toUpperCase() || 'EACH COMPONENT'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={infoSchemeModal.data.components || []}
              columns={[
                { title: 'Code', dataIndex: 'code', render: (c: string) => <code>{c}</code> },
                { title: 'Component', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                { title: 'Category', dataIndex: 'category', render: (c: string) => <Tag color="blue">{c}</Tag> },
                { title: 'Stage', dataIndex: 'stage' },
                { title: 'Max', dataIndex: 'maximum_marks', render: (v: any) => Number(v) },
                { title: 'Pass', dataIndex: 'minimum_pass_marks', render: (v: any) => (v != null ? Number(v) : '—') },
              ]}
            />
          </div>
        )}
        {infoSchemeModal?.type === 'grading' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Method">{infoSchemeModal.data.grading_method.replace(/_/g, ' ').toUpperCase()}</Descriptions.Item>
              <Descriptions.Item label="Calculation">{infoSchemeModal.data.calculation_basis.replace(/_/g, ' ').toUpperCase()}</Descriptions.Item>
              <Descriptions.Item label="Separate Theory Pass">{infoSchemeModal.data.separate_theory_pass ? 'Yes' : 'No'}</Descriptions.Item>
              <Descriptions.Item label="Separate Practical Pass">{infoSchemeModal.data.separate_practical_pass ? 'Yes' : 'No'}</Descriptions.Item>
            </Descriptions>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={infoSchemeModal.data.bands || []}
              columns={[
                { title: 'Range (%)', render: (_: any, b: any) => `${Number(b.minimum_percent)}% – ${Number(b.maximum_percent)}%` },
                { title: 'Grade / Label', dataIndex: 'grade_label', render: (l: string) => <strong>{l}</strong> },
                { title: 'GP', dataIndex: 'grade_point', render: (gp: any) => (gp != null ? Number(gp).toFixed(2) : '—') },
                { title: 'Remark', dataIndex: 'result_remark', render: (r: string) => r || '—' },
                { title: 'Pass', dataIndex: 'is_pass', render: (p: boolean) => <Tag color={p ? 'green' : 'red'}>{p ? 'Pass' : 'Fail'}</Tag> },
              ]}
            />
          </div>
        )}
      </Modal>
    </AnimatedPage>
  );
};
