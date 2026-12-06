export const WORKSPACE_PARAMETER_KEYS=Object.freeze(['generationEngine','algorithmEngine','generationPreset','generationSampling','detailProtection','edgeProtection','cleanupStrength','preserveHighlights','preserveEyes','preserveMicroDetails','strokeProtection','accentProtection','maxColors','smartColorTolerance','colorTuning','pindouOptions']);
const strings=new Set(['generationEngine','algorithmEngine','generationPreset','generationSampling']);
const numbers=new Set(['detailProtection','edgeProtection','cleanupStrength','maxColors']);
const booleans=new Set(['preserveHighlights','preserveEyes','preserveMicroDetails','strokeProtection','accentProtection']);
const nativeNumbers=new Set(['mosaic','blur','sharpen','texture','colors','ditherAmt','brightness','contrast','saturation','gamma','bgTol','alphaTh']);
const nativeStrings=new Set(['sampleMode','algo','dither','bgColor']);
const plain=value=>value&&Object.getPrototypeOf(value)===Object.prototype;
const scalar=(key,value,str,num,bool)=>str.has(key)?typeof value==='string':num.has(key)?typeof value==='number'&&Number.isFinite(value):bool.has(key)?typeof value==='boolean':false;
/** Copy filters non-shared geometry/identity; strict application rejects them. Both validate accepted values. */
export function validateWorkspaceParameters(input,{strict=true}={}){
  if(!plain(input))throw new Error('共享参数格式无效');
  const out={};
  for(const key of Object.keys(input).sort()){
    if(!WORKSPACE_PARAMETER_KEYS.includes(key)){if(strict)throw new Error(`不支持共享参数：${key}`);continue;}
    const value=input[key];
    if(['smartColorTolerance','colorTuning','pindouOptions'].includes(key)){
      if(key==='pindouOptions'&&value===null){out[key]=null;continue;}
      if(!plain(value))throw new Error('共享参数格式无效');
      const accepted={};
      for(const sub of Object.keys(value).sort()){
        const known=key==='pindouOptions'?nativeStrings.has(sub)||nativeNumbers.has(sub)||sub==='bgRemove':key==='colorTuning'?['brightness','contrast','saturation'].includes(sub):['enabled','strength','policy'].includes(sub);
        if(!known){if(strict)throw new Error(`不支持共享参数：${key}.${sub}`);continue;}
        const item=value[sub],valid=key==='pindouOptions'?scalar(sub,item,nativeStrings,nativeNumbers,new Set(['bgRemove'])):key==='colorTuning'?typeof item==='number'&&Number.isFinite(item):sub==='enabled'?typeof item==='boolean':sub==='strength'?typeof item==='number'&&Number.isFinite(item)&&item>=0&&item<=100:item==='quality-first';
        if(!valid)throw new Error('共享参数字段或类型无效');accepted[sub]=item;
      }
      out[key]=accepted;
    }else{
      if(!scalar(key,value,strings,numbers,booleans))throw new Error('共享参数字段或类型无效');out[key]=value;
    }
  }
  return out;
}
