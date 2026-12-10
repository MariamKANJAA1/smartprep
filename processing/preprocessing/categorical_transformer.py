import numpy as np
from sklearn.base import BaseEstimator,TransformerMixin
class SafeOrdinal(BaseEstimator,TransformerMixin):
 def __init__(self,order): self.order=order
 def fit(self,X,y=None): return self
 def transform(self,X):
  d={str(v).lower().strip():i for i,v in enumerate(self.order)}
  return np.array([d.get(str(v).lower().strip(),-1) for v in np.asarray(X).ravel()],dtype=float).reshape(-1,1)
 def get_feature_names_out(self,input_features=None): return np.asarray(input_features if input_features is not None else ['ordinal'],dtype=object)
