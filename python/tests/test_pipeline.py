import numpy as np
import pandas as pd
from preprocessing.recommendation_engine import recommend
from preprocessing.pipeline_builder import build

def test_pipeline():
 df=pd.DataFrame({'age':[20,30,np.nan,40],'city':['A','B','A',None]})
 pipe=build(df,recommend(df));out=pipe.fit_transform(df)
 assert out.shape[0]==4
 assert np.isfinite(out.astype(float)).all()
