// Independently transcribed from the four-page reference.
export const signatures = ['participant_signature', 'director_signature', 'commitment_signature', 'guardian_signature', 'representative_signature'];
export const generalFields = [
  'registration_number', 'admission_date', 'admission_time', 'email', 'address', 'corregimiento', 'district',
  'province', 'phone', 'mobile', 'nationality', 'birth_place', 'marital_status', 'education', 'workplace', 'work_address',
  'family_address', 'family_district', 'family_corregimiento', 'family_province', 'family_country',
  'referral_source', 'attended_by', 'form_date', 'participant_name', 'director_name',
  'commitment_name', 'commitment_id', 'commitment_birth_date', 'commitment_email', 'commitment_address', 'commitment_city',
  'commitment_province', 'commitment_country', 'guardian_name', 'guardian_id',
  'representative_name', 'representative_id', 'representative_address', 'representative_district', 'representative_corregimiento',
  'representative_phone', 'representative_city', 'student_name', 'representative_date', ...signatures,
];
export const privateFields = [
  'personal_background', 'pending_debt', 'pending_trial', 'pending_police', 'pending_account',
  'observations', 'medical_allergies', 'tbc', 'sti', 'hiv_other', 'family_background', 'drug_trafficking',
  'terrorism', 'rape', 'incest', 'homicide', 'witchcraft', 'sexual_orientation', 'suicidal_behavior',
  'zoophilia', 'necrophilia', 'pedophilia', 'pornography', 'gambling', 'sectorio', 'treatment',
];
export const familyRoles = ['Padre', 'Madre', 'Cónyuge', 'Apoderado', 'Otros'];
export const familyFields = ['name', 'phone', 'age', 'email', 'occupation'];
export const exception = (reason = 'Dato no disponible en esta prueba ficticia') => ({kind:'No dispone',reason});
export function completeGeneral(values = {}) {
  const {family_contacts = [], exceptions = {}, ...fields} = values;
  const missing = [...generalFields, 'occupation', 'birth_date', 'photo'].filter(key => !fields[key]);
  const reasons = Object.fromEntries(missing.map(key => [key, exception()]));
  for (const role of familyRoles) {
    const contact = family_contacts.find(row => row.relationship === role);
    if (!contact) reasons['family.'+role] = exception();
    else for (const key of familyFields) if (!contact[key]) reasons['family.'+role+'.'+key] = exception();
  }
  return {...fields, family_contacts, exceptions:{...reasons,...exceptions}};
}
export function completeConfidential(values = {}) {
  return {...values, exceptions:Object.fromEntries(privateFields.filter(key => !values[key]).map(key => [key, exception()]))};
}
export function registration(branch_id, changes = {}) {
  const general=completeGeneral({registration_number:'FIC-PRUEBA',nationality:'Panameña'});
  delete general.exceptions.occupation;
  if (changes.birth_date) delete general.exceptions.birth_date;
  return {branch_id, first_name:'Ana María',last_name:'Pérez',cedula:'8-123-456',declared_age:32,occupation:'Docente',
    general,confidential:completeConfidential(),...changes};
}
