// Bounded structural validation before a private object can replace a photograph.
const MAX_SIDE=4096,MAX_PIXELS=16_777_216,MAX_RAW=64*1024*1024;
const dimensions=(w:number,h:number)=>w>0&&h>0&&w<=MAX_SIDE&&h<=MAX_SIDE&&w*h<=MAX_PIXELS;
const ascii=(b:Uint8Array,a:number,n:number)=>String.fromCharCode(...b.subarray(a,a+n));
const u16=(b:Uint8Array,a:number)=>b[a]*256+b[a+1];
const le16=(b:Uint8Array,a:number)=>b[a]+b[a+1]*256;
const le24=(b:Uint8Array,a:number)=>le16(b,a)+b[a+2]*65536;
const u32=(b:Uint8Array,a:number)=>(b[a]*0x1000000+(b[a+1]<<16)+(b[a+2]<<8)+b[a+3])>>>0;
const le32=(b:Uint8Array,a:number)=>(b[a]+b[a+1]*256+b[a+2]*65536+b[a+3]*0x1000000)>>>0;
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc(b:Uint8Array,start:number,end:number){let c=0xffffffff;for(let i=start;i<end;i++)c=crcTable[(c^b[i])&255]^(c>>>8);return(c^0xffffffff)>>>0;}
async function png(b:Uint8Array):Promise<boolean>{
 if(b.length<57||ascii(b,0,8)!=='\x89PNG\r\n\x1a\n')return false;
 let at=8,width=0,height=0,depth=0,color=0,interlace=0,hasHeader=false,hasPalette=false,hasData=false,endedData=false,ended=false;
 const idat:Uint8Array[]=[];let compressed=0,chunks=0;
 while(at<b.length){if(++chunks>4096||at+12>b.length)return false;const size=u32(b,at),name=ascii(b,at+4,4),end=at+8+size;if(end+4>b.length||!/^[A-Za-z]{4}$/.test(name)||crc(b,at+4,end)!==u32(b,end))return false;
  if(!hasHeader&&name!=='IHDR')return false;
  if(name==='IHDR'){if(hasHeader||size!==13)return false;hasHeader=true;width=u32(b,at+8);height=u32(b,at+12);depth=b[at+16];color=b[at+17];interlace=b[at+20];if(!dimensions(width,height)||b[at+18]!==0||b[at+19]!==0||interlace>1||!({0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]} as Record<number,number[]>)[color]?.includes(depth))return false;}
  else if(name==='PLTE'){if(hasPalette||hasData||size===0||size%3||size>768||color===0||color===4||(color===3&&size/3>2**depth))return false;hasPalette=true;}
  else if(name==='IDAT'){if(endedData||(color===3&&!hasPalette))return false;hasData=true;idat.push(b.subarray(at+8,end));compressed+=size;}
  else if(name==='IEND'){if(size!==0||!hasData||end+4!==b.length)return false;ended=true;break;}
  else{if(name==='acTL'||name==='fcTL'||name==='fdAT')return false;if(name[0]===name[0].toUpperCase())return false;if(hasData)endedData=true;}
  at=end+4;
 }
 if(!ended||!compressed)return false;
 const channels=({0:1,2:3,3:1,4:2,6:4} as Record<number,number>)[color];const bits=channels*depth;
 const passes=interlace?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]];
 const rowSizes:number[]=[];let expected=0;
 for(const [x,y,dx,dy]of passes){const w=Math.max(0,Math.ceil((width-x)/dx)),h=Math.max(0,Math.ceil((height-y)/dy));if(w===0||h===0)continue;const stride=1+Math.ceil(w*bits/8);expected+=stride*h;if(expected>MAX_RAW)return false;for(let i=0;i<h;i++)rowSizes.push(stride);}
 const bytes=new Uint8Array(compressed);let offset=0;for(const part of idat){bytes.set(part,offset);offset+=part.length;}
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));const reader=stream.getReader();let received=0,row=0,nextFilter=0;
 try{while(true){const r=await reader.read();if(r.done)break;if(received+r.value.length>expected)return false;for(let i=0;i<r.value.length;i++){if(received+i===nextFilter){if(r.value[i]>4)return false;nextFilter+=rowSizes[row++];}}received+=r.value.length;}return received===expected&&row===rowSizes.length;}catch{return false;}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
