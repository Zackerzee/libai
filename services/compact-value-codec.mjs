import {isCompactGrid,cloneCompactGrid,compactGridData,createCompactGrid} from './compact-grid.mjs';

/** Storage envelope: __libmsCompactGrid=1, width/height, palette and either
 * encoding='int32' with transferable-safe indices, or JSON-safe little-endian
 * base64 bytes (raw indices or [index, positive run length] pairs).
 * Ordinary small grids and plain values retain their existing contract.
 */
const FLAG='__libmsCompactGrid';
const isPlain=value=>value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const dimension=(width,height)=>{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>5000||height>5000||width*height>25_000_000)throw new RangeError('紧凑存档尺寸无效');
 return width*height;
};
function base64(bytes){
 const parts=[];
 for(let at=0;at<bytes.length;at+=32768)parts.push(String.fromCharCode(...bytes.subarray(at,at+32768)));
 return btoa(parts.join(''));
}
function readBase64(value,maxBytes){
 if(typeof value!=='string'||value.length>4*Math.ceil(maxBytes/3)||value.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw new RangeError('紧凑存档编码无效');
 let binary;try{binary=atob(value);}catch{throw new RangeError('紧凑存档编码无效');}
 if(binary.length>maxBytes)throw new RangeError('紧凑存档数据过大');
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
function pack(indices){
 let runs=0;for(let at=0;at<indices.length;){const value=indices[at++];while(at<indices.length&&indices[at]===value)at++;runs++;}
 const rle=runs*2<indices.length;
 const bytes=new Uint8Array((rle?runs*2:indices.length)*4),view=new DataView(bytes.buffer);
 if(rle){let out=0;for(let at=0;at<indices.length;){const start=at,value=indices[at++];while(at<indices.length&&indices[at]===value)at++;view.setInt32(out,value,true);view.setInt32(out+4,at-start,true);out+=8;}}
 else for(let at=0;at<indices.length;at++)view.setInt32(at*4,indices[at],true);
 return {encoding:rle?'rle-int32-le-base64':'int32-le-base64',data:base64(bytes)};
}
function unpack(record){
 const n=dimension(record.width,record.height);
 if(!Array.isArray(record.palette)||record.palette.length>25_000_000)throw new RangeError('紧凑存档色板无效');
 let indices;
 if(record.encoding==='int32'){
  if(!(record.indices instanceof Int32Array)||record.indices.length!==n)throw new RangeError('紧凑存档索引无效');
  indices=record.indices.slice();
 }else if(record.encoding==='int32-le-base64'||record.encoding==='rle-int32-le-base64'){
  const bytes=readBase64(record.data,n*4),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(record.encoding==='int32-le-base64'){
   if(bytes.length!==n*4)throw new RangeError('紧凑存档索引长度无效');
   indices=new Int32Array(n);for(let at=0;at<n;at++)indices[at]=view.getInt32(at*4,true);
  }else{
   if(!bytes.length||bytes.length%8)throw new RangeError('紧凑存档游程无效');
   // Validate all runs before allocating the full output buffer.
   let total=0;for(let at=0;at<bytes.length;at+=8){const value=view.getInt32(at,true),count=view.getInt32(at+4,true);if(value< -1||value>=record.palette.length||count<1||total+count>n)throw new RangeError('紧凑存档游程无效');total+=count;}
   if(total!==n)throw new RangeError('紧凑存档游程长度无效');
   indices=new Int32Array(n);let out=0;for(let at=0;at<bytes.length;at+=8){const value=view.getInt32(at,true),count=view.getInt32(at+4,true);indices.fill(value,out,out+count);out+=count;}
  }
 }else throw new RangeError('紧凑存档版本或编码不兼容');
 return createCompactGrid({width:record.width,height:record.height,palette:record.palette,indices,copy:false});
}
function transform(value,mode,options,seen=new Map()){
 if(value===null||typeof value!=='object')return value;
 if(seen.has(value))return seen.get(value);
 if(isCompactGrid(value)){
  if(mode==='clone'||mode==='decode'){const result=cloneCompactGrid(value);seen.set(value,result);return result;}
  const {width,height,indices,palette}=compactGridData(value);
  const result={[FLAG]:1,width,height,palette:structuredClone(palette),...(options.json?pack(indices):{encoding:'int32',indices:indices.slice()})};seen.set(value,result);return result;
 }
 if(mode==='decode'&&Object.hasOwn(value,FLAG)){
  if(value[FLAG]!==1)throw new RangeError('紧凑存档版本不兼容');
  const result=unpack(value);seen.set(value,result);return result;
 }
 if(Array.isArray(value)){const result=new Array(value.length);seen.set(value,result);for(let i=0;i<value.length;i++)if(i in value)result[i]=transform(value[i],mode,options,seen);return result;}
 if(value instanceof Map){const result=new Map();seen.set(value,result);for(const[k,v]of value)result.set(transform(k,mode,options,seen),transform(v,mode,options,seen));return result;}
 if(value instanceof Set){const result=new Set();seen.set(value,result);for(const v of value)result.add(transform(v,mode,options,seen));return result;}
 if(isPlain(value)){const result=Object.create(Object.getPrototypeOf(value));seen.set(value,result);for(const[k,v]of Object.entries(value))Object.defineProperty(result,k,{value:transform(v,mode,options,seen),writable:true,enumerable:true,configurable:true});return result;}
 const result=structuredClone(value);seen.set(value,result);return result;
}
export const cloneCompactValue=value=>transform(value,'clone',{});
export const encodeCompactValue=(value,options={})=>transform(value,'encode',options);
export const decodeCompactValue=value=>transform(value,'decode',{});

/** Binary storage budget estimate: count index buffers, never their JSON expansion.
 * Shared references count once, as they do in structured cloning.
 */
export function compactValueByteLength(value){
 const seen=new Set(),utf8=new TextEncoder();
 const count=value=>{
  if(value===null)return 4;
  if(typeof value!=='object')return utf8.encode(JSON.stringify(value)??'null').byteLength;
  if(seen.has(value))return 0;seen.add(value);
  if(isCompactGrid(value)){const data=compactGridData(value);return data.indices.byteLength+128+count(data.palette);}
  if(ArrayBuffer.isView(value))return value.byteLength;
  if(value instanceof ArrayBuffer)return value.byteLength;
  if(Array.isArray(value))return 2+value.reduce((sum,entry)=>sum+count(entry)+1,0);
  if(value instanceof Map)return 16+[...value].reduce((sum,[key,entry])=>sum+count(key)+count(entry)+2,0);
  if(value instanceof Set)return 16+[...value].reduce((sum,entry)=>sum+count(entry)+1,0);
  if(value instanceof Date)return 32;
  if(isPlain(value))return 2+Object.entries(value).reduce((sum,[key,entry])=>sum+utf8.encode(JSON.stringify(key)).byteLength+count(entry)+2,0);
  return value.size??64;
 };
 return count(value);
}
