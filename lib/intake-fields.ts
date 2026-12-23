export type IntakeField = { key: string; label: string; type?: 'text'|'date'|'time'|'email'|'textarea'|'signature'; options?: string[] };
export const intakeGroups: { title: string; fields: IntakeField[] }[] = [
 {title:'Inscripción y contacto',fields:[
 {key:'registration_number',label:'Número de ficha'},{key:'admission_date',label:'Fecha de ingreso',type:'date'},{key:'admission_time',label:'Hora de ingreso',type:'time'},
 {key:'email',label:'Correo electrónico',type:'email'},{key:'address',label:'Domicilio'},{key:'corregimiento',label:'Corregimiento'},{key:'district',label:'Distrito'},{key:'province',label:'Provincia'},
 {key:'phone',label:'Teléfono'},{key:'mobile',label:'Celular'},{key:'nationality',label:'Nacionalidad'},{key:'birth_place',label:'Lugar de nacimiento'},{key:'marital_status',label:'Estado civil'},
 {key:'education',label:'Estudios',options:['','Primaria','Secundaria','Superior','Otros']},{key:'education_other',label:'Detalle de estudios'},{key:'workplace',label:'Lugar de trabajo'},{key:'work_address',label:'Dirección del trabajo'}]},
 {title:'Domicilio familiar',fields:[{key:'family_address',label:'Domicilio familiar'},{key:'family_district',label:'Distrito'},{key:'family_corregimiento',label:'Corregimiento'},{key:'family_province',label:'Provincia'},{key:'family_country',label:'País'}]},
 {title:'Vinculación con Clamor',fields:[{key:'referral_source',label:'Cómo conoció Clamor',options:['','TV','Folleto','Miembro de iglesia','Familia','Otros']},{key:'referral_other',label:'Detalle de referencia'},{key:'attended_by',label:'Atendido por'},{key:'form_date',label:'Fecha de la ficha',type:'date'},{key:'participant_name',label:'Nombre del seminarista'},{key:'participant_signature',label:'Firma del seminarista',type:'signature'},{key:'director_name',label:'Nombre del director'},{key:'director_signature',label:'Firma del director',type:'signature'}]},
 {title:'Compromiso del discípulo',fields:[{key:'commitment_name',label:'Nombre'},{key:'commitment_id',label:'Cédula / CIP'},{key:'commitment_birth_date',label:'Fecha de nacimiento',type:'date'},{key:'commitment_email',label:'Correo electrónico',type:'email'},{key:'commitment_address',label:'Dirección'},{key:'commitment_city',label:'Ciudad'},{key:'commitment_province',label:'Provincia'},{key:'commitment_country',label:'País'},{key:'commitment_signature',label:'Firma del participante',type:'signature'},{key:'guardian_name',label:'Nombre del tutor'},{key:'guardian_id',label:'Cédula del tutor'},{key:'guardian_signature',label:'Firma del tutor',type:'signature'}]},
 {title:'Compromiso del apoderado',fields:[{key:'representative_name',label:'Nombre del apoderado'},{key:'representative_id',label:'Cédula del apoderado'},{key:'representative_address',label:'Domicilio'},{key:'representative_district',label:'Distrito'},{key:'representative_corregimiento',label:'Corregimiento'},{key:'representative_phone',label:'Teléfono'},{key:'representative_city',label:'Ciudad'},{key:'student_name',label:'Nombre del seminarista representado'},{key:'representative_date',label:'Fecha',type:'date'},{key:'representative_signature',label:'Firma del apoderado',type:'signature'}]},
];
export const confidentialFields: IntakeField[] = [
 {key:'personal_background',label:'Antecedentes personales',type:'textarea'},
 {key:'pending_causes',label:'Causas pendientes (deuda, juicio, policía u otras)',type:'textarea'},
 {key:'observations',label:'Observaciones',type:'textarea'},
 {key:'medical_allergies',label:'Medicamentos que causan alergias graves',type:'textarea'},
 {key:'tbc',label:'TBC',type:'textarea'}, {key:'sti',label:'Infecciones de transmisión sexual',type:'textarea'},
 {key:'hiv_other',label:'VIH u otros antecedentes médicos',type:'textarea'},
 {key:'family_background',label:'Antecedentes familiares',type:'textarea'},
 {key:'conduct_notes',label:'Antecedentes relevantes de conducta (descripción voluntaria)',type:'textarea'},
 {key:'treatment',label:'Tratamiento informado',type:'textarea'},
];
export type FamilyContact = {relationship:string;name:string;phone:string;age:string;email:string;occupation:string};
export type GeneralIntake = Record<string, string | FamilyContact[]> & {family_contacts:FamilyContact[]};
export type IntakeResponse = { id:string|null; general:GeneralIntake; confidential:Record<string,string>|null; can_read_confidential:boolean; can_edit_confidential:boolean };
