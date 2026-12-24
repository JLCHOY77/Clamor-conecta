/** Explicit date ordering avoids locale-dependent MM/DD rendering. */
export function operationalDate(value: string | null | undefined, zone = "America/Panama", includeTime = true): string {
  if (!value) return "Pendiente";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) return dateOnly[3]+"/"+dateOnly[2]+"/"+dateOnly[1];
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return value;
  const p = zonedParts(instant, zone);
  return p.day+"/"+p.month+"/"+p.year+(includeTime ? " "+p.hour+":"+p.minute : "");
}
function zonedParts(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, numberingSystem: "latn", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  return Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value])) as Record<string, string>;
}
export function localDateTime(value: string | null | undefined, zone: string): string {
  if (!value) return "";
  const p = zonedParts(new Date(value), zone);
  return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":"+p.second;
}
function wallClock(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) throw new Error("Revisa la fecha y hora.");
  const withSeconds = value.length === 16 ? value+":00" : value;
  const n = Date.parse(withSeconds+"Z");
  if (!Number.isFinite(n)) throw new Error("Revisa la fecha y hora.");
  return n;
}
export function localToInstant(value: string, zone: string): string {
  const target = wallClock(value);
  let instant = target;
  for (let i = 0; i < 4; i++) {
    const shown = wallClock(localDateTime(new Date(instant).toISOString(), zone)) + ((instant % 1000 + 1000) % 1000);
    const delta = target - shown;
    if (!delta) return new Date(instant).toISOString();
    instant += delta;
  }
  throw new Error("La fecha y hora no existen en la zona horaria seleccionada.");
}
/** Native inputs display seconds; untouched fields retain original milliseconds. */
export function correctedInstant(value: string, original: string | null | undefined, zone: string): string {
  if (original && wallClock(value) === wallClock(localDateTime(original, zone))) return original;
  return localToInstant(value, zone);
}
export function reportQuery({
  format, report, search = "", branch = "", from = "", to = "", person = "",
}: {
  format: string; report: string; search?: string; branch?: string; from?: string; to?: string; person?: string;
}): string {
  const q = new URLSearchParams({ report, format });
  if (search.trim()) q.set("q", search.trim());
  if (branch) q.set("branch", branch);
  if (!["people", "present"].includes(report)) {
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    q.set("dateField", report === "exits" ? "exit" : "entry");
  }
  if (report === "history" && person) q.set("person", person);
  return q.toString();
}
export function spanishError(error: unknown): string {
  if (error instanceof TypeError || error instanceof Error && /failed to fetch|fetch failed|networkerror|load failed|network request failed/i.test(error.message)) {
    return "No se pudo conectar con el sistema. Revisa tu conexión e inténtalo de nuevo.";
  }
  return error instanceof Error ? error.message : "No se pudo completar la solicitud. Inténtalo de nuevo.";
}

export async function prepareRegistrationPhoto(file:File):Promise<File> {
 const maxInput=5*1024*1024, maxUpload=3*1024*1024;
 if(!file.size||file.size>maxInput||!['image/jpeg','image/png','image/webp'].includes(file.type)){
  throw new Error('Selecciona una imagen JPG, PNG o WebP de hasta 5 MB.');
 }
 if(file.size<=maxUpload)return file;
 // Leave room for the form data and the hosting request envelope.
 const bytes=new Uint8Array(await file.arrayBuffer());
 const view=new DataView(bytes.buffer), decoder=new TextDecoder();
 const tag=(offset:number)=>decoder.decode(bytes.subarray(offset,offset+4));
 const jpeg=file.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const png=file.type==='image/png'&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a;
 const webp=file.type==='image/webp'&&tag(0)==='RIFF'&&tag(8)==='WEBP';
 if(!jpeg&&!png&&!webp)throw new Error('No se pudo leer la fotografía.');
 if(webp&&tag(12)==='VP8X'&&(bytes[20]&2))throw new Error('Selecciona una fotografía estática.');
 if(png){
  for(let offset=8;offset+12<=bytes.length;offset+=12+view.getUint32(offset)){
   const kind=tag(offset+4);
   if(kind==='acTL')throw new Error('Selecciona una fotografía estática.');
   if(kind==='IDAT')break;
  }
 }
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw new Error('No se pudo leer la fotografía.');}
 try{
  if(bitmap.width>4096||bitmap.height>4096)throw new Error('Reduce la fotografía a un máximo de 4096 píxeles por lado.');
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');
  if(!context)throw new Error('No se pudo preparar la fotografía.');
  context.fillStyle='white';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const reduced=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82));
  if(!reduced||reduced.type!=='image/jpeg'||!reduced.size||reduced.size>maxUpload){
   throw new Error('No se pudo reducir la fotografía. Selecciona una imagen más pequeña.');
  }
  return new File([reduced],'fotografia.jpg',{type:'image/jpeg'});
 }finally{bitmap.close();}
}
