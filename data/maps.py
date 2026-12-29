import json,subprocess as sp,concurrent.futures as cf,os
def dl(x):
 f=x['filename']
 if not os.path.exists(f):sp.run(['curl','-Lsf','--retry','2','--max-time','60','https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/'+f,'-o',f])
 if not os.path.exists(f):print('missing',f,flush=True);return
 sp.run(['ogr2ogr','-f','GeoJSON','-simplify','.18','-lco','COORDINATE_PRECISION=2','mini-'+f,f],check=True)
 print(f,os.stat('mini-'+f).st_size,flush=True)
with cf.ThreadPoolExecutor(5) as e:list(e.map(dl,[x for x in json.load(open('index.json'))['years'] if x['year']>=-3000]))
