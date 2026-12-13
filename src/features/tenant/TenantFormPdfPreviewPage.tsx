import React from 'react';
import { CloseOutlined, FilePdfOutlined, PrinterOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Space, Spin, Tag, Typography } from 'antd';
import { useParams, useSearchParams } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';

const CATEGORY_TITLES: Record<string, { en: string; np: string }> = {
  student: { en: 'STUDENT ADMISSION & PROFILE FORM', np: 'विद्यार्थी भर्ना तथा व्यक्तिगत विवरण फारम' },
  instructor: { en: 'INSTRUCTOR / FACULTY PROFILE FORM', np: 'प्रशिक्षक / शिक्षक व्यक्तिगत विवरण फारम' },
  staff: { en: 'NON-TEACHING STAFF PROFILE FORM', np: 'कर्मचारी व्यक्तिगत विवरण फारम' },
};

const SAMPLE_PLACEHOLDER: Record<string, string> = {
  short_text: 'Enter text here...',
  long_text: 'Enter detailed description...',
  integer: 'e.g. 10',
  decimal: 'e.g. 3.75',
  phone: 'e.g. +977-98XXXXXXXX',
  email: 'e.g. name@institute.edu.np',
  date: 'YYYY-MM-DD (BS / AD)',
  datetime: 'YYYY-MM-DD HH:mm',
  url: 'https://example.com',
  free_text_address: 'e.g. Ward 10, New Baneshwor, Kathmandu',
  nepal_address: 'Province / District / Municipality / Ward / Tole',
  file: 'Attach document (PDF / JPG / PNG)',
  image: 'Attach passport-size photo',
};

