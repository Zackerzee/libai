// Ground, left light, middle hue, right shade. Shared by swatches and PNG.
export const nightThemes = [
  ['horizon','暮霞','#0D0614','#D7B7A6','#C64A9E','#4F6A7E'],
  ['solar','日出','#08080B','#F4D5A6','#D6652E','#212D52'],
  ['velvet','酒红','#0A070A','#CFA06A','#9A2E4B','#3E254D'],
  ['arctic','极夜','#060B10','#BBE9F4','#2B8B84','#243D78'],
  ['rose','蔷薇','#0D080B','#F0D5D4','#B55B72','#493148'],
  ['kyoto','青瓷','#0A0D0E','#E8D5B8','#5B8A85','#273852'],
  ['glacier','冰紫','#080912','#DDE4F4','#7C6EB8','#2A436E'],
  ['copper','赤铜','#0B0807','#EDD4BA','#B5633A','#472B24'],
  ['jade','翡翠','#060D0C','#D4EAE0','#2E7D6B','#18364A'],
  ['titanium','钛银','#07080A','#E6E4DF','#8E8B86','#3A4654'],
].map(([id,label,...colors])=>({id:'night-'+id,label,colors}));

export function paintNight(ctx,{width,height},theme){
  const [ground,light,hue,shade]=theme.colors;
  ctx.save();
  ctx.scale(width,height);
  function wash(gradient,stops){
    for(const [at,color] of stops) gradient.addColorStop(at,color);
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,1,1);
  }
  wash(ctx.createLinearGradient(0,0,1,0),[[0,light],[.48,hue],[1,shade]]);
  wash(ctx.createRadialGradient(0,.8,0,0,.8,1.16),[[0,light+'b0'],[.55,light+'40'],[1,light+'00']]);
  wash(ctx.createRadialGradient(.95,.76,0,.95,.76,.88),[[0,shade+'68'],[1,shade+'00']]);
  wash(ctx.createLinearGradient(0,0,0,1),[
    [0,ground],[.23,ground+'fd'],[.32,ground+'f6'],[.42,ground+'df'],
    [.52,ground+'b4'],[.64,ground+'70'],[.74,ground+'32'],
    [.81,ground+'15'],[.88,ground+'1d'],[1,ground+'40']
  ]);
  ctx.restore();
}
