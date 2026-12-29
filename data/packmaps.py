import gzip,json,os,shapely,shapely.geometry as geo
out={}
def encode(x):
 return [[[round(a*100),round(b*100)]for a,b,*_ in list(r.coords)[:-1]]for r in [x.exterior,*x.interiors] if len(r.coords)>3]
for row in json.load(open('index.json'))['years']:
 if row['year']<-3000:continue
 year=row['year']
 features=[]
 for f in json.load(open('mini-'+row['filename']))['features']:
  p=f['properties']; name=(p.get('NAME') or '').strip()
  if not name or not f['geometry']:continue
  s=geo.shape(f['geometry']); polys=list(s.geoms) if s.geom_type=='MultiPolygon' else [s]
  polys=[a for a in polys if a.geom_type=='Polygon' and a.area>0.001]
  if not polys:continue
  biggest=max(polys,key=lambda a:a.area)
  pos=biggest.representative_point()
  parent=(p.get('SUBJECTO') or '').strip()
  features.append([name,parent if parent!=name else '',round(pos.x,2),round(pos.y,2),[encode(x)for x in polys]])
 out[year]=features
print(len(out),sum(map(len,out.values())),len(set(x[0] for xs in out.values()for x in xs)))
with gzip.GzipFile('../game/data/territories.json.gz','wb',mtime=0) as f:f.write(json.dumps(out,separators=(',',':'),ensure_ascii=False).encode())
