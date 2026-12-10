import pandas as pd
from preprocessing.type_detector import detect

def test_types():
 assert detect(pd.Series([1,2,3]))=='numérique discrète'
 assert detect(pd.Series([1.2,2.5,3.7]))=='numérique continue'
 assert detect(pd.Series(['rouge','bleu','rouge']))=='catégorielle nominale'
