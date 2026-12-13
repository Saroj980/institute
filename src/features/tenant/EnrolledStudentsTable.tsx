import React from 'react';
import { Button, Empty, Table, Tag, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';

interface Props {
  students: any[];
  rowKey?: string;
  emptyText?: string;
  onBeforeNavigate?: () => void;
  showSemester?: boolean;
  showIntake?: boolean;
  showBatch?: boolean;
}

export const EnrolledStudentsTable: React.FC<Props> = ({
  students,
  rowKey = 'id',
  emptyText = 'No enrolled students yet.',
  onBeforeNavigate,
  showSemester = true,
  showIntake = true,
  showBatch = true,
}) => {
  const navigate = useNavigate();

  return (
    <Table
      rowKey={rowKey}
      size="small"
      pagination={students.length > 10 ? { pageSize: 10 } : false}
      dataSource={students}
      locale={{ emptyText: <Empty description={emptyText} /> }}
      columns={[
        {
          title: 'Roll',
          dataIndex: 'roll_number',
          width: 72,
          render: (r: string) => <code>{r || '—'}</code>,
        },
        {
          title: 'Student / IDs',
          render: (_: any, st: any) => (
            <div>
              <Button
                type="link"
                style={{ padding: 0, height: 'auto', fontWeight: 600 }}
                onClick={() => {
                  onBeforeNavigate?.();
                  navigate(`/app/module/students/${st.person_id}`);
                }}
              >
                {st.full_name_en}
              </Button>
              <div style={{ fontSize: 12, color: '#64748B' }}>
                <code>{st.student_number}</code>
                {st.iemis_id ? ` • IEMIS: ${st.iemis_id}` : ''}
              </div>
            </div>
          ),
        },
        {
          title: 'Contact No.',
          render: (_: any, st: any) => (
            <div>
              <div>{st.primary_phone || '—'}</div>
              {st.primary_email && (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {st.primary_email}
                </Typography.Text>
              )}
            </div>
          ),
        },
        {
          title: 'Guardian',
          render: (_: any, st: any) =>
            st.guardian_name ? (
              <div>
                <div style={{ fontWeight: 500 }}>
                  {st.guardian_name}{' '}
                  {st.guardian_relation ? <Tag style={{ fontSize: 11 }}>{st.guardian_relation}</Tag> : null}
                </div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {st.guardian_phone || '—'}
                </Typography.Text>
              </div>
            ) : (
              '—'
            ),
        },
        ...(showSemester
          ? [
              {
                title: 'Semester / Intake',
                render: (_: any, st: any) => (
                  <div>
                    <div>{st.semester_name || '—'}</div>
                    {showIntake && st.intake_name ? (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {st.intake_name}
                      </Typography.Text>
                    ) : null}
                  </div>
                ),
              },
            ]
          : []),
        ...(showBatch
          ? [
              {
                title: 'Batch / Shift',
                render: (_: any, st: any) =>
                  st.batch_name || st.section_name
                    ? `${st.batch_name || '—'}${st.section_name ? ` • ${st.section_name}` : ''}`
                    : <Tag>Direct</Tag>,
              },
            ]
          : []),
      ]}
    />
  );
};
