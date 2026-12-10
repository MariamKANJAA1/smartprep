import pandas as pd
import numpy as np
ORDERS = [['faible','moyen','élevé'],['mauvais','moyen','bon','excellent'],['primaire','secondaire','universitaire'],['low','medium','high']]
def detect(series):
 s=series.dropna()
 if s.empty: return 'hors périmètre'
 if pd.api.types.is_datetime64_any_dtype(s): return 'temporelle'
 if pd.api.types.is_numeric_dtype(s):
  if pd.api.types.is_bool_dtype(s): return 'numérique discrète'
  return 'numérique discrète' if np.isfinite(s.astype(float)).all() and np.all(np.isclose(s.astype(float)%1,0)) else 'numérique continue'
 v=s.astype(str).str.strip(); low=set(v.str.lower().unique())
 if any(low.issubset(set(o)) for o in ORDERS): return 'catégorielle ordinale'
 name=str(series.name).lower()
 if any(k in name for k in ('date','time','timestamp','naissance')):
  parsed=pd.to_datetime(s,errors='coerce',dayfirst=True)
  if parsed.notna().mean()>.85: return 'temporelle'
 if len(s)>=3 and s.nunique()/len(s)>.95 and s.astype(str).str.len().median()>25: return 'hors périmètre'
 if any(k in name for k in ('id','identifiant','uuid')) and s.nunique()==len(s): return 'hors périmètre'
 return 'catégorielle nominale'
def order_for(series):
 vals=set(series.dropna().astype(str).str.lower().str.strip())
 for o in ORDERS:
  if vals.issubset(set(o)): return [x for x in o if x in vals]
 return []
