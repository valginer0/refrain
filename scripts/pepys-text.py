# Project Gutenberg 4200 -> dated entries JSON
import calendar,re,json,sys
t=open(sys.argv[1]).read().replace('\r','')
t=re.sub(r'\[[^\[\]]{0,3000}\]','',t); t=re.sub(r'\n+','\n',t)
MN='JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split()
parts=re.split(r'\n\s+((?:%s)\s+16\d\d(?:-\d+)?)\s*\n'%'|'.join(MN),t); out={}
for h,b in zip(parts[1::2],parts[2::2]):
    if len(b)<500: continue
    m,y=h.split(); mi=MN.index(m)+1; Y=int(y[:4])+('-' in y)
    b=re.split(r'End of (?:the )?Project Gutenberg|\*\*\* ?END',b)[0]
    b=re.sub(r'\s+',' ',b); cur=1
    toks=re.split(r'(?:(?<=\s)|^)(\d{1,2}(?:st|nd|d|rd|th))\b(?=[.,]? ?(?:\(|[A-Z]|—))',b); segs=[[1,toks[0]]]
    for d,x in zip(toks[1::2],toks[2::2]):
        o=d; d=int(re.match(r'\d+',o)[0])
        if cur<=d<=calendar.monthrange(Y,mi)[1] and d-cur<=12: cur=d; segs.append([d,x])
        else: segs[-1][1]+=' '+o+x
    for d,x in segs: k=f'{Y}-{mi:02d}-{d:02d}'; out[k]=(out.get(k,'')+' '+x).strip(' .,')
json.dump([{'date':k,'text':v} for k,v in sorted(out.items()) if v],open(sys.argv[2],'w')); print(len(out))