export const TenantFormPdfPreviewPage: React.FC = () => {
  const { category = 'student' } = useParams<{ category: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get('mode') === 'draft' ? 'draft' : 'active';

  const formQuery = useQuery({
    queryKey: ['tenant-form-pdf', category],
    queryFn: async () => (await tenantClient.get(`/tenant/forms/${category}`)).data,
  });

  const settingsQuery = useQuery({
    queryKey: ['tenant-settings-pdf'],
    queryFn: async () => (await tenantClient.get('/tenant/settings')).data?.data,
  });

  if (formQuery.isLoading || settingsQuery.isLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#E2E8F0' }}>
        <Spin size="large" tip="Preparing PDF Form Preview..." />
      </div>
    );
  }

  const formData = formQuery.data;
  const inst = settingsQuery.data || {};
  const version = mode === 'draft' && formData?.draft_version ? formData.draft_version : formData?.active_version;
  const sections: any[] = version?.sections || [];
  const allActiveFields: any[] = (version?.fields || []).filter((f: any) => f.status === 'active');
  const documentFields = allActiveFields.filter((f: any) => ['file', 'image'].includes(f.field_type));
  const fields = allActiveFields.filter((f: any) => !['file', 'image'].includes(f.field_type));
  const ungroupedFields = fields.filter((f: any) => !f.section_id);
  const titleObj = CATEGORY_TITLES[category] || { en: `${category.toUpperCase()} PROFILE FORM`, np: '' };

  const renderFieldBox = (f: any) => {
    const ph = f.placeholder || SAMPLE_PLACEHOLDER[f.field_type] || 'Enter value...';
    const isWide = ['long_text', 'free_text_address', 'nepal_address', 'repeatable_group'].includes(f.field_type);

    return (
      <div
        key={f.id}
        style={{
          gridColumn: isWide ? '1 / -1' : undefined,
          border: '1px solid #CBD5E1',
          borderRadius: 6,
          padding: '8px 10px',
          background: '#FFFFFF',
          breakInside: 'avoid',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#0F172A' }}>
            {f.label_en}
            {f.label_np ? <span style={{ fontWeight: 400, color: '#475569', marginLeft: 6 }}>({f.label_np})</span> : null}
            {Boolean(f.is_required) && <span style={{ color: '#DC2626', marginLeft: 4 }}>*</span>}
          </div>
          <span style={{ fontSize: 10, color: '#94A3B8', textTransform: 'uppercase' }}>{f.field_type.replace('_', ' ')}</span>
        </div>

        {['single_select', 'multi_select', 'radio', 'checkbox'].includes(f.field_type) ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 2 }}>
            {(f.options && f.options.length > 0 ? f.options : [{ option_code: 'yes', label_en: ph }]).map((o: any) => (
              <span key={o.option_code} style={{ fontSize: 11.5, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: 11,
                    height: 11,
                    border: '1.5px solid #475569',
                    borderRadius: f.field_type === 'radio' ? '50%' : 2,
                  }}
                />
                {o.label_en} {o.label_np ? `(${o.label_np})` : ''}
              </span>
            ))}
          </div>
        ) : f.field_type === 'nepal_address' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 4 }}>
            {['Province', 'District', 'Municipality', 'Ward / Tole'].map((sub) => (
              <div key={sub}>
                <div style={{ height: 24, borderBottom: '1px dashed #94A3B8' }} />
                <div style={{ fontSize: 10, color: '#64748B', paddingTop: 2 }}>{sub}</div>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              minHeight: ['long_text', 'free_text_address'].includes(f.field_type) ? 52 : 30,
              borderBottom: '1px dashed #94A3B8',
            }}
          />
        )}

        {(f.help_en || f.help_np) && (
          <div style={{ fontSize: 10, color: '#64748B', marginTop: 3 }}>
            {f.help_en} {f.help_np ? `• ${f.help_np}` : ''}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: '#E2E8F0', padding: '20px 16px 48px' }}>
      <style>{`
        @media print {
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .pdf-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            padding: 12mm !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {/* Floating Print/PDF Bar */}
      <div
        className="no-print"
        style={{
          maxWidth: 860,
          margin: '0 auto 16px',
          background: '#0F172A',
          color: '#fff',
          borderRadius: 10,
          padding: '10px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
        }}
      >
        <Space>
          <FilePdfOutlined style={{ fontSize: 18, color: '#60A5FA' }} />
          <span style={{ fontWeight: 600 }}>PDF Form Preview</span>
          <Tag color={version?.status === 'draft' ? 'gold' : 'green'}>
            v{version?.version_number || 1} ({version?.status || 'published'})
          </Tag>
        </Space>
        <Space>
          {formData?.draft_version && (
            <Button
              size="small"
              onClick={() => setSearchParams({ mode: mode === 'draft' ? 'active' : 'draft' })}
            >
              Switch to {mode === 'draft' ? 'Published' : 'Draft'}
            </Button>
          )}
          <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
            Print / Save as PDF
          </Button>
          <Button icon={<CloseOutlined />} onClick={() => window.close()}>
            Close Tab
          </Button>
        </Space>
      </div>

      {/* A4 Sheet */}
      <div
        className="pdf-sheet"
        style={{
          maxWidth: 860,
          margin: '0 auto',
          background: '#FFFFFF',
          borderRadius: 4,
          padding: '32px 36px',
          boxShadow: '0 10px 35px rgba(15, 23, 42, 0.16)',
          color: '#0F172A',
        }}
      >
        {/* Letterhead: Left Logo | Center Institution Details | Right Photo Box */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '84px 1fr 84px',
            alignItems: 'center',
            borderBottom: '2px solid #032DA1',
            paddingBottom: 14,
            marginBottom: 18,
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            {inst.logo_url ? (
              <img
                src={inst.logo_url}
                alt="Institution Logo"
                style={{ width: 68, height: 68, objectFit: 'contain', borderRadius: 8, border: '1px solid #E2E8F0', padding: 4 }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 10,
                  background: '#032DA1',
                  color: '#FFFFFF',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                {(inst.name || 'BB').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'BB'}
              </div>
            )}
          </div>

          <div style={{ textAlign: 'center' }}>
            <Typography.Title level={4} style={{ margin: 0, color: '#032DA1', letterSpacing: 0.3 }}>
              {inst.name || 'BBLearn+ Institution'}
            </Typography.Title>
            {inst.name_np && <div style={{ fontSize: 13, color: '#334155', fontWeight: 500 }}>{inst.name_np}</div>}
            {inst.tagline && <div style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic' }}>{inst.tagline}</div>}
            {[
              inst.address_line,
              inst.ward_number ? `Ward ${inst.ward_number}` : null,
              inst.municipality_name,
              inst.district_name,
            ]
              .filter(Boolean)
              .join(', ') && (
              <div style={{ fontSize: 11.5, color: '#334155', marginTop: 2 }}>
                {[
                  inst.address_line,
                  inst.ward_number ? `Ward ${inst.ward_number}` : null,
                  inst.municipality_name,
                  inst.district_name,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </div>
            )}
            {[inst.phone ? `Tel: ${inst.phone}` : null, inst.email, inst.website].filter(Boolean).length > 0 && (
              <div style={{ fontSize: 11.5, color: '#475569', marginTop: 1 }}>
                {[inst.phone ? `Tel: ${inst.phone}` : null, inst.email, inst.website].filter(Boolean).join(' • ')}
              </div>
            )}
            {(() => {
              const regParts = [
                inst.pan_number ? `PAN: ${inst.pan_number}` : null,
                inst.registration_number ? `Reg No: ${inst.registration_number}` : null,
                inst.estd_date_bs ? `Estd: ${inst.estd_date_bs} BS` : inst.estd_date_ad ? `Estd: ${inst.estd_date_ad}` : null,
                ...((inst.extra_details || [])
                  .filter((d: any) => d?.label && d?.value && d?.show_in_header !== false)
                  .map((d: any) => `${d.label}: ${d.value}`)),
              ].filter(Boolean);
              return regParts.length > 0 ? (
                <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{regParts.join(' | ')}</div>
              ) : null;
            })()}
          </div>

          <div
            style={{
              width: 82,
              height: 94,
              border: '1px dashed #64748B',
              borderRadius: 4,
              display: 'grid',
              placeItems: 'center',
              fontSize: 10.5,
              color: '#64748B',
              textAlign: 'center',
              padding: 6,
              flexShrink: 0,
            }}
          >
            Affix Recent Passport Photo
          </div>
        </div>

        {/* Form Title Banner */}
        <div
          style={{
            background: '#F1F5F9',
            borderLeft: '4px solid #032DA1',
            padding: '10px 14px',
            marginBottom: 20,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>{titleObj.en}</div>
            {titleObj.np && <div style={{ fontSize: 12.5, color: '#475569' }}>{titleObj.np}</div>}
          </div>
          <div style={{ fontSize: 11, color: '#475569', textAlign: 'right' }}>
            <div>Schema v{version?.version_number || 1}</div>
            <div>Fields marked * are mandatory</div>
          </div>
        </div>

        {/* Grouped Sections */}
        {sections.map((sec) => {
          const secFields = fields.filter((f: any) => f.section_id === sec.id);
          if (secFields.length === 0) return null;

          return (
            <div key={sec.id} style={{ marginBottom: 20, breakInside: 'avoid' }}>
              <div
                style={{
                  background: '#032DA1',
                  color: '#FFFFFF',
                  padding: '6px 12px',
                  borderRadius: '6px 6px 0 0',
                  fontSize: 12.5,
                  fontWeight: 600,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>
                  {sec.name} {sec.name_np ? `(${sec.name_np})` : ''}
                </span>
                <span style={{ opacity: 0.8, fontSize: 11 }}>{secFields.length} fields</span>
              </div>
              <div
                style={{
                  border: '1px solid #CBD5E1',
                  borderTop: 'none',
                  borderRadius: '0 0 6px 6px',
                  padding: 12,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 10,
                  background: '#F8FAFC',
                }}
              >
                {secFields.map(renderFieldBox)}
              </div>
            </div>
          );
        })}

        {ungroupedFields.length > 0 && (
          <div style={{ marginBottom: 20, breakInside: 'avoid' }}>
            <div
              style={{
                background: '#475569',
                color: '#FFFFFF',
                padding: '6px 12px',
                borderRadius: '6px 6px 0 0',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              Additional Information (अन्य विवरण)
            </div>
            <div
              style={{
                border: '1px solid #CBD5E1',
                borderTop: 'none',
                borderRadius: '0 0 6px 6px',
                padding: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 10,
                background: '#F8FAFC',
              }}
            >
              {ungroupedFields.map(renderFieldBox)}
            </div>
          </div>
        )}

        {/* Document Attachments Checklist */}
        {documentFields.length > 0 && (
          <div style={{ marginBottom: 20, breakInside: 'avoid' }}>
            <div
              style={{
                background: '#0F172A',
                color: '#FFFFFF',
                padding: '6px 12px',
                borderRadius: '6px 6px 0 0',
                fontSize: 12.5,
                fontWeight: 600,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>Document Attachments Checklist (संलग्न कागजातहरूको सूची)</span>
              <span style={{ opacity: 0.8, fontSize: 11 }}>{documentFields.length} documents</span>
            </div>
            <div
              style={{
                border: '1px solid #CBD5E1',
                borderTop: 'none',
                borderRadius: '0 0 6px 6px',
                padding: 12,
                background: '#F8FAFC',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 8,
              }}
            >
              {documentFields.map((doc: any, idx: number) => (
                <div
                  key={doc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: 6,
                    padding: '6px 10px',
                    fontSize: 12,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: 13,
                      height: 13,
                      border: '1.5px solid #334155',
                      borderRadius: 2,
                      flexShrink: 0,
                    }}
                  />
                  <span>
                    <strong>{idx + 1}.</strong> {doc.label_en}
                    {doc.label_np ? <span style={{ color: '#475569', marginLeft: 4 }}>({doc.label_np})</span> : null}
                    {Boolean(doc.is_required) && <span style={{ color: '#DC2626', marginLeft: 4 }}>*</span>}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Declaration & Signatures */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 12,
            borderTop: '1px solid #CBD5E1',
            breakInside: 'avoid',
          }}
        >
          <div style={{ fontSize: 11, color: '#475569', marginBottom: 8 }}>
            <strong>Declaration:</strong> I hereby declare that all information and attached documents submitted above are true and accurate to the best of my knowledge.
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 24,
              fontSize: 11.5,
              color: '#334155',
            }}
          >
            <div>
              <div style={{ height: 54 }} />
              <div style={{ paddingTop: 6, borderTop: '1px dashed #64748B', textAlign: 'center', fontWeight: 500 }}>
                Applicant Signature & Date
              </div>
            </div>
            <div>
              <div style={{ height: 54 }} />
              <div style={{ paddingTop: 6, borderTop: '1px dashed #64748B', textAlign: 'center', fontWeight: 500 }}>
                Verified By (Admission Officer)
              </div>
            </div>
            <div>
              <div style={{ height: 54 }} />
              <div style={{ paddingTop: 6, borderTop: '1px dashed #64748B', textAlign: 'center', fontWeight: 500 }}>
                Authorized Seal & Signature
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
