import React, { useMemo, useState } from 'react';
import {
  IdcardOutlined,
  PrinterOutlined,
  SearchOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Button, Input, Segmented, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, type DualDateValue, formatBsCompact, notify } from '../../widgets';

interface IdCardMember {
  member_id: number;
  person_id: number;
  member_code: string;
  full_name_en: string;
  gender: string;
  dob_bs: string;
  blood_group: string;
  phone: string;
  address: string;
  branch_name: string;
  program_name: string;
  batch_name: string;
  section_name: string;
  designation_name: string;
  department_name: string;
  subtitle: string;
}

export const TenantIdCardsPage: React.FC = () => {
  const [audience, setAudience] = useState<'students' | 'teachers' | 'staff'>('students');
  const [layout, setLayout] = useState<'card' | 'a4_grid'>('a4_grid');
  const [validUntil, setValidUntil] = useState<DualDateValue>({
    ad: '',
    bs: formatBsCompact(new Date().toISOString().slice(0, 10)),
  });
  const [branchId, setBranchId] = useState<number | undefined>();
  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [batchId, setBatchId] = useState<number | undefined>();
  const [sectionId, setSectionId] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [printing, setPrinting] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['tenant-attendance-settings'],
    queryFn: async () =>
      (await tenantClient.get<{ data: { branches: Array<{ id: number; code: string; name: string }> } }>('/tenant/attendance/settings')).data.data,
  });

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
      (await tenantClient.get<{ data: Array<{ id: number; name: string; program_id?: number; batch_id?: number }> }>('/tenant/academics/sections')).data.data,
  });

  const membersQuery = useQuery({
    queryKey: ['tenant-id-cards-members', audience, branchId, sessionId, programId, batchId, sectionId],
    queryFn: async () =>
      (
        await tenantClient.get<{ data: IdCardMember[] }>('/tenant/id-cards/members', {
          params: {
            type: audience,
            ...(branchId ? { branch_id: branchId } : {}),
            ...(audience === 'students' && sessionId ? { academic_session_id: sessionId } : {}),
            ...(audience === 'students' && programId ? { program_id: programId } : {}),
            ...(audience === 'students' && batchId ? { batch_id: batchId } : {}),
            ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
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
      if (programId && s.program_id && s.program_id !== programId) return false;
      if (batchId && s.batch_id && s.batch_id !== batchId) return false;
      return true;
    });
  }, [sectionsQuery.data, programId, batchId]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = membersQuery.data || [];
    if (!q) return list;
    return list.filter(
      (m) => m.full_name_en.toLowerCase().includes(q) || (m.member_code || '').toLowerCase().includes(q),
    );
  }, [membersQuery.data, search]);

  const handlePrint = async (ids?: number[]) => {
    const targetIds = ids && ids.length > 0 ? ids : selectedIds;
    if (!targetIds.length && !filteredMembers.length) {
      notify.error('No Members', 'Select at least one member to print ID cards.');
      return;
    }
    try {
      setPrinting(true);
      const res = await tenantClient.get<{ url: string }>('/tenant/id-cards/pdf-url', {
        params: {
          type: audience,
          layout,
          ...(validUntil.bs ? { valid_until: `${validUntil.bs} BS` } : {}),
          ...(targetIds.length > 0 ? { ids: targetIds.join(',') } : {}),
          ...(branchId ? { branch_id: branchId } : {}),
          ...(audience === 'students' && sessionId ? { academic_session_id: sessionId } : {}),
          ...(audience === 'students' && programId ? { program_id: programId } : {}),
          ...(audience === 'students' && batchId ? { batch_id: batchId } : {}),
          ...(audience === 'students' && sectionId ? { section_id: sectionId } : {}),
        },
      });
      if (res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      notify.error('PDF Error', err?.response?.data?.message || 'Could not generate ID Card PDF.');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0F172A' }}>
              ID Cards Generator (mPDF)
            </Typography.Title>
            <Typography.Text type="secondary">
              Generate CR80 (58×86mm) or A4 Grid printable ID cards with QR code for Students, Instructors, and Staff.
            </Typography.Text>
          </div>
          <Space wrap>
            <Segmented
              value={layout}
              onChange={(v) => setLayout(v as 'card' | 'a4_grid')}
              options={[
                { label: 'A4 Sheet (Grid)', value: 'a4_grid' },
                { label: 'CR80 Card (58×86mm)', value: 'card' },
              ]}
            />
            <Button
              type="primary"
              icon={<PrinterOutlined />}
              loading={printing}
              disabled={!filteredMembers.length}
              onClick={() => handlePrint()}
            >
              {selectedIds.length > 0 ? `Print Selected (${selectedIds.length})` : 'Print All Filtered'}
            </Button>
          </Space>
        </div>

        <AnimatedCard>
          <Tabs
            activeKey={audience}
            onChange={(k) => {
              setAudience(k as 'students' | 'teachers' | 'staff');
              setSelectedIds([]);
            }}
            items={[
              { key: 'students', label: <span><UserOutlined /> Students</span> },
              { key: 'teachers', label: <span><TeamOutlined /> Instructors</span> },
              { key: 'staff', label: <span><IdcardOutlined /> Non-Teaching Staff</span> },
            ]}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 16 }}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
              placeholder="Search name or ID code..."
              style={{ width: 220 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              allowClear
              placeholder="All Branches"
              style={{ width: 170 }}
              value={branchId}
              onChange={setBranchId}
              options={(settingsQuery.data?.branches || []).map((b) => ({ value: b.id, label: `${b.code} — ${b.name}` }))}
            />
            {audience === 'students' && (
              <>
                <Select
                  allowClear
                  placeholder="All Sessions"
                  style={{ width: 165 }}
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
                  placeholder="All Programs"
                  style={{ width: 200 }}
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
                  style={{ width: 160 }}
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
                  style={{ width: 165 }}
                  value={sectionId}
                  onChange={setSectionId}
                  options={filteredSections.map((s) => ({ value: s.id, label: s.name }))}
                />
              </>
            )}
            <div>
              <div style={{ fontSize: 11, color: '#64748B', marginBottom: 2 }}>Valid Until (Optional)</div>
              <DualDatePicker value={validUntil} onChange={setValidUntil} />
            </div>
          </div>

          <Table
            rowKey="member_id"
            loading={membersQuery.isLoading}
            dataSource={filteredMembers}
            bordered
            size="middle"
            rowSelection={{
              selectedRowKeys: selectedIds,
              onChange: (keys) => setSelectedIds(keys as number[]),
            }}
            pagination={{ pageSize: 20, showSizeChanger: true }}
            scroll={{ x: 860 }}
            columns={[
              {
                title: 'Member',
                key: 'member',
                render: (_: unknown, m: IdCardMember) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar style={{ backgroundColor: '#163B8C' }}>
                      {(m.full_name_en || '?').charAt(0).toUpperCase()}
                    </Avatar>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{m.full_name_en}</div>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        <code>{m.member_code || '—'}</code> • {m.subtitle}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                title: 'DOB (BS) / Blood',
                key: 'dob',
                width: 155,
                render: (_: unknown, m: IdCardMember) => (
                  <div style={{ fontSize: 12.5 }}>
                    <span>{m.dob_bs || '—'}</span>{' '}
                    {m.blood_group && <Tag color="red">{m.blood_group}</Tag>}
                  </div>
                ),
              },
              { title: 'Contact', dataIndex: 'phone', width: 130, render: (v: string) => v || '—' },
              { title: 'Address', dataIndex: 'address', render: (v: string) => v || '—' },
              {
                title: 'Action',
                key: 'action',
                width: 120,
                render: (_: unknown, m: IdCardMember) => (
                  <Button size="small" type="primary" ghost icon={<PrinterOutlined />} onClick={() => handlePrint([m.member_id])}>
                    Print ID
                  </Button>
                ),
              },
            ]}
          />
        </AnimatedCard>
      </div>
    </AnimatedPage>
  );
};
