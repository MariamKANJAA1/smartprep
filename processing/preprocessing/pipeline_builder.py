import numpy as np
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder,StandardScaler,MinMaxScaler,RobustScaler,PowerTransformer
from sklearn.impute import SimpleImputer
from .temporal_transformer import DateFeatures
from .categorical_transformer import SafeOrdinal

def build(df,config):
 transformers=[]
 for col,c in config.items():
  kind=c['type']; missing=c['missing']; trans=c['transformation']; scale=c['scaling']; steps=[]
  if kind=='hors périmètre': continue
  if kind.startswith('numérique'):
   method={'moyenne':'mean','médiane':'median','mode':'most_frequent','constante':'constant'}.get(missing,'median')
   steps.append(('impute',SimpleImputer(strategy=method,fill_value=0,keep_empty_features=True)))
   if trans=='yeo-johnson' and df[col].dropna().nunique()>1: steps.append(('power',PowerTransformer(method='yeo-johnson',standardize=False)))
   if trans=='log1p':
    from sklearn.preprocessing import FunctionTransformer
    if (df[col].dropna() < 0).any(): raise ValueError(f'{col}: log1p exige des valeurs >= 0')
    steps.append(('log',FunctionTransformer(np.log1p,feature_names_out='one-to-one')))
   scalers={'standard':StandardScaler,'minmax':MinMaxScaler,'robust':RobustScaler}
   if scale in scalers: steps.append(('scale',scalers[scale]()))
  elif kind=='catégorielle nominale':
   steps=[('impute',SimpleImputer(strategy='constant' if missing=='Missing' else 'most_frequent',fill_value='Missing',keep_empty_features=True)),('encode',OneHotEncoder(handle_unknown='ignore',sparse_output=False))]
  elif kind=='catégorielle ordinale':
   if not c.get('order'): raise ValueError(f'{col}: confirmer un ordre de modalités')
   steps=[('impute',SimpleImputer(strategy='most_frequent',keep_empty_features=True)),('ordinal',SafeOrdinal(c['order']))]
  elif kind=='temporelle': steps=[('date',DateFeatures())]
  else: raise ValueError(f'{col}: type non reconnu')
  transformers.append((f'column_{len(transformers)}',Pipeline(steps),[col]))
 if not transformers: raise ValueError('Aucune variable explicative exploitable')
 return ColumnTransformer(transformers,remainder='drop',verbose_feature_names_out=False)
