"""SmartPrep browser API. Local, in-memory sessions; no upload to external services."""
import csv, io, json, uuid, tempfile, zipfile, html
from pathlib import Path
import numpy as np
import pandas as pd
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.model_selection import train_test_split, GridSearchCV, RandomizedSearchCV, cross_validate
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder, StandardScaler, MinMaxScaler, RobustScaler, OrdinalEncoder, FunctionTransformer
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, mean_absolute_error, mean_squared_error, r2_score
from joblib import dump
from preprocessing.type_detector import detect
from preprocessing.recommendation_engine import recommend

app=FastAPI(title='SmartPrep API',version='1.0.0')
app.add_middleware(CORSMiddleware,allow_origins=['http://localhost:5173','http://127.0.0.1:5173'],allow_methods=['*'],allow_headers=['*'])
SESSIONS={}

def clean(x):
 if isinstance(x,dict): return {str(k):clean(v) for k,v in x.items()}
 if isinstance(x,(list,tuple,np.ndarray)): return [clean(v) for v in x]
 if isinstance(x,(np.integer,)): return int(x)
 if isinstance(x,(np.floating,float)): return float(x) if np.isfinite(x) else None
 if isinstance(x,(pd.Timestamp,)): return x.isoformat()
 if pd.isna(x): return None
 return x

def profile(df):
 out=[]
 for c in df.columns:
  s=df[c]; typ=detect(s); numeric=pd.to_numeric(s,errors='coerce') if typ.startswith('numérique') else None
  q=numeric.quantile([.25,.5,.75]) if numeric is not None else None
  iqr=(q.loc[.75]-q.loc[.25]) if q is not None else 0
  outliers=int(((numeric<q.loc[.25]-1.5*iqr)|(numeric>q.loc[.75]+1.5*iqr)).sum()) if q is not None and iqr>0 else 0
  st={'count':int(s.notna().sum()),'missing':int(s.isna().sum()),'missing_pct':round(float(s.isna().mean()*100),2),'unique':int(s.nunique()),'dtype':str(s.dtype),'type':typ,'outliers':outliers}
  if numeric is not None:
   st.update({'mean':clean(numeric.mean()),'median':clean(numeric.median()),'std':clean(numeric.std()),'min':clean(numeric.min()),'max':clean(numeric.max()),'q1':clean(q.loc[.25]),'q3':clean(q.loc[.75]),'skew':clean(numeric.skew()),'kurtosis':clean(numeric.kurt())})
   vals=numeric.dropna()
   if len(vals):
    counts,edges=np.histogram(vals,bins=min(20,max(1,int(np.sqrt(len(vals))))))
    st['chart']={'kind':'histogram','x':[round(float((edges[i]+edges[i+1])/2),4) for i in range(len(counts))],'y':counts.tolist()}
   else: st['chart']={'kind':'histogram','x':[],'y':[]}
  else:
   vc=s.astype('string').fillna('Missing').value_counts().head(15)
   st['chart']={'kind':'bar','x':vc.index.astype(str).tolist(),'y':vc.values.tolist()}
  out.append({'name':str(c),**st})
 return out

def get(sid):
 if sid not in SESSIONS: raise HTTPException(404,'Session introuvable. Réimportez votre CSV.')
 return SESSIONS[sid]

@app.get('/api/health')
def health(): return {'ok':True}

