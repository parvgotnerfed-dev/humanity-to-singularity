import csv,json,os,gzip,math,collections
def save(file,items):
 print(file,len(items))
 with gzip.GzipFile('../game/data/'+file+'.json.gz','wb',mtime=0) as f:f.write(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode())
def valid(x,y,t):
 try:return 0<abs(t)<=3300 and t<=2026 and abs(x)<=180 and abs(y)<=90 and (x or y)
 except:return False
people=[]
for x in csv.DictReader(open('people',encoding='gb18030'),delimiter='\t'):
 try:y=int(x['birthyear'].rstrip('s?'));lat=round(float(x['LAT']),3);lon=round(float(x['LON']),3)
 except:continue
 if not valid(lon,lat,y) or y < -3200 or ('?' in x['name']) or (y<-2000 and x['name'] in ['Diogenes Laertius','Manco Capac','Elijah','Japheth','Absalom','Bathsheba','Miriam','Joseph','Ishmael','Lot','Jacob','Rachel','Rebecca','Isaac','Saleh','Esau','Nimrod']):continue
 people.append([x['en_curid'],x['name'],y,lon,lat,x['occupation'].title(),x['birthcity'] or x['countryName'].title()])
save('biographies',people)
wars={a['slug']:a for a in csv.DictReader(open('wars.csv'))}
wa={a['wikidata_qid']:a for a in json.load(open('battles.json'))}
battles=[]
def battle(q,name,yr,lon,lat,war='',loc='',prec='',rank=0):
 if not valid(lon,lat,yr) or not name.strip() or yr<-2000:return
 x=wa.get(q,{})
 w=wars.get(x.get('war_slug'),{})
 war=war or w.get('title','')
 members=[(c['name'],c['side'])for c in x.get('commanders',[]) if c['name'] and c['name']!='Unknown']
 battles.append([q,name,yr,round(lon,3),round(lat,3),loc,war,prec,rank]+([members,x['result'],x['slug']] if x else []))
for x in csv.DictReader(open('wd.csv')):
 if not x['year'] or not x['lat']:continue
 y=int(x['year'])
 battle(x['qid'],x['label'],y-(y<=0),float(x['lon']),float(x['lat']),x['war'],x['location'] or x['country'],x['coord_from'],int(x['sitelinks']))
ids={b[0]for b in battles}
for q,x in wa.items():
 if q not in ids and x['lng'] and x['lat'] and x['year']:battle(q,x['title'],x['year'],x['lng'],x['lat'],loc=x['location'],prec=x['coord_precision'])
battles.sort(key=lambda z:-z[8])
save('conflicts',battles)
inventions=[]
for x in csv.DictReader(open('invent.csv')):
 if not x['year'] or not x['lat']:continue
 y=int(x['year']);lon=float(x['lon']);lat=float(x['lat'])
 if not valid(lon,lat,y) or y<1400 or x['name']=='computer':continue
 inventions.append([x['wikidata'],x['name'],y,lon,lat,x['place'],x['category'], x['inventors'],x['placement_method'].split(' (')[0]])
save('innovations',inventions)
early=[]
for i,x in enumerate(csv.DictReader(open('early.csv'))):
 y=int(x['year_from']);lon=float(x['lon']);lat=float(x['lat'])
 if not valid(lon,lat,y) or y<=-3300:continue
 early.append([str(i),x['innovation'],y,lon,lat,x['origin'],x['category'],x['dates']])
save('early',early)
