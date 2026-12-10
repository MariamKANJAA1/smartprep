import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator,TransformerMixin
class DateFeatures(BaseEstimator,TransformerMixin):
 def fit(self,X,y=None): return self
 def transform(self,X):
  s=pd.to_datetime(pd.Series(np.asarray(X).ravel()),errors='coerce',dayfirst=True)
  return np.column_stack([s.dt.year.fillna(0),s.dt.month.fillna(0),s.dt.day.fillna(0),s.dt.dayofweek.fillna(0),s.dt.hour.fillna(0),s.isna().astype(int)]).astype(float)
 def get_feature_names_out(self,input_features=None):
  prefix=str(input_features[0]) if input_features is not None else 'date'
  return np.array([prefix+'_'+x for x in ('year','month','day','weekday','hour','missing')],dtype=object)
