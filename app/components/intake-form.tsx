"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Check, ChevronLeft, FileText, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { confidentialFields, intakeGroups, type FamilyContact, type GeneralIntake, type IntakeField, type IntakeResponse } from '../../lib/intake-fields';

type SaveInput = {personId:string;branchId:string;general:GeneralIntake;confidential:Record<string,string>;canEditGeneral:boolean;canEditConfidential:boolean;confidentialChanged:boolean};
export function buildIntakeSavePayload(input:SaveInput) {
  if (!input.canEditGeneral) throw new Error('Tu cuenta solo permite consultar esta ficha.');
  return {person_id:input.personId,branch_id:input.branchId,general:input.general,
    ...(input.canEditConfidential && input.confidentialChanged ? {confidential:input.confidential} : {})};
}

const signaturePattern = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
function SignatureField({id,label,value,disabled,onChange}:{id:string;label:string;value:string;disabled:boolean;onChange:(value:string)=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const drawing=useRef(false);
  const [error,setError]=useState('');
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{setDirty(false);setError('');const context=canvas.current?.getContext('2d');context?.clearRect(0,0,600,200);},[value]);
  function position(e:PointerEvent<HTMLCanvasElement>) {
    const bounds=e.currentTarget.getBoundingClientRect();
    return {x:(e.clientX-bounds.left)*600/bounds.width,y:(e.clientY-bounds.top)*200/bounds.height};
  }
  function start(e:PointerEvent<HTMLCanvasElement>) {
    if(disabled)return;
    const context=canvas.current?.getContext('2d');if(!context)return;
    drawing.current=true;e.currentTarget.setPointerCapture(e.pointerId);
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
    if(!file||disabled)return;setError('');
    if(file.type!=='image/png'||file.size>2*1024*1024){setError('Selecciona una imagen PNG de hasta 2 MB.');return;}
    let bitmap:ImageBitmap|undefined;
    try {
      bitmap=await createImageBitmap(file);
      if(bitmap.width>4096||bitmap.height>4096){throw new Error('Reduce la imagen a un máximo de 4096 píxeles por lado.');}
      const target=document.createElement('canvas');target.width=600;target.height=200;
      const context=target.getContext('2d');if(!context)throw new Error('No se pudo procesar la firma.');
      const scale=Math.min(600/bitmap.width,200/bitmap.height,1);
      context.drawImage(bitmap,0,0,bitmap.width*scale,bitmap.height*scale);
      const data=target.toDataURL('image/png');if(data.length>50000)throw new Error('La imagen es demasiado compleja. Usa una imagen de la firma sin fondo.');
      onChange(data);
    } catch(e){setError(e instanceof Error?e.message:'No se pudo leer la firma.');}
    finally{bitmap?.close();}
  }
  return <div className="field wide" style={{marginTop:8}}>
    <span id={`${id}-label`}>{label}</span>
    {value && signaturePattern.test(value) ? <img src={value} alt={label+' registrada'} width={300} height={100} style={{objectFit:'contain',border:'1px solid #ddd',background:'#fff'}}/> : <small>Sin firma registrada</small>}
    {!disabled && <>
      <canvas ref={canvas} width={600} height={200} aria-labelledby={`${id}-label`} role="img" aria-description="Área de dibujo; también puedes cargar la firma desde un archivo PNG." onPointerDown={start} onPointerMove={move} onPointerUp={()=>{drawing.current=false;}} onPointerCancel={()=>{drawing.current=false;}} style={{maxWidth:'100%',width:600,height:160,border:'1px solid #b9b9b9',borderRadius:8,touchAction:'none',background:'#fff'}}/>
      <div className="button-row">
        <button type="button" className="btn secondary small" disabled={!dirty} onClick={store}>Usar este trazo</button>
        <button type="button" className="btn ghost small" onClick={()=>{canvas.current?.getContext('2d')?.clearRect(0,0,600,200);setDirty(false);setError('');}}>Limpiar trazo</button>
        {value&&<button type="button" className="btn ghost small" onClick={()=>onChange('')}>Quitar firma registrada</button>}
      </div>
      <label className="field"><span>Cargar {label.toLowerCase()} (PNG)</span><input id={id} type="file" accept="image/png" onChange={e=>{void upload(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label>
      {dirty&&<small>El trazo aún no está incorporado. Pulsa «Usar este trazo» antes de guardar la ficha.</small>}
    </>}
    {error&&<small className="inline-error" role="alert">{error}</small>}
  </div>;
}

function InputField({field,prefix,value,disabled,onChange}:{field:IntakeField;prefix:string;value:string;disabled:boolean;onChange:(value:string)=>void}) {
  const id=`${prefix}-${field.key}`;
  if(field.type==='signature')return <SignatureField id={id} label={field.label} value={value} disabled={disabled} onChange={onChange}/>;
  return <label className={'field '+(field.type==='textarea'?'wide':'')} htmlFor={id}>
    <span>{field.label}</span>
    {field.options?<select id={id} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}>{field.options.map(option=><option key={option} value={option}>{option||'Sin registrar'}</option>)}</select>:
      field.type==='textarea'?<textarea id={id} value={value} disabled={disabled} rows={3} maxLength={4000} onChange={e=>onChange(e.target.value)}/>:
      <input id={id} type={field.type||'text'} value={value} disabled={disabled} maxLength={500} onChange={e=>onChange(e.target.value)}/>}
  </label>;
}

type DocumentProps = {general:GeneralIntake;confidential:Record<string,string>|null;canEditGeneral:boolean;canReadConfidential:boolean;canEditConfidential:boolean;busy:boolean;onGeneralChange:(value:GeneralIntake)=>void;onConfidentialChange:(value:Record<string,string>)=>void};
const contactLabels:Record<keyof FamilyContact,string>={relationship:'Parentesco',name:'Nombre',phone:'Teléfono / celular',age:'Edad',email:'Correo electrónico',occupation:'Ocupación'};
export function IntakeDocument({general,confidential,canEditGeneral,canReadConfidential,canEditConfidential,busy,onGeneralChange,onConfidentialChange}:DocumentProps) {
  const disabled=!canEditGeneral||busy;
  const contacts=Array.isArray(general.family_contacts)?general.family_contacts:[];
  function changeContact(index:number,key:keyof FamilyContact,value:string) {onGeneralChange({...general,family_contacts:contacts.map((contact,i)=>i===index?{...contact,[key]:value}:contact)});}
  return <>
    {intakeGroups.map((group,index)=><details key={group.title} open={index===0} className="panel" style={{marginBottom:14,padding:16}}>
      <summary style={{cursor:'pointer',fontWeight:700,padding:'4px 0 12px'}}>{group.title}</summary>
      {group.title.startsWith('Compromiso')&&<p className="text-muted" style={{marginBottom:12}}>Datos y firmas del documento presentado. Registra únicamente firmas realizadas por sus participantes.</p>}
      <div className="form-grid">{group.fields.map(field=><InputField key={field.key} field={field} prefix="general" value={typeof general[field.key]==='string'?general[field.key] as string:''} disabled={disabled} onChange={value=>onGeneralChange({...general,[field.key]:value})}/>)}</div>
    </details>)}
    <details className="panel" style={{marginBottom:14,padding:16}}>
      <summary style={{cursor:'pointer',fontWeight:700,padding:'4px 0 12px'}}>Familiares y contactos ({contacts.length})</summary>
      <p className="text-muted">Padre, madre, cónyuge, apoderado u otros contactos. Hasta 10 personas.</p>
      {contacts.map((contact,index)=><fieldset key={index} style={{border:'1px solid #ddd',borderRadius:8,padding:12,margin:'12px 0'}}>
        <legend>Contacto {index+1}</legend><div className="form-grid">{(Object.keys(contactLabels) as (keyof FamilyContact)[]).map(key=><label className="field" key={key} htmlFor={`contact-${index}-${key}`}><span>{contactLabels[key]}</span><input id={`contact-${index}-${key}`} type={key==='email'?'email':key==='age'?'number':'text'} min={key==='age'?0:undefined} max={key==='age'?120:undefined} maxLength={250} value={contact[key]||''} disabled={disabled} onChange={e=>changeContact(index,key,e.target.value)}/></label>)}</div>
        {canEditGeneral&&<button type="button" className="btn ghost small" disabled={busy} onClick={()=>onGeneralChange({...general,family_contacts:contacts.filter((_,i)=>i!==index)})}><Trash2 size={15}/>Quitar contacto {index+1}</button>}
      </fieldset>)}
      {canEditGeneral&&<button type="button" className="btn secondary small" disabled={busy||contacts.length>=10} onClick={()=>onGeneralChange({...general,family_contacts:[...contacts,{relationship:'',name:'',phone:'',age:'',email:'',occupation:''}]})}><Plus size={15}/>Agregar familiar</button>}
    </details>
    {canReadConfidential&&<details className="panel" style={{marginBottom:14,padding:16,borderColor:'#BD2229'}}>
      <summary style={{cursor:'pointer',fontWeight:700,padding:'4px 0 12px'}}>Información confidencial</summary>
      <div className="info-box" style={{marginBottom:14}}><ShieldCheck size={20}/><p>{canEditConfidential?'Acceso administrativo. Registra solo información proporcionada para este expediente.':'Consulta autorizada para esta sucursal. La edición está reservada al administrador.'}</p></div>
      <details className="info-box" style={{display:'block',marginBottom:14}}><summary>Referencia al formulario original</summary><p>Transcripción para cotejar el documento. Estos rótulos no clasifican a la persona ni constituyen diagnósticos. Registra únicamente información voluntaria y pertinente. «SECTORIO» se conserva sin interpretación.</p><p><strong>Causas pendientes:</strong> DEUDA · JUICIO · POLICIA · AJUSTE DE CUENTA.</p><p><strong>Antecedentes médicos:</strong> MEDICAMENTOS QUE CAUSEN ALERGIAS DE GRAVEDAD · TBC · ENFERMEDADES VENERIAS · VIH U OTROS.</p><p><strong>Texto del apartado D:</strong> NARCOTRAFICO · TERRORISMO · VIOLACION · INCESTO · HOMICIDA · BRUJERIA · HOMOSEXUALISMO · SUICIDA · ZOOFILIA · NECROFILIA · PEDOFILIA · PORNOGRAFIA · LUDOPATIA · SECTORIO · TRATAMIENTO.</p></details>
      <div className="form-grid">{confidentialFields.map(field=><InputField key={field.key} field={field} prefix="confidential" value={confidential?.[field.key]||''} disabled={!canEditConfidential||busy} onChange={value=>onConfidentialChange({...confidential,[field.key]:value})}/>)}</div>
    </details>}
  </>;
}

type IntakeFormProps = {person:{id:string;first_name:string;last_name:string;cedula:string};branches:{id:string;name:string}[];canEditGeneral:boolean;initialBranchId?:string|null;onBack:()=>void;onSaved:()=>void};
export default function IntakeForm({person,branches,canEditGeneral,initialBranchId,onBack,onSaved}:IntakeFormProps) {
  const [branchId,setBranchId]=useState(()=>branches.some(branch=>branch.id===initialBranchId)?initialBranchId!:branches.length===1?branches[0].id:'');
  const [loaded,setLoaded]=useState<{branchId:string;data:IntakeResponse}|null>(null);
  const [general,setGeneral]=useState<GeneralIntake>({family_contacts:[]});
  const [confidential,setConfidential]=useState<Record<string,string>>({});
  const [confidentialChanged,setConfidentialChanged]=useState(false);
  const [loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [reload,setReload]=useState(0);
  const sequence=useRef(0),savingNow=useRef(false),saveAbort=useRef<AbortController|null>(null);
  const record=loaded?.branchId===branchId?loaded.data:null;
  useEffect(()=>()=>{saveAbort.current?.abort();},[]);
  useEffect(()=>{
    const controller=new AbortController(),current=++sequence.current;
    setLoaded(null);setGeneral({family_contacts:[]});setConfidential({});setConfidentialChanged(false);setError('');setNotice('');
    if(!branchId||!branches.some(branch=>branch.id===branchId)){setLoading(false);return()=>controller.abort();}
    setLoading(true);
    void fetch(`/api/intake?${new URLSearchParams({person_id:person.id,branch_id:branchId})}`,{cache:'no-store',signal:controller.signal})
      .then(async response=>{const data=await response.json() as IntakeResponse & {error?:string};if(!response.ok)throw new Error(data.error||'No se pudo cargar la ficha.');return data as IntakeResponse;})
      .then(data=>{if(current!==sequence.current||controller.signal.aborted)return;setLoaded({branchId,data});setGeneral({...data.general,family_contacts:data.general?.family_contacts||[]});setConfidential(data.can_read_confidential?data.confidential||{}:{});})
      .catch(cause=>{if(!controller.signal.aborted&&current===sequence.current)setError(cause instanceof Error?cause.message:'No se pudo cargar la ficha.');})
      .finally(()=>{if(!controller.signal.aborted&&current===sequence.current)setLoading(false);});
    return()=>{controller.abort();};
  },[person.id,branchId,reload,branches.map(branch=>branch.id).join(',')]);
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(!record||loading||savingNow.current||!canEditGeneral)return;
    const current=sequence.current;saveAbort.current=new AbortController();savingNow.current=true;setSaving(true);setError('');setNotice('');
    try {
      const payload=buildIntakeSavePayload({personId:person.id,branchId,general,confidential,canEditGeneral,canEditConfidential:record.can_edit_confidential,confidentialChanged});
      const response=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'intake.save',payload}),signal:saveAbort.current.signal});
      const data=await response.json() as {error?:string};if(!response.ok){if(response.status===401||response.status===403){setLoaded(null);setConfidential({});}throw new Error(data.error||'No se pudo guardar la ficha.');}
      if(current===sequence.current){setConfidentialChanged(false);setNotice('Ficha guardada.');onSaved();}
    }catch(cause){if(!saveAbort.current?.signal.aborted)setError(cause instanceof Error?cause.message:'No se pudo guardar la ficha.');}
    finally{savingNow.current=false;setSaving(false);}
  }
  return <section style={{padding:'0 24px 24px'}} aria-labelledby="intake-title">
    <div className="panel-heading"><div><h3 id="intake-title"><FileText size={18}/> Ficha de ingreso</h3><p>{person.first_name} {person.last_name} · Cédula {person.cedula}</p></div><button type="button" className="btn ghost small" disabled={saving} onClick={onBack}><ChevronLeft size={16}/>Volver al historial</button></div>
    <label className="field" htmlFor="intake-branch"><span>Sucursal de la ficha</span><select id="intake-branch" value={branchId} disabled={saving} onChange={e=>setBranchId(e.target.value)}><option value="">Selecciona una sucursal</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
    {!branches.length&&<p className="text-muted">No tienes sucursales asignadas para consultar esta ficha.</p>}
    {branchId&&<div className="button-row" style={{margin:'12px 0'}}><button type="button" className="btn ghost small" disabled={saving||loading} onClick={()=>setReload(value=>value+1)}><RefreshCw size={15}/>Actualizar ficha</button></div>}
    {loading&&<p role="status">Cargando ficha…</p>}
    {error&&<div className="alert error" role="alert">{error}</div>}
    {notice&&<div className="alert" role="status">{notice}</div>}
    {record&&!loading&&<form onSubmit={save}>
      <p className="text-muted" style={{margin:'12px 0'}}>Los datos complementarios son opcionales. Nombres, cédula, edad, ocupación y fotografía se administran desde el expediente.</p>
      <IntakeDocument general={general} confidential={confidential} canEditGeneral={canEditGeneral} canReadConfidential={record.can_read_confidential} canEditConfidential={record.can_edit_confidential&&canEditGeneral} busy={saving} onGeneralChange={setGeneral} onConfidentialChange={value=>{setConfidential(value);setConfidentialChanged(true);}}/>
      {canEditGeneral?<button type="submit" className="btn" disabled={saving}>{saving?<RefreshCw className="spin" size={17}/>:<Check size={17}/>} {saving?'Guardando…':'Guardar ficha'}</button>:<p className="text-muted">Tu cuenta tiene acceso de consulta.</p>}
    </form>}
  </section>;
}
