const pattern=/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/;
export function username(value:unknown,required=true):string|null {
 if(!required&&(value===undefined||value===null||value===''))return null;
 if(typeof value!=='string'||!pattern.test(value.trim()))throw Object.assign(new Error('El nombre de acceso debe tener de 3 a 32 letras, números, puntos, guiones o guiones bajos; comienza por letra o número.'),{status:400,name:'UsernameValidationError'});
 return value.trim();
}
export function ownerUsername():string|null{return username(process.env.CLAMOR_OWNER_USERNAME,false);}
export function assertUsernameOwner(value:string|null,email:string){
 const reserved=ownerUsername();
 if(value&&reserved&&value.toLowerCase()===reserved.toLowerCase()&&email.toLowerCase().trim()!==process.env.CLAMOR_OWNER_EMAIL?.toLowerCase().trim())throw Object.assign(new Error('Este nombre de acceso está reservado al propietario.'),{status:400,name:'UsernameValidationError'});
}
