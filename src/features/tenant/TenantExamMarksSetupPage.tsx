import React, { useEffect, useState } from 'react';
import { ArrowRightOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Empty, Select, Space, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage } from '../../widgets';
import { ExamSubjectsSetupPanel } from './ExamSubjectsSetupPanel';

export const TenantExamMarksSetupPage: React.FC = () => {
  const navigate = useNavigate();

  const [sessionId, setSessionId] = useState<number | undefined>();
  const [programId, setProgramId] = useState<number | undefined>();
  const [offeringId, setOfferingId] = useState<number | undefined>();

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const offeringsQuery = useQuery({
    queryKey: ['tenant-exam-offerings'],
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/exams/offerings')).data.data,
  });

  const allOfferings = offeringsQuery.data || [];

  const offerings = allOfferings.filter((o: any) => {
    if (sessionId && Number(o.academic_session_id) !== Number(sessionId)) return false;
    if (programId && Number(o.program_id) !== Number(programId)) return false;
    return true;
  });

  const handleSelectOffering = (id: number | undefined) => {
    setOfferingId(id);
    if (!id) return;
    const picked = allOfferings.find((o: any) => o.id === id);
    if (picked) {
      setSessionId(picked.academic_session_id ? Number(picked.academic_session_id) : undefined);
      setProgramId(picked.program_id ? Number(picked.program_id) : undefined);
    }
  };

  useEffect(() => {
    if (offerings.length > 0 && !offerings.some((o: any) => o.id === offeringId)) {
      const first = offerings[0];
      setOfferingId(first.id);
      if (!sessionId && first.academic_session_id) {
        setSessionId(Number(first.academic_session_id));
      }
      if (!programId && first.program_id) {
        setProgramId(Number(first.program_id));
      }
    } else if (offerings.length === 0) {
      setOfferingId(undefined);
    }
  }, [offerings, offeringId, sessionId, programId]);

  const setupQuery = useQuery({
    queryKey: ['tenant-exam-offering-setup', offeringId],
    enabled: Boolean(offeringId),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/exams/offerings/${offeringId}/setup`)).data.data,
  });

  const sessions = sessionsQuery.data || [];
  const programs = programsQuery.data || [];

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <Typography.Title level={4} style={{ margin: 0, color: '#021D6E' }}>
            Marks Setup (Subjects, Credits &amp; Result Order)
          </Typography.Title>
          <Typography.Text type="secondary">
            Configure Theory/Practical Full &amp; Pass marks, Credit Hours, Optional Subject Students, and Result Sheet Display Order per Exam Offering.
          </Typography.Text>
        </div>
        <Button type="primary" ghost icon={<ArrowRightOutlined />} onClick={() => navigate('/app/module/exam-marks')}>
          Go to Marks Entry
        </Button>
      </div>

      <AnimatedCard style={{ marginBottom: 16 }}>
        <Space wrap size={12}>
          <Select
            allowClear
            style={{ width: 210 }}
            placeholder="All Academic Years"
            value={sessionId}
            onChange={setSessionId}
            options={sessions.map((s: any) => ({ value: s.id, label: `${s.name}${s.is_current ? ' (Current)' : ''}` }))}
          />
          <Select
            allowClear
            style={{ width: 280 }}
            placeholder="All Programs / Courses"
            value={programId}
            onChange={setProgramId}
            options={programs.map((p: any) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
          />
          <Select
            style={{ width: 340 }}
            placeholder="Select Exam Offering"
            value={offeringId}
            onChange={handleSelectOffering}
            options={allOfferings.map((o: any) => ({
              value: o.id,
              label: `${o.exam_name} — ${o.program_code}${o.semester_name ? ` (${o.semester_name})` : ''}${o.session_name ? ` [${o.session_name}]` : ''}`,
            }))}
          />
        </Space>
      </AnimatedCard>

      <AnimatedCard title="Subject Marks, Credit Hours & Result Sheet Order">
        {!offeringId ? (
          <Empty description="Select or configure an Exam Offering under 'Exam Offerings & Dates' first." />
        ) : (
          <ExamSubjectsSetupPanel
            offeringId={offeringId}
            setupData={setupQuery.data}
            loading={setupQuery.isLoading}
            saveButtonLabel="Save Marks & Order"
          />
        )}
      </AnimatedCard>
    </AnimatedPage>
  );
};
