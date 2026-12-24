"use client";

import { useEffect, useRef, useState, type Dispatch, type FormEvent, type PointerEvent, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Download, FileText, Plus, Printer, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { confidentialFields, intakeGroups, MAX_FAMILY_CONTACTS, familyRoles, familyFields, contactIndex, exceptionKinds,
  type ConfidentialIntake, type FamilyContact, type GeneralIntake, type IntakeException, type IntakeField, type IntakeResponse } from '../../lib/intake-fields';

export function revealInvalid(event:FormEvent<HTMLFormElement>) {
  const first=event.currentTarget.querySelector('input:invalid,select:invalid,textarea:invalid');
  if (first!==event.target) return;
  for(let node=first?.parentElement;node;node=node.parentElement) {
    if(node instanceof HTMLDetailsElement) node.open=true;
  }
}

export function ExceptionField({id,label,value,disabled,canExcept=true,onChange,children}:{
  id:string;label:string;value?:IntakeException;disabled:boolean;canExcept?:boolean;
  onChange:(exception?:IntakeException)=>void;children:(excepted:boolean)=>ReactNode;
}) {
  const excepted=!!value;
  return <div className="intake-answer">
    {children(excepted)}
    {!disabled&&canExcept?<div className="intake-exception">
      <label className="field" htmlFor={id+'-exception'}>
        <select id={id+'-exception'} aria-label={'Disponibilidad de '+label} value={value?.kind||''} onChange={e=>{
          const kind=exceptionKinds.find(kind=>kind===e.target.value);
          onChange(kind?{kind,reason:value?.reason||''}:undefined);
        }}>
          <option value="">Registrar dato</option>{exceptionKinds.map(kind=><option key={kind}>{kind}</option>)}
        </select>
      </label>
      {value&&<label className="field" htmlFor={id+'-reason'}><span>Motivo · {label}</span><input id={id+'-reason'} required pattern={'.*\\S.*'} maxLength={500} value={value.reason} onChange={e=>onChange({...value,reason:e.target.value})}/></label>}
    </div>:value&&<small>{value.kind} · {value.reason}</small>}
  </div>;
}

type SignatureProgress = (id:string,pending:boolean)=>void;
const signaturePattern = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
function SignatureField({id,label,value,disabled,required,onChange,onPreparing}:{
  id:string;label:string;value:string;disabled:boolean;required:boolean;onChange:(value:string)=>void;onPreparing?:SignatureProgress;
}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const drawing=useRef(false),uploadVersion=useRef(0);
  const [error,setError]=useState('');
  const [dirty,setDirty]=useState(false);
  useEffect(()=>()=>onPreparing?.(id,false),[id,onPreparing]);
  function cancelUpload(){uploadVersion.current++;onPreparing?.(id,false);}

  useEffect(()=>{setDirty(false);setError('');const context=canvas.current?.getContext('2d');context?.clearRect(0,0,600,200);},[value]);
  function position(e:PointerEvent<HTMLCanvasElement>) {
    const bounds=e.currentTarget.getBoundingClientRect();
    return {x:(e.clientX-bounds.left)*600/bounds.width,y:(e.clientY-bounds.top)*200/bounds.height};
  }
  function start(e:PointerEvent<HTMLCanvasElement>) {
    if(disabled)return;
    const context=canvas.current?.getContext('2d');if(!context)return;
    cancelUpload();drawing.current=true;e.currentTarget.setPointerCapture(e.pointerId);
    const point=position(e);context.strokeStyle='#242124';context.lineWidth=2.5;context.lineCap='round';context.beginPath();context.moveTo(point.x,point.y);context.lineTo(point.x+.1,point.y+.1);context.stroke();setDirty(true);
  }
  function move(e:PointerEvent<HTMLCanvasElement>) {if(!drawing.current||disabled)return;const context=canvas.current?.getContext('2d');if(!context)return;const point=position(e);context.lineTo(point.x,point.y);context.stroke();}
  function store() {
    if(!canvas.current||!dirty||disabled)return;
    const data=canvas.current.toDataURL('image/png');
    if(data.length>50000){setError('La firma ocupa demasiado espacio. Borra el trazo e inténtalo nuevamente.');return;}
    onChange(data);setDirty(false);setError('');
  }
  async function upload(file:File|undefined) {
    if(!file||disabled)return;
    cancelUpload();
    const owner=canvas.current, version=uploadVersion.current;
    const isCurrent=()=>owner!==null&&canvas.current===owner&&uploadVersion.current===version;
    setError('');
    if(file.type!=='image/png'||file.size>2*1024*1024){setError('Selecciona una imagen PNG de hasta 2 MB.');return;}
    let bitmap:ImageBitmap|undefined;
    onPreparing?.(id,true);
    try {
      bitmap=await createImageBitmap(file);
      if(!isCurrent())return;
      if(bitmap.width>4096||bitmap.height>4096){throw new Error('Reduce la imagen a un máximo de 4096 píxeles por lado.');}
      const target=document.createElement('canvas');target.width=600;target.height=200;
      const context=target.getContext('2d');if(!context)throw new Error('No se pudo procesar la firma.');
      const scale=Math.min(600/bitmap.width,200/bitmap.height,1);
      context.drawImage(bitmap,0,0,bitmap.width*scale,bitmap.height*scale);
      const data=target.toDataURL('image/png');if(data.length>50000)throw new Error('La imagen es demasiado compleja. Usa una imagen de la firma sin fondo.');
      onChange(data);
    } catch(e){if(isCurrent())setError(e instanceof Error?e.message:'No se pudo leer la firma.');}
    finally{bitmap?.close();if(isCurrent())onPreparing?.(id,false);}
  }
  return <div className="field wide" style={{marginTop:8}}>
    <span id={`${id}-label`}>{label}</span>
    {value && signaturePattern.test(value) ? <img src={value} alt={label+' registrada'} width={300} height={100} style={{objectFit:'contain',border:'1px solid #ddd',background:'#fff'}}/> : <small>Sin firma registrada</small>}
    {!disabled && <>
      <canvas ref={canvas} width={600} height={200} aria-labelledby={`${id}-label`} role="img" aria-description="Área de dibujo; también puedes cargar la firma desde un archivo PNG." onPointerDown={start} onPointerMove={move} onPointerUp={()=>{drawing.current=false;}} onPointerCancel={()=>{drawing.current=false;}} style={{maxWidth:'100%',width:600,height:160,border:'1px solid #b9b9b9',borderRadius:8,touchAction:'none',background:'#fff'}}/>
      <div className="button-row">
        <button type="button" className="btn secondary small" disabled={!dirty} onClick={store}>Usar este trazo</button>
        <button type="button" className="btn ghost small" onClick={()=>{cancelUpload();canvas.current?.getContext('2d')?.clearRect(0,0,600,200);setDirty(false);setError('');}}>Limpiar trazo</button>
        {value&&<button type="button" className="btn ghost small" onClick={()=>{cancelUpload();onChange('');}}>Quitar firma registrada</button>}
      </div>
      <label className="field"><span>Cargar {label.toLowerCase()} (PNG)</span><input id={id} type="file" required={required&&!value} accept="image/png" onChange={e=>{void upload(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label>
      {dirty&&<small>El trazo aún no está incorporado. Pulsa «Usar este trazo» antes de guardar la ficha.</small>}
    </>}
    {error&&<small className="inline-error" role="alert">{error}</small>}
  </div>;
}

function InputField({field,prefix,data,disabled,onChange,onPreparing}:{
  field:IntakeField;prefix:string;data:GeneralIntake|ConfidentialIntake;disabled:boolean;
  onChange:(changes:{[key:string]:string;},exception?:IntakeException)=>void;onPreparing?:SignatureProgress;
}) {
  const id=`${prefix}-${field.key}`, value=typeof data[field.key]==='string'?data[field.key] as string:'';
  const exception=data.exceptions?.[field.key];
  const update=(value:string)=>onChange({[field.key]:value});
  const content=(excepted:boolean)=>{
    const required=!disabled&&!excepted&&!field.legacy;
    if(excepted)return <span className="field">{field.label}</span>;
    if(field.type==='signature')return <SignatureField id={id} label={field.label} value={value} disabled={disabled} required={required} onChange={update} onPreparing={onPreparing}/>;
    return <label className="field" htmlFor={id}>
      <span>{field.label}</span>
      {field.options?<select id={id} value={value} required={required} disabled={disabled} onChange={e=>update(e.target.value)}>{field.options.map(option=><option key={option} value={option}>{option||'Selecciona una opción'}</option>)}</select>:
        field.type==='textarea'?<textarea id={id} value={value} required={required} disabled={disabled} rows={2} maxLength={4000} onChange={e=>{
          e.target.setCustomValidity(e.target.value&&!e.target.value.trim()?'Escribe un valor o justifica su ausencia.':'');
          update(e.target.value);
        }}/>:<input id={id} type={field.type||'text'} value={value} required={required} disabled={disabled} pattern={'.*\\S.*'} maxLength={500} onChange={e=>update(e.target.value)}/>}
    </label>;
  };
  return <div className={field.type==='textarea'||field.type==='signature'?'wide':undefined}>
    <ExceptionField id={id} label={field.label} value={exception} disabled={disabled} canExcept={!field.legacy}
      onChange={next=>onChange({[field.key]:next?'':value},next)}>{content}</ExceptionField>
  </div>;
}

export function withException<T extends GeneralIntake|ConfidentialIntake>(data:T,key:string,value?:IntakeException):T {
  const exceptions={...data.exceptions};
  if(value)exceptions[key]=value;
  else delete exceptions[key];
  return {...data,exceptions};
}

type DocumentProps = {general:GeneralIntake;confidential:ConfidentialIntake|null;canEditGeneral:boolean;canReadConfidential:boolean;canEditConfidential:boolean;busy:boolean;onGeneralChange:Dispatch<SetStateAction<GeneralIntake>>;onConfidentialChange:(value:ConfidentialIntake)=>void;onReuse?:(section:string)=>void;onSignaturePreparing?:SignatureProgress};
const emptyContact:FamilyContact={relationship:'',name:'',phone:'',age:'',email:'',occupation:''};
const contactLabels={relationship:'Parentesco',...familyFields};

function FamilyFields({general,disabled,onChange}:{general:GeneralIntake;disabled:boolean;onChange:(value:GeneralIntake)=>void}) {
  const contacts=general.family_contacts||[];
  const primary=new Set(familyRoles.map(role=>contactIndex(contacts,role)));
  function saveContact(index:number,contact:FamilyContact,data=general) {
    const family_contacts=index<0?[...contacts,contact]:contacts.map((row,i)=>i===index?contact:row);
    onChange({...data,family_contacts});
  }
  function input(id:string,key:keyof FamilyContact,contact:FamilyContact,change:(value:string)=>void,required=false) {
    return <label className="field" htmlFor={id}><span>{contactLabels[key]}</span><input id={id} type={key==='email'?'email':key==='age'?'number':'text'} min={key==='age'?0:undefined} max={key==='age'?120:undefined} maxLength={250} pattern={'.*\\S.*'} value={contact[key]||''} required={required} disabled={disabled} onChange={e=>change(e.target.value)}/></label>;
  }
  return <details className="panel intake-section">
    <summary>Familiares y contactos</summary>
    {familyRoles.map(role=>{
      const key='family.'+role,index=contactIndex(contacts,role), contact=contacts[index]??{...emptyContact,relationship:role};
      return <fieldset key={role} className="intake-contact"><legend>{role}</legend>
        <ExceptionField id={key} label={'contacto '+role} value={general.exceptions?.[key]} disabled={disabled} onChange={reason=>{
          let next=withException(general,key,reason);
          if(reason){
            for(const field of Object.keys(familyFields)) next=withException(next,key+'.'+field);
            next={...next,family_contacts:contacts.filter((_,i)=>i!==index)};
          }
          onChange(next);
        }}>{absent=>!absent&&<div className="form-grid">
          {(Object.keys(familyFields) as (keyof typeof familyFields)[]).map(field=>{
            const id=key+'.'+field;
            return <ExceptionField id={id} key={field} label={role+' · '+familyFields[field]} value={general.exceptions?.[id]} disabled={disabled} onChange={reason=>saveContact(index,{...contact,[field]:reason?'':contact[field]},withException(general,id,reason))}>
              {excepted=>excepted?<span className="field">{familyFields[field]}</span>:input(id,field,contact,value=>saveContact(index,{...contact,[field]:value}),!disabled)}
            </ExceptionField>;
          })}
        </div>}</ExceptionField>
      </fieldset>;
    })}
    {contacts.map((contact,index)=>!primary.has(index)&&<fieldset key={index} className="intake-contact">
      <legend>Contacto adicional</legend>
      <div className="form-grid">{(Object.keys(contactLabels) as (keyof FamilyContact)[]).map(key=><div key={key}>{input(`contact-${index}-${key}`,key,contact,value=>saveContact(index,{...contact,[key]:value}))}</div>)}</div>
      {!disabled&&<button type="button" className="btn ghost small" onClick={()=>onChange({...general,family_contacts:contacts.filter((_,i)=>i!==index)})}><Trash2 size={15}/>Quitar contacto</button>}
    </fieldset>)}
    {!disabled&&<button type="button" className="btn secondary small" disabled={contacts.length>=MAX_FAMILY_CONTACTS} onClick={()=>saveContact(-1,emptyContact)}><Plus size={15}/>Agregar familiar</button>}
  </details>;
}

export function IntakeDocument({general,confidential,canEditGeneral,canReadConfidential,canEditConfidential,busy,onGeneralChange,onConfidentialChange,onReuse,onSignaturePreparing}:DocumentProps) {
  const disabled=!canEditGeneral||busy, privateData=confidential||{};
  const generalControl=(field:IntakeField)=><InputField key={field.key} field={field} prefix="general" data={general} disabled={disabled} onPreparing={onSignaturePreparing}
    onChange={(changes,reason)=>onGeneralChange(current=>{
      let next=withException({...current,...changes},field.key,reason);
      for(const dependent of intakeGroups.flatMap(group=>group.fields).filter(item=>item.whenOther===field.key)) {
        if(changes[field.key]!=='Otros') next=withException(next,dependent.key);
      }
      return next;
    })}/>;
  const privateControl=(field:IntakeField)=><InputField key={field.key} field={field} prefix="confidential" data={privateData}
    disabled={!canEditConfidential||busy} onChange={(changes,reason)=>onConfidentialChange(withException({...privateData,...changes},field.key,reason))}/>;
  return <>
    {intakeGroups.map(group=><details key={group.title} className="panel intake-section">
      <summary>{group.title}</summary>
      {onReuse&&(group.title.startsWith('Compromiso')||group.title==='Vinculación con Clamor')&&
        <button type="button" className="btn ghost small" disabled={busy} onClick={()=>onReuse(group.title)}>Completar con datos del expediente</button>}
      {group.title.startsWith('Compromiso')&&<p className="text-muted">Registra únicamente firmas realizadas por sus participantes.</p>}
      <div className="form-grid">{group.fields.filter(field=>!field.whenOther||general[field.whenOther]==='Otros'||disabled&&general[field.key]).map(generalControl)}</div>
    </details>)}
    <FamilyFields general={general} disabled={disabled} onChange={onGeneralChange}/>
    {canReadConfidential&&<details className="panel intake-section">
      <summary>Información confidencial</summary>
      <div className="info-box"><ShieldCheck size={20}/><p>{canEditConfidential?'Registra únicamente información declarada para este expediente.':'Consulta autorizada para esta sucursal.'}</p></div>
      <div className="form-grid">{confidentialFields.filter(field=>field.key!=='sexual_orientation'&&(!field.legacy||privateData[field.key])).map(privateControl)}</div>
      <fieldset className="intake-contact"><legend>Información personal declarada</legend>{confidentialFields.filter(field=>field.key==='sexual_orientation').map(privateControl)}</fieldset>
    </details>}
  </>;
}

type IntakeFormProps = {person:{id:string;first_name:string;last_name:string;cedula:string};branches:{id:string;name:string}[];initialBranchId?:string|null;canExport?:boolean;actionsContainer?:HTMLElement|null;onBack:()=>void};
export default function IntakeForm({person,branches,initialBranchId,canExport=false,actionsContainer,onBack}:IntakeFormProps) {
  const [branchId,setBranchId]=useState(()=>branches.some(branch=>branch.id===initialBranchId)?initialBranchId!:branches.length===1?branches[0].id:'');
  const [loaded,setLoaded]=useState<{personId:string;branchId:string;data:IntakeResponse}|null>(null);
  const [loading,setLoading]=useState(false),[error,setError]=useState('');
  const [exporting,setExporting]=useState(false),[exportError,setExportError]=useState('');
  const downloadController=useRef<AbortController|null>(null);
  const selected=useRef({personId:person.id,branchId,canExport});
  selected.current={personId:person.id,branchId,canExport};
  const [reload,setReload]=useState(0);
  const record=loaded?.personId===person.id&&loaded.branchId===branchId?loaded.data:null;
  const canOutput=canExport&&!!record?.id&&!loading&&!exporting&&branches.some(branch=>branch.id===branchId);
  useEffect(()=>{
    setExporting(false);setExportError('');
    return()=>{downloadController.current?.abort();downloadController.current=null;};
  },[person.id,branchId,canExport]);
  useEffect(()=>{
    const controller=new AbortController();
    setLoaded(null);setError('');
    if(!branchId||!branches.some(branch=>branch.id===branchId)){setLoading(false);return;}
    setLoading(true);
    void fetch(`/api/intake?${new URLSearchParams({person_id:person.id,branch_id:branchId})}`,{cache:'no-store',signal:controller.signal})
      .then(async response=>{const data=await response.json() as IntakeResponse & {error?:string};if(!response.ok)throw new Error(data.error||'No se pudo cargar la ficha.');return data as IntakeResponse;})
      .then(data=>{if(!controller.signal.aborted)setLoaded({personId:person.id,branchId,data});})
      .catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'No se pudo cargar la ficha.');})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[person.id,branchId,reload,branches.map(branch=>branch.id).join(',')]);
  const outputUrl=(format:'pdf'|'print')=>`/api/intake/export?${new URLSearchParams({person_id:person.id,branch_id:branchId,format})}`;
  async function downloadPdf(){
    if(!canOutput)return;
    const controller=new AbortController(),target=selected.current;
    const current=()=>!controller.signal.aborted&&downloadController.current===controller&&selected.current.personId===target.personId&&selected.current.branchId===target.branchId&&selected.current.canExport;
    downloadController.current=controller;setExporting(true);setExportError('');
    try{
      const response=await fetch(outputUrl('pdf'),{cache:'no-store',signal:controller.signal});
      if(!response.ok){const data=await response.json().catch(()=>({})) as {error?:string};throw new Error(data.error||'No se pudo descargar la ficha.');}
      const blob=await response.blob();
      if(!current())return;
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download='ficha-de-ingreso.pdf';document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(cause){if(current())setExportError(cause instanceof Error?cause.message:'No se pudo descargar la ficha.');}
    finally{if(downloadController.current===controller){downloadController.current=null;setExporting(false);}}
  }
  function printIntake(){
    if(!canOutput)return;
    setExportError('');
    const page=window.open('','_blank');
    if(!page){setExportError('Permite las ventanas emergentes para abrir la ficha de impresión.');return;}
    page.opener=null;page.location.replace(outputUrl('print'));
  }
  const outputActions=<>
    <button type="button" className="btn secondary small" disabled={!canOutput} onClick={()=>void downloadPdf()}><Download size={15}/>Descargar ficha PDF</button>
    <button type="button" className="btn secondary small" disabled={!canOutput} onClick={printIntake}><Printer size={15}/>Imprimir ficha</button>
  </>;
  const outputFeedback=<>
    {!canExport&&<p className="permission-note">Solicita al administrador permiso para descargar o imprimir esta ficha.</p>}
    {exporting&&<p role="status">Preparando ficha PDF…</p>}
    {exportError&&<div className="alert error" role="alert">{exportError}</div>}
  </>;
  return <section style={{padding:'0 24px 24px'}} aria-labelledby="intake-title">
    {actionsContainer&&createPortal(<>{outputActions}<div className="detail-export-feedback">{outputFeedback}</div></>,actionsContainer)}
    <div className="panel-heading"><div><h3 id="intake-title"><FileText size={18}/> Ficha de ingreso</h3><p>{person.first_name} {person.last_name} · Cédula {person.cedula}</p></div><button type="button" className="btn ghost small" onClick={onBack}><ChevronLeft size={16}/>Volver al historial</button></div>
    <label className="field" htmlFor="intake-branch"><span>Sucursal de la ficha</span><select id="intake-branch" value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">Selecciona una sucursal</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
    {!branches.length&&<p className="text-muted">No tienes sucursales asignadas para consultar esta ficha.</p>}
    <div className="button-row" style={{margin:'12px 0'}}>
      {branchId&&<button type="button" className="btn ghost small" disabled={loading||exporting} onClick={()=>setReload(value=>value+1)}><RefreshCw size={15}/>Actualizar ficha</button>}
      {actionsContainer===undefined&&outputActions}
    </div>
    {actionsContainer===undefined&&outputFeedback}
    {record&&!record.id&&!loading&&<p className="text-muted">Esta sucursal aún no tiene una ficha guardada.</p>}
    {loading&&<p role="status">Cargando ficha…</p>}
    {error&&<div className="alert error" role="alert">{error}</div>}
    {record&&!loading&&<IntakeDocument general={record.general} confidential={record.confidential} canEditGeneral={false} canReadConfidential={record.can_read_confidential} canEditConfidential={false} busy={false} onGeneralChange={()=>{}} onConfidentialChange={()=>{}}/>}
  </section>;
}
