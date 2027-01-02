import React, { useEffect, useState } from 'react';
import { ArrowLeftOutlined, ArrowRightOutlined, CheckCircleOutlined, SaveOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Form,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Steps,
  Switch,
  Tag,
  Typography,
} from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { tenantClient } from '../../shared/api/tenantClient';
import { AnimatedCard, AnimatedPage, DualDatePicker, formatBsCompact, notify } from '../../widgets';

interface Props {
  category: 'student' | 'instructor' | 'staff';
  isAdmission?: boolean;
}

const TITLES: Record<'student' | 'instructor' | 'staff', { title: string; backPath: string }> = {
  student: { title: 'Register New Student', backPath: '/app/module/students' },
  instructor: { title: 'Register New Instructor / Teacher', backPath: '/app/module/instructors' },
  staff: { title: 'Register New Non-Teaching Staff', backPath: '/app/module/staff' },
};

export const TenantPersonCreatePage: React.FC<Props> = ({ category, isAdmission = false }) => {
  const navigate = useNavigate();
  const { personId } = useParams<{ personId?: string }>();
  const isEdit = Boolean(personId);
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [provinceId, setProvinceId] = useState<number | undefined>();
  const [districtId, setDistrictId] = useState<number | undefined>();
  const [selectedProgramId, setSelectedProgramId] = useState<number | undefined>();
  const [selectedIntakeId, setSelectedIntakeId] = useState<number | undefined>();
  const [selectedBatchId, setSelectedBatchId] = useState<number | undefined>();
  const [currentStep, setCurrentStep] = useState(0);

  const meta = isEdit
    ? {
        title: `Edit ${category === 'student' ? 'Student' : category === 'instructor' ? 'Instructor' : 'Staff'} Profile`,
        backPath:
          category === 'student' && personId
            ? `/app/module/students/${personId}`
            : category === 'instructor' && personId
              ? `/app/module/instructors/${personId}`
              : TITLES[category].backPath,
      }
    : isAdmission
      ? { title: 'New Admission Application (Student Form)', backPath: '/app/module/admissions' }
      : TITLES[category];

  const existingPersonQuery = useQuery({
    queryKey: ['tenant-person-edit', category, personId],
    enabled: isEdit,
    queryFn: async () => {
      const endpoint = category === 'student' ? `/tenant/persons/${personId}/student-360` : `/tenant/persons/${personId}`;
      return (await tenantClient.get<{ data: any }>(endpoint)).data.data;
    },
  });

  const sessionsQuery = useQuery({
    queryKey: ['tenant-academic-sessions'],
    enabled: category === 'student' || isAdmission,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sessions')).data.data,
  });

  const intakesQuery = useQuery({
    queryKey: ['tenant-intakes'],
    enabled: category === 'student' || isAdmission,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/intakes')).data.data,
  });

  const programsQuery = useQuery({
    queryKey: ['tenant-programs'],
    enabled: category === 'student' || isAdmission,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/programs')).data.data,
  });

  const sectionsQuery = useQuery({
    queryKey: ['tenant-class-sections'],
    enabled: category === 'student' || isAdmission,
    queryFn: async () => (await tenantClient.get<{ data: any[] }>('/tenant/academics/sections')).data.data,
  });

  const formSchemaQuery = useQuery({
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

  const createMutation = useMutation({
    mutationFn: async (vals: any) => {
      const fMap = vals.fields || {};
      const fullNameEn = String(fMap.full_name_en || vals.full_name_en || '').trim();
      const parts = fullNameEn ? fullNameEn.split(/\s+/) : [];
      const firstName = parts[0] || 'Unknown';
      const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '-';

      const dobRaw = fMap.dob || fMap.dob_ad || fMap.date_of_birth;
      const dobAd =
        dobRaw && typeof dobRaw === 'object' && 'ad' in dobRaw
          ? dobRaw.ad || null
          : dobRaw && typeof dobRaw.format === 'function'
            ? dobRaw.format('YYYY-MM-DD')
            : typeof dobRaw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dobRaw)
              ? dobRaw.slice(0, 10)
              : null;
      const dobBs =
        dobRaw && typeof dobRaw === 'object' && 'bs' in dobRaw
          ? dobRaw.bs || (dobAd ? formatBsCompact(dobAd) : null)
          : dobAd
            ? formatBsCompact(dobAd)
            : null;

      const knownSystemKeys = new Set([
        'full_name_en',
        'full_name_np',
        'dob',
        'dob_ad',
        'date_of_birth',
        'gender',
        'mobile_number',
        'email',
        'iemis_number',
        'citizenship_number',
        'guardian_name',
        'guardian_mobile',
        'guardian_relation',
      ]);

      const dynamicFields: Record<string, any> = {};
      Object.entries(fMap).forEach(([k, v]) => {
        if (!knownSystemKeys.has(k) && v !== undefined) {
          if (v && typeof v === 'object' && 'ad' in (v as any)) {
            dynamicFields[k] = (v as any).ad;
          } else {
            dynamicFields[k] = v && typeof (v as any).format === 'function' ? (v as any).format('YYYY-MM-DD') : v;
          }
        }
      });

      if (isAdmission) {
        const admissionPayload = {
          branch_id: vals.branch_id,
          program_id: vals.program_id,
          academic_session_id: vals.academic_session_id || null,
          intake_id: vals.intake_id || null,
          batch_id: vals.batch_id || null,
          section_id: vals.section_id || null,
          auto_approve: vals.auto_approve ?? true,
          applicant_first_name: firstName,
          applicant_last_name: lastName,
          applicant_name_np: fMap.full_name_np || null,
          phone: fMap.mobile_number || '',
          email: fMap.email || null,
          gender: fMap.gender || null,
          dob_ad: dobAd,
          dob_bs: dobBs,
          address_text: vals.address?.ward_number || null,
          iemis_id: fMap.iemis_number || null,
          see_symbol_number: fMap.see_symbol_number || null,
          guardian_name: fMap.guardian_name || null,
          guardian_phone: fMap.guardian_mobile || null,
          guardian_relationship: 'guardian',
          applied_at_bs: formatBsCompact(new Date()),
          dynamic_fields: dynamicFields,
        };
        return (await tenantClient.post('/tenant/admissions', admissionPayload)).data;
      }

      const payload: any = {
        profile_category: category,
        branch_id: vals.branch_id,
        program_id: vals.program_id || null,
        academic_session_id: vals.academic_session_id || null,
        intake_id: vals.intake_id || null,
        batch_id: vals.batch_id || null,
        section_id: vals.section_id || null,
        roll_number: vals.roll_number || null,
        designation_type_id: vals.designation_type_id,
        department_type_id: vals.department_type_id,
        employment_type: vals.employment_type || fMap.employment_type || undefined,
        first_name: firstName,
        last_name: lastName,
        full_name_np: fMap.full_name_np || null,
        gender: fMap.gender || null,
        dob_ad: dobAd,
        dob_bs: dobBs,
        primary_phone: fMap.mobile_number || null,
        primary_email: fMap.email || null,
        iemis_id: fMap.iemis_number || null,
        citizenship_number: fMap.citizenship_number || null,
        address: vals.address || null,
        guardian:
          category === 'student' && fMap.guardian_name
            ? {
                full_name_en: fMap.guardian_name,
                phone: fMap.guardian_mobile || null,
                relationship: fMap.guardian_relation || 'guardian',
                portal_access_enabled: false,
              }
            : null,
        dynamic_fields: dynamicFields,
        form_version_id: formSchemaQuery.data?.active_version?.id,
      };

      if (isEdit && personId) {
        return (await tenantClient.put(`/tenant/persons/${personId}`, payload)).data;
      }

      return (await tenantClient.post('/tenant/persons', payload)).data;
    },
    onSuccess: (res) => {
      notify.fromApiResponse(res);
      queryClient.invalidateQueries({ queryKey: [isAdmission ? 'tenant-admissions' : 'tenant-persons'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-class-sections'] });
      queryClient.invalidateQueries({ queryKey: ['tenant-persons'] });
      if (personId) {
        queryClient.invalidateQueries({ queryKey: ['tenant-student-360', personId] });
        queryClient.invalidateQueries({ queryKey: ['tenant-instructor-360', personId] });
        queryClient.invalidateQueries({ queryKey: ['tenant-person-edit', category, personId] });
      }
      navigate(meta.backPath);
    },
    onError: (err: any) => notify.error(isEdit ? 'Update Failed' : 'Registration Failed', err?.response?.data?.message || 'Unable to save'),
  });

  useEffect(() => {
    const data = existingPersonQuery.data;
    const p = data?.person || (data?.id ? data : null);
    if (!isEdit || !p) return;
    const sp = p.student_profile;
    const ip = p.instructor_profile;
    const stf = p.staff_profile;
    const enroll = (data?.enrollments || [])[0];
    const addr = (p.addresses || [])[0];
    const dyn = p.dynamic_fields?.[category] || {};
    const primaryGuardian = (p.guardians || [])[0];

    if (addr?.province_id) setProvinceId(Number(addr.province_id));
    if (addr?.district_id) setDistrictId(Number(addr.district_id));
    if (enroll?.program_id) setSelectedProgramId(Number(enroll.program_id));
    if (enroll?.intake_id) setSelectedIntakeId(Number(enroll.intake_id));
    if (enroll?.batch_id) setSelectedBatchId(Number(enroll.batch_id));

    form.setFieldsValue({
      branch_id: p.branch_id || ip?.branch_id || stf?.branch_id || undefined,
      designation_type_id: ip?.designation_type_id || stf?.designation_type_id || undefined,
      department_type_id: ip?.department_type_id || stf?.department_type_id || undefined,
      employment_type: ip?.employment_type || stf?.employment_type || 'full_time',
      program_id: enroll?.program_id || undefined,
      academic_session_id: enroll?.academic_session_id || undefined,
      intake_id: enroll?.intake_id || undefined,
      batch_id: enroll?.batch_id || undefined,
      section_id: enroll?.section_id || undefined,
      roll_number: enroll?.roll_number || undefined,
      address: addr
        ? {
            address_type: addr.address_type || 'permanent',
            province_id: addr.province_id ? Number(addr.province_id) : undefined,
            district_id: addr.district_id ? Number(addr.district_id) : undefined,
            municipality_id: addr.municipality_id ? Number(addr.municipality_id) : undefined,
            ward_number: addr.ward_number || undefined,
            tole_street: addr.tole_street || undefined,
          }
        : undefined,
      fields: {
        ...dyn,
        full_name_en: p.full_name_en || '',
        full_name_np: p.full_name_np || '',
        gender: p.gender || undefined,
        dob: p.dob_ad || p.dob_bs ? { ad: p.dob_ad || undefined, bs: p.dob_bs || undefined } : undefined,
        dob_ad: p.dob_ad || p.dob_bs ? { ad: p.dob_ad || undefined, bs: p.dob_bs || undefined } : undefined,
        date_of_birth: p.dob_ad || p.dob_bs ? { ad: p.dob_ad || undefined, bs: p.dob_bs || undefined } : undefined,
        mobile_number: p.primary_phone || '',
        email: p.primary_email || '',
        employment_type: ip?.employment_type || stf?.employment_type || dyn.employment_type || undefined,
        iemis_number: sp?.iemis_id || '',
        citizenship_number: p.citizenship_number || '',
        guardian_name: primaryGuardian?.full_name_en || '',
        guardian_mobile: primaryGuardian?.phone || primaryGuardian?.primary_phone || '',
        guardian_relation: primaryGuardian?.relationship || 'guardian',
      },
    });
  }, [isEdit, existingPersonQuery.data, category, form]);

  const activeVersion = formSchemaQuery.data?.active_version;
  const sections: any[] = activeVersion?.sections || [];
  const fields: any[] = (activeVersion?.fields || []).filter(
    (f: any) =>
      f.status === 'active' &&
      !['file', 'image'].includes(f.field_type) &&
      !(category !== 'student' && f.field_key === 'employment_type')
  );
  const ungroupedFields = fields.filter((f: any) => !f.section_id);
  const designations = (typesQuery.data || []).filter((t: any) => t.category === 'designation' && t.is_active);
  const departments = (typesQuery.data || []).filter((t: any) => t.category === 'department' && t.is_active);

  const renderFieldInput = (f: any) => {
    const label = (
      <span>
        {f.label_en} {f.label_np ? <Typography.Text type="secondary">({f.label_np})</Typography.Text> : null}
      </span>
    );
    const isPhoneField = f.field_type === 'phone' || f.field_key === 'mobile_number' || f.field_key === 'guardian_mobile';
    const rules: any[] = [];
    if (f.is_required) {
      rules.push({ required: true, message: `${f.label_en} is required` });
    }
    if (isPhoneField) {
      rules.push({
        validator: (_: any, value: any) => {
          if (!value || !String(value).trim()) return Promise.resolve();
          const str = String(value).trim();
          const digits = str.replace(/\D/g, '');
          if (!/^[+\d\s\-()]+$/.test(str) || digits.length < 7 || digits.length > 15) {
            return Promise.reject(new Error('Enter a valid phone number (7–15 digits)'));
          }
          return Promise.resolve();
        },
      });
    }

    if (f.field_type === 'nepal_address') {
      return (
        <Col span={24} key={f.id}>
          <div style={{ fontWeight: 500, marginBottom: 8 }}>{label}</div>
          <Row gutter={12}>
            <Col xs={24} md={6}>
              <Form.Item name={['address', 'province_id']} label="Province">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Select Province"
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
                  placeholder="Select District"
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
                  placeholder="Select Municipality"
                  options={(municipalitiesQuery.data || []).map((m: any) => ({ value: m.id, label: m.name }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name={['address', 'ward_number']} label="Ward / Tole">
                <Input placeholder="e.g. Ward 05, Baneshwor" />
              </Form.Item>
            </Col>
          </Row>
        </Col>
      );
    }

    const isWide = ['long_text', 'free_text_address'].includes(f.field_type);

    return (
      <Col xs={24} md={isWide ? 24 : 12} key={f.id}>
        <Form.Item
          name={['fields', f.field_key]}
          label={label}
          rules={rules}
          valuePropName={f.field_type === 'checkbox' ? 'checked' : 'value'}
        >
          {['single_select', 'multi_select'].includes(f.field_type) ? (
            <Select
              mode={f.field_type === 'multi_select' ? 'multiple' : undefined}
              placeholder={f.placeholder || `Select ${f.label_en}`}
              options={(f.options || []).map((o: any) => ({
                value: o.option_code,
                label: o.label_np ? `${o.label_en} (${o.label_np})` : o.label_en,
              }))}
            />
          ) : f.field_type === 'radio' ? (
            <Radio.Group
              options={(f.options || []).map((o: any) => ({
                value: o.option_code,
                label: o.label_np ? `${o.label_en} (${o.label_np})` : o.label_en,
              }))}
            />
          ) : f.field_type === 'checkbox' ? (
            <Switch />
          ) : f.field_type === 'date' ? (
            <DualDatePicker />
          ) : f.field_type === 'long_text' ? (
            <Input.TextArea rows={3} placeholder={f.placeholder || `Enter ${f.label_en}`} />
          ) : (
            <Input placeholder={f.placeholder || `Enter ${f.label_en}`} />
          )}
        </Form.Item>
      </Col>
    );
  };

  const wizardSteps = [
    {
      key: 'assignment',
      title: category === 'student' || isAdmission ? 'Program, Batch & Shift' : 'Assignment',
      fieldNames:
        category === 'student' || isAdmission
          ? ['branch_id', 'program_id', 'batch_id', 'section_id']
          : ['branch_id', 'designation_type_id', 'department_type_id', 'employment_type'],
      cardTitle:
        category === 'student' || isAdmission
          ? 'Program, Batch & Shift Assignment'
          : 'Institution Assignment',
      content: (
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item name="branch_id" label="Branch">
              <Select
                placeholder="Select branch"
                options={(branchesQuery.data || []).map((b: any) => ({ value: b.id, label: b.name }))}
              />
            </Form.Item>
          </Col>
          {(category === 'student' || isAdmission) && (
            <>
              <Col xs={24} md={8}>
                <Form.Item name="academic_session_id" label="Academic Year">
                  <Select
                    allowClear
                    placeholder="Select Academic Year"
                    options={(sessionsQuery.data || []).map((s: any) => ({ value: s.id, label: s.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name="program_id"
                  label="Program / Course"
                  rules={isAdmission ? [{ required: true }] : undefined}
                >
                  <Select
                    allowClear={!isAdmission}
                    placeholder="Select program"
                    onChange={(v) => {
                      setSelectedProgramId(v);
                      setSelectedIntakeId(undefined);
                      setSelectedBatchId(undefined);
                      form.setFieldValue('intake_id', undefined);
                      form.setFieldValue('batch_id', undefined);
                      form.setFieldValue('section_id', undefined);
                    }}
                    options={(programsQuery.data || []).map((p: any) => ({ value: p.id, label: p.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="intake_id" label="Intake (Optional)">
                  <Select
                    allowClear
                    placeholder="Select intake"
                    onChange={(v) => {
                      setSelectedIntakeId(v);
                      setSelectedBatchId(undefined);
                      form.setFieldValue('batch_id', undefined);
                      form.setFieldValue('section_id', undefined);
                    }}
                    options={(intakesQuery.data || [])
                      .filter((i: any) => !selectedProgramId || i.program_id === selectedProgramId)
                      .map((i: any) => ({ value: i.id, label: i.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="batch_id" label="Batch">
                  <Select
                    allowClear
                    placeholder="Select batch"
                    onChange={(v) => {
                      setSelectedBatchId(v);
                      form.setFieldValue('section_id', undefined);
                    }}
                    options={(
                      (programsQuery.data || []).find((p: any) => p.id === selectedProgramId)?.batches || []
                    )
                      .filter((b: any) => !selectedIntakeId || !b.intake_id || b.intake_id === selectedIntakeId)
                      .map((b: any) => ({ value: b.id, label: b.name }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="section_id" label="Shift / Student Group">
                  <Select
                    allowClear
                    placeholder="Assign shift/group immediately"
                    options={(sectionsQuery.data || [])
                      .filter((s: any) => (!selectedProgramId || s.program_id === selectedProgramId) && (!selectedBatchId || s.batch_id === selectedBatchId))
                      .map((s: any) => ({ value: s.id, label: `${s.name} (${s.shift})` }))}
                  />
                </Form.Item>
              </Col>
              {!isAdmission && (
                <Col xs={24} md={8}>
                  <Form.Item name="roll_number" label="Roll Number">
                    <Input placeholder="Auto-generated if left blank" />
                  </Form.Item>
                </Col>
              )}
              {(() => {
                const selectedBatch = (programsQuery.data || [])
                  .find((p: any) => p.id === selectedProgramId)
                  ?.batches?.find((b: any) => b.id === selectedBatchId);
                if (!selectedBatch?.seat_capacity) return null;
                return (
                  <Col xs={24} md={8} style={{ display: 'flex', alignItems: 'center', paddingTop: 12 }}>
                    <Tag color="green" icon={<CheckCircleOutlined />} style={{ padding: '6px 12px', borderRadius: 8, fontSize: 13 }}>
                      Available Seats: {selectedBatch.available_seats ?? selectedBatch.seat_capacity} / {selectedBatch.seat_capacity}
                    </Tag>
                  </Col>
                );
              })()}
              {isAdmission && (
                <Col xs={24} md={8}>
                  <Form.Item
                    name="auto_approve"
                    label="Approve & Enroll Immediately?"
                    valuePropName="checked"
                    initialValue={true}
                  >
                    <Switch checkedChildren="Yes, Enroll Now" unCheckedChildren="Pending Review" />
                  </Form.Item>
                </Col>
              )}
            </>
          )}
          {category !== 'student' && (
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
              <Col xs={24} md={8}>
                <Form.Item name="employment_type" label="Employment Type" initialValue="full_time">
                  <Select
                    placeholder="Select employment type"
                    options={[
                      { value: 'full_time', label: 'Full-Time / Regular' },
                      { value: 'part_time', label: 'Part-Time (No Time Restriction)' },
                      { value: 'visiting', label: 'Visiting' },
                    ]}
                  />
                </Form.Item>
              </Col>
            </>
          )}
        </Row>
      ),
    },
    ...(() => {
      if (category === 'student' || isAdmission) {
        const byCode = (codes: string[]) => {
          const matchingSecs = sections.filter((s: any) => codes.includes(s.code));
          const secIds = new Set(matchingSecs.map((s: any) => s.id));
          return fields.filter((f: any) => secIds.has(f.section_id));
        };
        const knownCodes = ['basic_info', 'contact_info', 'address', 'guardian', 'academic'];
        const extraSecIds = new Set(sections.filter((s: any) => !knownCodes.includes(s.code)).map((s: any) => s.id));
        const step2Fields = byCode(['basic_info', 'contact_info']);
        const step3Fields = byCode(['address', 'guardian']);
        const step4Fields = [...byCode(['academic']), ...fields.filter((f: any) => extraSecIds.has(f.section_id)), ...ungroupedFields];

        return [
          step2Fields.length > 0 && {
            key: 'personal-contact',
            title: 'Personal & Contact',
            fieldNames: step2Fields.map((f: any) => ['fields', f.field_key]),
            cardTitle: 'Personal & Contact Information',
            content: <Row gutter={16}>{step2Fields.map(renderFieldInput)}</Row>,
          },
          step3Fields.length > 0 && {
            key: 'address-guardian',
            title: 'Address & Guardian',
            fieldNames: step3Fields.map((f: any) =>
              f.field_type === 'nepal_address' ? ['address', 'province_id'] : ['fields', f.field_key]
            ),
            cardTitle: 'Address & Guardian Information',
            content: <Row gutter={16}>{step3Fields.map(renderFieldInput)}</Row>,
          },
          step4Fields.length > 0 && {
            key: 'academic-extra',
            title: 'Academic & Other',
            fieldNames: step4Fields.map((f: any) => ['fields', f.field_key]),
            cardTitle: 'Academic Background & Additional Info',
            content: <Row gutter={16}>{step4Fields.map(renderFieldInput)}</Row>,
          },
        ].filter(Boolean) as Array<{
          key: string;
          title: string;
          fieldNames: any[];
          cardTitle: React.ReactNode;
          content: React.ReactNode;
        }>;
      }

      return [
        ...sections
          .map((sec: any) => {
            const secFields = fields.filter((f: any) => f.section_id === sec.id);
            if (secFields.length === 0) return null;
            return {
              key: `sec-${sec.id}`,
              title: sec.name,
              fieldNames: secFields.map((f: any) =>
                f.field_type === 'nepal_address' ? ['address', 'province_id'] : ['fields', f.field_key]
              ),
              cardTitle: (
                <span>
                  {sec.name}{' '}
                  {sec.name_np ? <Typography.Text type="secondary">({sec.name_np})</Typography.Text> : null}
                </span>
              ),
              content: <Row gutter={16}>{secFields.map(renderFieldInput)}</Row>,
            };
          })
          .filter(Boolean),
        ...(ungroupedFields.length > 0
          ? [
              {
                key: 'additional',
                title: 'Additional Info',
                fieldNames: ungroupedFields.map((f: any) => ['fields', f.field_key]),
                cardTitle: 'Additional Information',
                content: <Row gutter={16}>{ungroupedFields.map(renderFieldInput)}</Row>,
              },
            ]
          : []),
      ] as Array<{
        key: string;
        title: string;
        fieldNames: any[];
        cardTitle: React.ReactNode;
        content: React.ReactNode;
      }>;
    })(),
  ];

  const isLastStep = currentStep >= wizardSteps.length - 1;

  const handleNext = async () => {
    try {
      await form.validateFields(wizardSteps[currentStep].fieldNames);
      setCurrentStep((s) => Math.min(s + 1, wizardSteps.length - 1));
    } catch {
      // Validation errors displayed inline by Form
    }
  };

  return (
    <AnimatedPage>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Space style={{ marginBottom: 4 }}>
            <Button size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate(meta.backPath)}>
              Back
            </Button>
          </Space>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {meta.title}
          </Typography.Title>
          <Typography.Text type="secondary">
            Step {currentStep + 1} of {wizardSteps.length} • Published {category} schema (v{activeVersion?.version_number || 1})
          </Typography.Text>
        </div>
      </div>

      {formSchemaQuery.isLoading ? (
        <Spin size="large" />
      ) : (
        <Form
          form={form}
          layout="vertical"
          initialValues={{ branch_id: branchesQuery.data?.[0]?.id }}
          onFinish={(vals) => createMutation.mutate(vals)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <AnimatedCard styles={{ body: { padding: '18px 24px' } }}>
              <Steps
                current={currentStep}
                size="small"
                items={wizardSteps.map((s) => ({ title: s.title }))}
              />
            </AnimatedCard>

            {wizardSteps.map((step, idx) => (
              <div key={step.key} style={{ display: idx === currentStep ? 'block' : 'none' }}>
                <AnimatedCard title={step.cardTitle}>{step.content}</AnimatedCard>
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <Button htmlType="button" onClick={() => navigate(meta.backPath)}>Cancel</Button>
              <Space>
                {currentStep > 0 && (
                  <Button htmlType="button" icon={<ArrowLeftOutlined />} onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}>
                    Previous
                  </Button>
                )}
                {!isLastStep ? (
                  <Button
                    key="next-step-btn"
                    htmlType="button"
                    type="primary"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleNext();
                    }}
                  >
                    Next <ArrowRightOutlined />
                  </Button>
                ) : (
                  <Button key="submit-form-btn" type="primary" htmlType="submit" icon={<SaveOutlined />} loading={createMutation.isPending}>
                    {isEdit ? 'Save Changes' : 'Save & Register'}
                  </Button>
                )}
              </Space>
            </div>
          </div>
        </Form>
      )}
    </AnimatedPage>
  );
};
