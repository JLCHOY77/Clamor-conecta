export type IntakeField = { key: string; label: string; type?: 'text'|'date'|'time'|'email'|'textarea'|'signature'; options?: string[]; whenOther?: string; legacy?: boolean };
export const intakeGroups: { title: string; fields: IntakeField[] }[] = [
 {title:'Inscripción y contacto',fields:[
 {key:'registration_number',label:'Número de ficha'},{key:'admission_date',label:'Fecha de ingreso',type:'date'},{key:'admission_time',label:'Hora de ingreso',type:'time'},
 {key:'email',label:'Correo electrónico',type:'email'},{key:'address',label:'Domicilio'},{key:'corregimiento',label:'Corregimiento'},{key:'district',label:'Distrito'},{key:'province',label:'Provincia'},
 {key:'phone',label:'Teléfono'},{key:'mobile',label:'Celular'},{key:'nationality',label:'Nacionalidad'},{key:'birth_place',label:'Lugar de nacimiento'},{key:'marital_status',label:'Estado civil'},
 {key:'education',label:'Estudios',options:['','Primaria','Secundaria','Superior','Otros']},{key:'education_other',label:'Detalle de estudios',whenOther:'education'},{key:'workplace',label:'Lugar de trabajo'},{key:'work_address',label:'Dirección del trabajo'}]},
 {title:'Domicilio familiar',fields:[{key:'family_address',label:'Domicilio familiar'},{key:'family_district',label:'Distrito'},{key:'family_corregimiento',label:'Corregimiento'},{key:'family_province',label:'Provincia'},{key:'family_country',label:'País'}]},
 {title:'Vinculación con Clamor',fields:[{key:'referral_source',label:'Cómo conoció Clamor',options:['','TV','Folleto','Miembro de iglesia','Familia','Otros']},{key:'referral_other',label:'Detalle de referencia',whenOther:'referral_source'},{key:'attended_by',label:'Atendido por'},{key:'form_date',label:'Fecha de la ficha',type:'date'},{key:'participant_name',label:'Nombre del seminarista'},{key:'participant_signature',label:'Firma del seminarista',type:'signature'},{key:'director_name',label:'Nombre del director'},{key:'director_signature',label:'Firma del director',type:'signature'}]},
 {title:'Compromiso del discípulo',fields:[{key:'commitment_name',label:'Nombre'},{key:'commitment_id',label:'Cédula / CIP'},{key:'commitment_birth_date',label:'Fecha de nacimiento',type:'date'},{key:'commitment_email',label:'Correo electrónico',type:'email'},{key:'commitment_address',label:'Dirección'},{key:'commitment_city',label:'Ciudad'},{key:'commitment_province',label:'Provincia'},{key:'commitment_country',label:'País'},{key:'commitment_signature',label:'Firma del participante',type:'signature'},{key:'guardian_name',label:'Nombre del tutor'},{key:'guardian_id',label:'Cédula del tutor'},{key:'guardian_signature',label:'Firma del tutor',type:'signature'}]},
 {title:'Compromiso del apoderado',fields:[{key:'representative_name',label:'Nombre del apoderado'},{key:'representative_id',label:'Cédula del apoderado'},{key:'representative_address',label:'Domicilio'},{key:'representative_district',label:'Distrito'},{key:'representative_corregimiento',label:'Corregimiento'},{key:'representative_phone',label:'Teléfono'},{key:'representative_city',label:'Ciudad'},{key:'student_name',label:'Nombre del seminarista representado'},{key:'representative_date',label:'Fecha',type:'date'},{key:'representative_signature',label:'Firma del apoderado',type:'signature'}]},
];
export const confidentialFields: IntakeField[] = [
 {key:'personal_background',label:'Antecedentes personales',type:'textarea'},
 {key:'pending_causes',label:'Nota histórica sobre causas pendientes',type:'textarea',legacy:true},
 ...[
  ['pending_debt','Causas pendientes: deuda'], ['pending_trial','Causas pendientes: juicio'],
  ['pending_police','Causas pendientes: policía'], ['pending_account','Causas pendientes: AJUSTE DE CUENTA'],
 ].map(([key,label]):IntakeField=>({key,label,type:'textarea'})),
 {key:'observations',label:'Observaciones',type:'textarea'},
 {key:'medical_allergies',label:'Medicamentos que causan alergias graves',type:'textarea'},
 {key:'tbc',label:'TBC',type:'textarea'}, {key:'sti',label:'Infecciones de transmisión sexual',type:'textarea'},
 {key:'hiv_other',label:'VIH u otros antecedentes médicos',type:'textarea'},
 {key:'family_background',label:'Antecedentes familiares',type:'textarea'},
 {key:'conduct_notes',label:'Nota histórica sobre antecedentes',type:'textarea',legacy:true},
 ...[
  ['drug_trafficking','Narcotráfico'], ['terrorism','Terrorismo'], ['rape','Violación'],
  ['incest','Incesto'], ['homicide','Homicidio'], ['witchcraft','Brujería'],
  ['suicidal_behavior','Conducta suicida'], ['zoophilia','Zoofilia'], ['necrophilia','Necrofilia'],
  ['pedophilia','Pedofilia'], ['pornography','Pornografía'], ['gambling','Ludopatía'],
  ['sectorio','SECTORIO (rótulo original sin interpretación)'],
 ].map(([key,label]):IntakeField=>({key,label,type:'textarea'})),
 {key:'treatment',label:'Tratamiento informado',type:'textarea'},
 {key:'sexual_orientation',label:'Orientación sexual declarada',type:'textarea'},
];
export type FamilyContact = {relationship:string;name:string;phone:string;age:string;email:string;occupation:string};
export const MAX_FAMILY_CONTACTS = 15;
export const familyRoles = ['Padre','Madre','Cónyuge','Apoderado','Otros'] as const;
export const familyFields = {name:'Nombre',phone:'Teléfono / celular',age:'Edad',email:'Correo electrónico',occupation:'Ocupación'};
export const exceptionKinds = ['No aplica','No dispone'] as const;
export type IntakeException = {kind:typeof exceptionKinds[number];reason:string};
export type IntakeExceptions = Record<string,IntakeException>;
export type ConfidentialIntake = Record<string,string|IntakeExceptions|undefined> & {exceptions?:IntakeExceptions};
export type GeneralIntake = Record<string,string|FamilyContact[]|IntakeExceptions|undefined> & {
 family_contacts:FamilyContact[];
 exceptions?:IntakeExceptions;
};
export type IntakeResponse = { id:string|null; general:GeneralIntake; confidential:ConfidentialIntake|null; can_read_confidential:boolean; can_edit_confidential:boolean };
export const personIntakeFields = {occupation:'Ocupación',birth_date:'Fecha de nacimiento',photo:'Fotografía'};
export const generalFields = intakeGroups.flatMap(group=>group.fields);

export function contactIndex(contacts:FamilyContact[],role:typeof familyRoles[number]) {
 const aliases:Record<string,string>={esposa:'conyuge',esposo:'conyuge',apode:'apoderado',otro:'otros'};
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f.]/g,'').trim().toLowerCase();
 return contacts.findIndex(contact=>{const name=normalize(contact.relationship||'');return (aliases[name]||name)===normalize(role);});
}
