import json
import numpy as np
import pandas as pd
from preprocessing.feature_analysis import analyze
from preprocessing.pipeline_builder import build
from preprocessing.recommendation_engine import recommend
from reporting.report_generator import export_report

def test_numeric_analysis():
    result=analyze(pd.Series([1,2,3,np.nan]),'numérique continue')
    assert result['missing_pct']==25 and result['median']==2 and result['iqr']==1

def test_category_analysis():
    result=analyze(pd.Series(['a','a','b',None]),'catégorielle nominale')
    assert result['frequencies']['a']==2 and result['dominant']=='a'

def test_temporal_invalid():
    result=analyze(pd.Series(['2024-01-01','bad',None]),'temporelle')
    assert result['invalid']==1

def test_report_real_parameters(tmp_path):
    df=pd.DataFrame({'age':[20.,30.,np.nan,40.],'city':['A','B','A',None]})
    cfg=recommend(df);pipe=build(df,cfg)
    out=pd.DataFrame(pipe.fit_transform(df),columns=pipe.get_feature_names_out())
    report=export_report(tmp_path/'report',df,cfg,list(out.columns),pipe,out,'sample.csv')
    age=next(x for x in report['columns'] if x['column']=='age')
    assert age['parameters']['imputation_value']==30
    assert (tmp_path/'report.html').exists()
    assert json.loads((tmp_path/'report.json').read_text())['dataset']=='sample.csv'
