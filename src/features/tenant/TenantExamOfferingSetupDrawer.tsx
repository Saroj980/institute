import React from 'react';
import { ArrowRightOutlined, TeamOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Drawer, Table, Tabs, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { StatusBadge, notify } from '../../widgets';
import { ExamSubjectsSetupPanel } from './ExamSubjectsSetupPanel';

interface Props {
  offering: any | null;
  open: boolean;
  onClose: () => void;
}

export const TenantExamOfferingSetupDrawer: React.FC<Props> = ({ offering, open, onClose }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const setupQuery = useQuery({
    queryKey: ['tenant-exam-offering-setup', offering?.id],
    enabled: Boolean(open && offering?.id),
    queryFn: async () => (await tenantClient.get<{ data: any }>(`/tenant/exams/offerings/${offering.id}/setup`)).data.data,
  });

  const generateCandidatesMutation = useMutation({
    mutationFn: async () =>
      (await tenantClient.post(`/tenant/exams/offerings/${offering.id}/candidates/generate`)).data,
    onSuccess: async (res) => {
      notify.fromApiResponse(res);
      await queryClient.invalidateQueries({ queryKey: ['tenant-exam-offering-setup', offering?.id] });
    },
    onError: (err: any) => notify.error('Candidate Error', err?.response?.data?.message || 'Unable to generate candidates'),
  });

  const candidates = setupQuery.data?.candidates || [];
  const subjectCount = (setupQuery.data?.exam_subjects || []).length;

  return (
    <Drawer
      title={offering ? `${offering.exam_name} — ${offering.program_name} (Marks & Order Setup)` : 'Subjects & Marks Setup'}
      open={open}
      onClose={onClose}
      width={1100}
      extra={
        <Button
          type="primary"
          ghost
          icon={<ArrowRightOutlined />}
          onClick={() => {
            onClose();
            navigate('/app/module/exam-marks');
          }}
        >
          Go to Marks Entry
        </Button>
      }
    >
      <Tabs
        items={[
          {
            key: 'subjects',
            label: `Subjects, Marks, Credits & Result Order (${subjectCount})`,
            children: offering?.id ? (
              <ExamSubjectsSetupPanel
                offeringId={offering.id}
                setupData={setupQuery.data}
                loading={setupQuery.isLoading}
                saveButtonLabel="Save Subjects, Marks & Order"
              />
            ) : null,
          },
          {
            key: 'candidates',
            label: (
              <span>
                <TeamOutlined /> Candidates ({candidates.length})
              </span>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography.Text type="secondary">
                    Generate exam candidates &amp; roll numbers from active student enrollments for this Program &amp; Batches.
                  </Typography.Text>
                  <Button
                    type="primary"
                    icon={<TeamOutlined />}
                    loading={generateCandidatesMutation.isPending}
                    onClick={() => generateCandidatesMutation.mutate()}
                  >
                    Generate Eligible Candidates
                  </Button>
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  dataSource={candidates}
                  pagination={{ pageSize: 15 }}
                  columns={[
                    { title: 'Roll No.', dataIndex: 'roll_number', render: (r: string) => <code>{r}</code> },
                    { title: 'Student Name', dataIndex: 'full_name_en', render: (n: string) => <strong>{n}</strong> },
                    { title: 'Student ID', dataIndex: 'student_number' },
                    { title: 'Eligibility', dataIndex: 'eligibility_status', render: (st: string) => <StatusBadge status={st} /> },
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
