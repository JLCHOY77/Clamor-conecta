import assert from 'node:assert/strict';
import {PDFDocument,PDFName,PDFDict,PDFArray,PDFRawStream,decodePDFRawStream} from 'pdf-lib';

// Inspector for the embedded Type0 fonts and simple drawing operators emitted by
// our PDF library. Unsupported text operators fail loudly instead of being skipped.
export async function inspectPdf(bytes) {
 const pdf=await PDFDocument.load(bytes),fontCache=new Map();
 const decode=ref=>Buffer.from(decodePDFRawStream(pdf.context.lookup(ref,PDFRawStream)).decode()).toString();
 function fontData(ref) {
  const key=ref.toString();if(fontCache.has(key))return fontCache.get(key);
  const font=pdf.context.lookup(ref,PDFDict),map=new Map(),widths=new Map();
  const cmap=decode(font.get(PDFName.of('ToUnicode')));
  for(const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))for(const pair of block[1].matchAll(/<([\dA-F]+)>\s*<([\dA-F]+)>/gi)) {
   assert.equal(pair[2].length%4,0);
   map.set(parseInt(pair[1],16),String.fromCharCode(...pair[2].match(/.{4}/g).map(hex=>parseInt(hex,16))));
  }
  assert.ok(map.size,'embedded font has a Unicode map');
  const descendant=font.lookup(PDFName.of('DescendantFonts'),PDFArray).lookup(0,PDFDict);
  const array=descendant.lookup(PDFName.of('W'),PDFArray);
  for(let i=0;i<array.size();) {
   const first=array.lookup(i++).asNumber(),next=array.lookup(i++);
   if(next instanceof PDFArray)for(let j=0;j<next.size();j++)widths.set(first+j,next.lookup(j).asNumber());
   else {const width=array.lookup(i++).asNumber();for(let n=first;n<=next.asNumber();n++)widths.set(n,width);}
  }
  const data={map,widths,defaultWidth:descendant.lookup(PDFName.of('DW'))?.asNumber()??1000};fontCache.set(key,data);return data;
 }
 const pages=pdf.getPages().map(page=>{
  const contents=page.node.Contents(),refs=contents instanceof PDFArray?contents.asArray():[contents];
  const stream=refs.map(decode).join('\n'),fonts=page.node.Resources().lookup(PDFName.of('Font'),PDFDict),texts=[],lines=[];
  for(const block of stream.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
   const content=block[1],font=content.match(/\/(\S+)\s+([\d.]+)\s+Tf/),position=content.match(/1 0 0 1 ([-\d.]+) ([-\d.]+) Tm/),show=content.match(/<([\dA-F]*)>\s+Tj/i);
   assert.ok(font&&position&&show,'supported text operation');assert.equal((content.match(/\bTj\b/g)||[]).length,1);assert.ok(!/\bTJ\b/.test(content));
   const data=fontData(fonts.get(PDFName.of(font[1]))),ids=show[1].match(/.{4}/g)||[],size=Number(font[2]);
   assert.equal(show[1].length%4,0);
   let text='',width=0;
   for(const id of ids){const n=parseInt(id,16);assert.ok(data.map.has(n),'mapped glyph');text+=data.map.get(n);width+=data.widths.get(n)??data.defaultWidth;}
   texts.push({text,x:Number(position[1]),y:Number(position[2]),width:width*size/1000,size});
  }
  for(const block of stream.matchAll(/\bq\b([\s\S]*?)\bQ\b/g)) {
   const draw=block[1],segment=draw.match(/([-\d.]+) ([-\d.]+) m\s+([-\d.]+) ([-\d.]+) l\s+S\b/);
   if(!segment)continue;
   const thickness=draw.match(/([\d.]+) w/),color=draw.match(/([\d.]+) ([\d.]+) ([\d.]+) RG/);
   assert.ok(thickness&&color,'stroke has visible geometry and colour');assert.ok(!/\bgs\b/.test(draw),'no uninspected stroke opacity');
   lines.push({x1:Number(segment[1]),y1:Number(segment[2]),x2:Number(segment[3]),y2:Number(segment[4]),thickness:Number(thickness[1]),color:color.slice(1).map(Number)});
  }
  return {width:page.getWidth(),height:page.getHeight(),texts,lines};
 });
 return {pages,text:pages.flatMap(page=>page.texts.map(item=>item.text)).join('\n')};
}
