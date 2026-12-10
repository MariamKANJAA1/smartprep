import pandas as pd

def stats(s):
 x=pd.to_numeric(s,errors='coerce').dropna()
 if x.empty: return {'skew':0.,'outliers':0,'q1':None,'q3':None}
 q1,q3=x.quantile([.25,.75]); iqr=q3-q1
 return {'skew':float(x.skew()) if len(x)>2 and x.nunique()>1 else 0.,'outliers':int(((x<q1-1.5*iqr)|(x>q3+1.5*iqr)).sum()),'q1':float(q1),'q3':float(q3)}
