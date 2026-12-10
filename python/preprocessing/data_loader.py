import pandas as pd

def load_csv(path):
 last=None
 for encoding in ('utf-8-sig','utf-8','cp1252','latin-1'):
  try:
   df=pd.read_csv(path,sep=None,engine='python',encoding=encoding,na_values=['?','NA','N/A','null','NULL','None','missing','-'])
   if df.empty or not len(df.columns): raise ValueError('CSV vide')
   if df.columns.duplicated().any(): raise ValueError('Noms de colonnes dupliqués')
   return df
  except (UnicodeError,pd.errors.ParserError) as e: last=e
 raise ValueError(f'Impossible de lire le CSV : {last}')
