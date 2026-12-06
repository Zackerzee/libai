from PIL import Image
import json, math
from pathlib import Path
p=Path('/tmp/contour-production'); src=Image.open(p/'source.png').convert('RGB')
def lum(c):return .2126*c[0]+.7152*c[1]+.0722*c[2]
def interp(anchors,x):
 for (a,y),(b,z) in zip(anchors,anchors[1:]):
  if a<=x<=b:return y+(z-y)*(x-a)/(b-a)
 return anchors[-1][1]
rois={'chin':([(430,990),(550,1070),(650,1125),(760,1160),(830,1135),(900,1070),(950,1010)],60,35),'mouth': ([(640,977),(700,986),(760,978),(810,955),(845,940)],110,20)}
results={}
for name,(anchors,threshold,radius) in rois.items():
 refs=[]
 for x in range(anchors[0][0],anchors[-1][0]+1):
  expected=interp(anchors,x);ys=range(max(0,round(expected-radius)),min(src.height,round(expected+radius)))
  y=min(ys,key=lambda yy:lum(src.getpixel((x,yy))))
  if lum(src.getpixel((x,y)))<threshold:refs.append((x,y))
 for width in [140,177,213,266,332]:
  im=Image.open(p/(str(width)+'.png')).convert('RGB');cells={}
  for x,y in refs:
   xx=min(im.width-1,int((x+.5)*im.width/src.width));yy=min(im.height-1,int((y+.5)*im.height/src.height));cells[(xx,yy)]=True
  exact=0;near=0;widths=[]
  for x,y in cells:
   dark=lambda yy:0<=yy<im.height and lum(im.getpixel((x,yy)))<threshold
   if dark(y):exact+=1
   matches=[yy for yy in range(max(0,y-1),min(im.height,y+2)) if dark(yy)]
   if matches:
    near+=1; yy=min(matches,key=lambda yy:abs(yy-y)); a=b=yy
    while a>0 and dark(a-1):a-=1
    while b<im.height-1 and dark(b+1):b+=1
    widths.append(b-a+1)
  results.setdefault(str(width),{})[name]={'referenceCells':len(cells),'exactDarkRecall':round(exact/len(cells),3),'oneCellToleranceRecall':round(near/len(cells),3),'singleCellWidthFraction':round(sum(w==1 for w in widths)/max(1,len(widths)),3),'widths':{str(i):widths.count(i) for i in sorted(set(widths))}}
print(json.dumps(results,indent=2));(p/'metrics.json').write_text(json.dumps(results,indent=2))