@app.post('/api/upload')
async def upload(file:UploadFile=File(...)):
 if not file.filename.lower().endswith('.csv'): raise HTTPException(400,'Veuillez importer un CSV.')
 raw=await file.read()
 if len(raw)>30*1024*1024: raise HTTPException(413,'CSV trop volumineux (30 Mo max).')
 if not raw.strip(): raise HTTPException(400,'CSV illisible ou vide.')
 df=None
 for encoding in ('utf-8-sig','cp1252','latin1'):
  try:
   df=pd.read_csv(io.BytesIO(raw),sep=None,engine='python',encoding=encoding)
   break
  except (UnicodeDecodeError,pd.errors.ParserError,pd.errors.EmptyDataError,csv.Error): pass
 if df is None or df.empty: raise HTTPException(400,'CSV illisible ou vide.')
 df.columns=[str(c) for c in df.columns]
 if df.columns.duplicated().any(): raise HTTPException(400,'Les noms de colonnes doivent être uniques.')
 sid=uuid.uuid4().hex
 SESSIONS[sid]={'df':df,'filename':file.filename,'history':[],'result':None,'model':None}
 return {'session_id':sid,'filename':file.filename,'rows':len(df),'columns':len(df.columns),'profile':profile(df),'preview':clean(df.head(12).to_dict('records'))}

@app.get('/api/{sid}/analysis')
def analysis(sid:str):
 s=get(sid);df=s['df']
 try: rec=recommend(df)
 except Exception: rec={}
 return {'profile':profile(df),'recommendations':clean(rec),'rows':len(df),'columns':len(df.columns),'preview':clean(df.head(12).to_dict('records'))}

class RunRequest(BaseModel):
 target:str|None=None
 test_size:float=Field(.2,gt=0,lt=.5)
 model:str='random_forest'
 task:str='classification'
 tuning:str='none'
 choices:dict[str,dict]={}


def construct(df,features,choices,model_name):
 transformers=[];log=[]
 for col in features:
  s=df[col]; typ=detect(s); cfg=choices.get(col,{})
  if cfg.get('exclude') or typ=='hors périmètre':
   log.append({'feature':col,'type':typ,'applied':['Exclusion'],'reason':'Colonne exclue du modèle'})
   continue
  steps=[];applied=[]
  if typ.startswith('numérique'):
   strategy=cfg.get('missing','median')
   if strategy not in ('median','mean','most_frequent'):strategy='median'
   if s.notna().sum()==0:
    log.append({'feature':col,'type':typ,'applied':['Exclusion'],'reason':'Colonne entièrement vide'});continue
   steps.append(('imputer',SimpleImputer(strategy=strategy,add_indicator=False)));applied.append('Imputation '+strategy)
   scaling=cfg.get('scaling','none' if model_name=='random_forest' else 'standard')
   scalers={'standard':StandardScaler,'minmax':MinMaxScaler,'robust':RobustScaler}
   if scaling in scalers:steps.append(('scaler',scalers[scaling]()));applied.append(scaling+' scaling')
  elif typ=='temporelle':
   # Date extraction is deterministic and fitted only within pipeline.
   def date_parts(x):
    a=pd.DataFrame(x).iloc[:,0]
    d=pd.to_datetime(a,errors='coerce')
    return np.column_stack([d.dt.year.fillna(-1),d.dt.month.fillna(-1),d.dt.dayofweek.fillna(-1)]).astype(float)
   steps.append(('calendar',FunctionTransformer(date_parts,validate=False)))
   steps.append(('imputer',SimpleImputer(strategy='most_frequent')))
   applied.append('Extraction année / mois / jour semaine')
  else:
   strategy=cfg.get('missing','most_frequent')
   if strategy=='constant':steps.append(('imputer',SimpleImputer(strategy='constant',fill_value='Missing')))
   else:steps.append(('imputer',SimpleImputer(strategy='most_frequent')))
   applied.append('Imputation '+strategy)
   if typ=='catégorielle ordinale' and cfg.get('encoding')=='ordinal':
    steps.append(('encoder',OrdinalEncoder(handle_unknown='use_encoded_value',unknown_value=-1)))
    applied.append('Ordinal encoding')
   else:
    steps.append(('encoder',OneHotEncoder(handle_unknown='ignore',sparse_output=False)))
    applied.append('One-Hot Encoding')
  transformers.append((f'feature_{len(transformers)}',Pipeline(steps),[col]))
  log.append({'feature':col,'type':typ,'applied':applied,'reason':f"Manquants : {int(s.isna().sum())}; valeurs uniques : {s.nunique()}"})
 if not transformers:raise HTTPException(400,'Aucune feature utilisable.')
 return ColumnTransformer(transformers,remainder='drop',verbose_feature_names_out=True),log

