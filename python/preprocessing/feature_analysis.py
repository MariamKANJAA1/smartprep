"""Statistiques par variable, sans modifier les données."""
import numpy as np
import pandas as pd
from .type_detector import detect

def analyze(series, kind=None):
    kind = kind or detect(series)
    s = series
    out = {'type':kind,'count':int(s.notna().sum()),'missing':int(s.isna().sum()),
           'missing_pct':round(float(s.isna().mean()*100),2),'unique':int(s.nunique(dropna=True))}
    if kind.startswith('numérique'):
        x = pd.to_numeric(s,errors='coerce').replace([np.inf,-np.inf],np.nan).dropna()
        if not x.empty:
            q1,q3 = x.quantile([.25,.75]); iqr=q3-q1
            out.update(mean=float(x.mean()),median=float(x.median()),std=float(x.std()) if len(x)>1 else None,
                variance=float(x.var()) if len(x)>1 else None,min=float(x.min()),max=float(x.max()),
                q1=float(q1),q3=float(q3),iqr=float(iqr),skew=float(x.skew()) if len(x)>2 and x.nunique()>1 else 0.,
                outliers=int(((x<q1-1.5*iqr)|(x>q3+1.5*iqr)).sum()))
    elif kind.startswith('catégorielle'):
        counts=s.value_counts(dropna=True)
        out['frequencies']={str(k):int(v) for k,v in counts.items()}
        out['percentages']={str(k):round(float(v/len(s)*100),2) for k,v in counts.items()}
        out['dominant']=str(counts.index[0]) if len(counts) else None
        out['rare']=[str(k) for k,v in counts.items() if v/max(len(s),1)<.01]
    elif kind=='temporelle':
        dates=pd.to_datetime(s,errors='coerce',dayfirst=True)
        out['invalid']=int((s.notna()&dates.isna()).sum())
        out['date_min']=str(dates.min()) if dates.notna().any() else None
        out['date_max']=str(dates.max()) if dates.notna().any() else None
        out['span_days']=int((dates.max()-dates.min()).days) if dates.notna().any() else None
    return out
