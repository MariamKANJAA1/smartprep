import pandas as pd
from preprocessing.missing_values_handler import missing_summary

def test_missing():
 assert missing_summary(pd.DataFrame({'x':[1,None]})).loc['x','nombre']==1