function jpeg(b:Uint8Array):boolean{
 if(b.length<32||b[0]!==255||b[1]!==216)return false;let at=2,frame=false,scans=0;const components=new Set<number>(),quant=new Set<number>(),dc=new Set<number>(),ac=new Set<number>();let frameQuant:number[]=[];
 while(at<b.length){if(b[at++]!==255)return false;while(b[at]===255)at++;const marker=b[at++];if(marker===217)return frame&&scans>0&&at===b.length&&frameQuant.every(q=>quant.has(q));if(marker===216||marker===0||marker>=208&&marker<=215||at+2>b.length)return false;const len=u16(b,at),end=at+len;if(len<2||end>b.length)return false;const start=at+2;
  if(marker===219){let p=start;while(p<end){const info=b[p++],precision=info>>4,id=info&15;if(precision>1||id>3)return false;const n=64*(precision+1);if(p+n>end)return false;for(let k=p;k<p+n;k+=precision+1)if(precision?u16(b,k)===0:b[k]===0)return false;quant.add(id);p+=n;}if(p!==end)return false;}
  else if(marker===196){let p=start;while(p<end){const info=b[p++],kind=info>>4,id=info&15;if(kind>1||id>3||p+16>end)return false;let symbols=0,space=1;for(let i=0;i<16;i++){symbols+=b[p+i];space=space*2-b[p+i];if(space<0)return false;}p+=16;if(symbols===0||symbols>256||p+symbols>end)return false;(kind?ac:dc).add(id);p+=symbols;}if(p!==end)return false;}
  else if([192,193,194].includes(marker)){if(frame||len<11||b[start]!==8)return false;const h=u16(b,start+1),w=u16(b,start+3),n=b[start+5];if(!dimensions(w,h)||![1,3,4].includes(n)||len!==8+3*n)return false;for(let i=0;i<n;i++){const p=start+6+i*3,id=b[p],sampling=b[p+1],q=b[p+2];if(components.has(id)||(sampling>>4)<1||(sampling>>4)>4||(sampling&15)<1||(sampling&15)>4||q>3)return false;components.add(id);frameQuant.push(q);}frame=true;}
  else if(marker===218){if(!frame)return false;const n=b[start];if(n<1||n>components.size||len!==6+2*n)return false;const ss=b[end-3],se=b[end-2],approx=b[end-1];if(ss>se||se>63||(approx>>4)>13||(approx&15)>13)return false;const selected=new Set<number>();for(let i=0;i<n;i++){const id=b[start+1+i*2],tables=b[start+2+i*2];if(!components.has(id)||selected.has(id)||(tables>>4)>3||(tables&15)>3||ss===0&&!dc.has(tables>>4)||se>0&&!ac.has(tables&15))return false;selected.add(id);}at=end;let entropy=0;while(at<b.length){if(b[at]!==255){at++;entropy++;continue;}const begin=at++;while(b[at]===255)at++;const code=b[at];if(code===0){at++;entropy++;continue;}if(code>=208&&code<=215){at++;continue;}at=begin;break;}if(!entropy||at>=b.length)return false;scans++;continue;}
  else if(marker===221){if(len!==4)return false;}
  else if(!(marker>=224&&marker<=239)&&marker!==254)return false;
  at=end;
 }
 return false;
}
function webp(b:Uint8Array):boolean{
 if(b.length<26||ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WEBP'||le32(b,4)!==b.length-8)return false;
 let at=12,frames=0,extended=false,canvasW=0,canvasH=0,frameW=0,frameH=0,alpha:Uint8Array|null=null,alphaFlag=false;const seen=new Set<string>();
 while(at<b.length){if(at+8>b.length)return false;const name=ascii(b,at,4),size=le32(b,at+4),start=at+8,end=start+size,padded=end+(size&1);if(padded>b.length||size===0||(size&1&&b[end]!==0)||seen.has(name))return false;seen.add(name);
  if(name==='VP8X'){if(at!==12||size!==10||(b[start]&~0x3e)!==0||(b[start]&2)!==0||b[start+1]||b[start+2]||b[start+3])return false;extended=true;alphaFlag=!!(b[start]&16);canvasW=le24(b,start+4)+1;canvasH=le24(b,start+7)+1;if(!dimensions(canvasW,canvasH))return false;}
  else if(name==='VP8 '){if(++frames!==1||size<12)return false;const tag=le24(b,start),partition=tag>>>5;if((tag&1)!==0||((tag>>1)&7)>3||(tag&16)===0||ascii(b,start+3,3)!=='\x9d\x01\x2a'||partition<1||10+partition>=size)return false;const ws=le16(b,start+6),hs=le16(b,start+8);if(ws>>14||hs>>14)return false;frameW=ws&0x3fff;frameH=hs&0x3fff;if(!dimensions(frameW,frameH))return false;}
  else if(name==='VP8L'){if(++frames!==1||size<6||b[start]!==47||alpha)return false;const bits=le32(b,start+1);if(bits>>>29)return false;frameW=(bits&0x3fff)+1;frameH=((bits>>>14)&0x3fff)+1;if(!dimensions(frameW,frameH))return false;}
  else if(name==='ALPH'){if(!extended||frames||size<2)return false;const flags=b[start];if((flags&3)>1||((flags>>4)&3)>1||(flags&192)!==0)return false;alpha=b.subarray(start,end);}
  else if(!['ICCP','EXIF','XMP '].includes(name)||!extended)return false;
  at=padded;
 }
 if(frames!==1||at!==b.length)return false;if(extended&&(canvasW!==frameW||canvasH!==frameH))return false;if(alpha&&(!alphaFlag||((alpha[0]&3)===0&&alpha.length!==frameW*frameH+1)))return false;return true;
}
export async function validatedImageType(bytes:Uint8Array):Promise<string|null>{
 if(bytes.length>5*1024*1024)return null;
 try{if(await png(bytes))return'image/png';if(jpeg(bytes))return'image/jpeg';if(webp(bytes))return'image/webp';}catch{return null;}return null;
}