@app.post('/api/{sid}/run')
def run(sid:str,req:RunRequest):
 s=get(sid);df=s['df'];target=req.target
 if not target or target not in df.columns:raise HTTPException(400,'Choisissez une variable cible valide.')
 usable=df.dropna(subset=[target]); X=usable.drop(columns=[target]);y=usable[target]
 if len(usable)<12:raise HTTPException(400,'Au moins 12 lignes avec une cible renseignée sont nécessaires.')
 if req.task=='classification' and y.nunique()<2:raise HTTPException(400,'La cible doit contenir au moins deux classes.')
 if req.task=='regression':
  y=pd.to_numeric(y,errors='coerce');valid=y.notna();X=X.loc[valid];y=y.loc[valid]
  if len(y)<12:raise HTTPException(400,'Pas assez de valeurs numériques pour la régression.')
 pre,log=construct(X,list(X.columns),req.choices,req.model)
 if req.task=='classification':
  estimators={'random_forest':RandomForestClassifier(n_estimators=100,random_state=42,n_jobs=-1),'linear':LogisticRegression(max_iter=1500)}
  scoring='f1_weighted'
 else:
  estimators={'random_forest':RandomForestRegressor(n_estimators=100,random_state=42,n_jobs=-1),'linear':Ridge()}
  scoring='neg_mean_absolute_error'
 if req.model not in estimators:raise HTTPException(400,'Modèle inconnu.')
 stratify=y if req.task=='classification' and y.value_counts().min()>=2 and y.nunique()<len(y)*req.test_size else None
 try:Xtrain,Xtest,ytrain,ytest=train_test_split(X,y,test_size=req.test_size,random_state=42,stratify=stratify)
 except ValueError as e:raise HTTPException(400,str(e))
 pipeline=Pipeline([('preprocessing',pre),('model',estimators[req.model])])
 tuning_info={'method':req.tuning,'best_params':None}
 try:
  if req.tuning!='none':
   if req.model=='random_forest':params={'model__n_estimators':[50,100,150],'model__max_depth':[None,5,10]}
   elif req.task=='classification':params={'model__C':[.1,1,10]}
   else:params={'model__alpha':[.1,1,10]}
   cv=min(3,int(ytrain.value_counts().min()) if req.task=='classification' else 3)
   if cv<2:raise HTTPException(400,'Pas assez de données par classe pour le tuning.')
   search=(GridSearchCV(pipeline,params,cv=cv,scoring=scoring,n_jobs=-1) if req.tuning=='grid' else RandomizedSearchCV(pipeline,params,n_iter=min(5,int(np.prod([len(v) for v in params.values()]))),cv=cv,scoring=scoring,random_state=42,n_jobs=-1))
   search.fit(Xtrain,ytrain);pipeline=search.best_estimator_;tuning_info['best_params']=clean(search.best_params_)
  else:pipeline.fit(Xtrain,ytrain)
  pred=pipeline.predict(Xtest)
 except HTTPException:raise
 except Exception as e:raise HTTPException(422,f'Entraînement impossible : {str(e)}')
 if req.task=='classification':
  metrics={'accuracy':accuracy_score(ytest,pred),'precision_weighted':precision_score(ytest,pred,average='weighted',zero_division=0),'recall_weighted':recall_score(ytest,pred,average='weighted',zero_division=0),'f1_weighted':f1_score(ytest,pred,average='weighted',zero_division=0)}
  labels=sorted(set(ytest.astype(str))|set(pd.Series(pred).astype(str)))
  matrix=confusion_matrix(ytest.astype(str),pd.Series(pred).astype(str),labels=labels).tolist()
 else:
  metrics={'mae':mean_absolute_error(ytest,pred),'rmse':float(np.sqrt(mean_squared_error(ytest,pred))),'r2':r2_score(ytest,pred)}
  labels=[];matrix=[]
 s['model']=pipeline;s['history']=log
 s['result']={'task':req.task,'model':req.model,'target':target,'train_rows':len(Xtrain),'test_rows':len(Xtest),'test_size':req.test_size,'metrics':clean(metrics),'labels':labels,'confusion_matrix':matrix,'tuning':tuning_info,'transformations':log,'features_before':X.shape[1],'features_after':int(pipeline.named_steps['preprocessing'].transform(Xtest.iloc[:1]).shape[1])}
 return s['result']

@app.get('/api/{sid}/report')
def report(sid:str):
 s=get(sid)
 if not s['result']:raise HTTPException(400,'Lancez un entraînement avant de générer le rapport.')
 r=s['result'];rows=''.join('<tr><td>'+html.escape(item['feature'])+'</td><td>'+html.escape(item['type'])+'</td><td>'+html.escape(', '.join(item['applied']))+'</td><td>'+html.escape(item['reason'])+'</td></tr>' for item in r['transformations'])
 body=f'''<!doctype html><html lang="fr"><meta charset="utf-8"><title>SmartPrep — Rapport</title><style>body{{font-family:Inter,Arial,sans-serif;background:#0b1220;color:#e7eefc;padding:48px;max-width:1100px;margin:auto}}h1{{color:#6ee7d2}}table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #34445c;padding:13px;text-align:left}}pre{{background:#172338;padding:24px;border-radius:12px;white-space:pre-wrap}}</style><h1>SmartPrep — Rapport de prétraitement & ML</h1><p>Fichier : {html.escape(s['filename'])}</p><p>Modèle : {html.escape(r['model'])} • Cible : {html.escape(r['target'])} • Train : {r['train_rows']} • Test : {r['test_rows']}</p><h2>Transformations réellement appliquées</h2><table><tr><th>Feature</th><th>Type</th><th>Opérations</th><th>Contexte</th></tr>{rows}</table><h2>Évaluation sur le jeu de test</h2><pre>{html.escape(json.dumps(r['metrics'],indent=2,ensure_ascii=False))}</pre><h2>Optimisation</h2><pre>{html.escape(json.dumps(r['tuning'],indent=2,ensure_ascii=False))}</pre><p>Les paramètres de prétraitement sont ajustés sur train uniquement.</p></html>'''
 return HTMLResponse(body)

@app.get('/api/{sid}/export')
def export(sid:str):
 s=get(sid)
 if not s['model'] or not s['result']:raise HTTPException(400,'Exécutez un entraînement avant export.')
 bio=io.BytesIO();df=s['df'];r=s['result'];target=r['target'];X=df.drop(columns=[target]);pipeline=s['model'];pre=pipeline.named_steps['preprocessing']
 with zipfile.ZipFile(bio,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('rapport.json',json.dumps(r,ensure_ascii=False,indent=2))
  z.writestr('donnees_originales_apercu.csv',df.head(100).to_csv(index=False))
  with tempfile.TemporaryDirectory() as temp:
   path=Path(temp)/'pipeline.joblib';dump(pipeline,path);z.write(path,'pipeline.joblib')
  try:
   transformed=pre.transform(X)
   names=pre.get_feature_names_out()
   z.writestr('features_transformees.csv',pd.DataFrame(transformed,columns=names).to_csv(index=False))
  except Exception as e:
   z.writestr('export_features_note.txt',f'Export des features indisponible : {e}')
 bio.seek(0)
 return StreamingResponse(bio,media_type='application/zip',headers={'Content-Disposition':'attachment; filename="smartprep_results.zip"'})
