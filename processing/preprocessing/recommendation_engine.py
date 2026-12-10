from .type_detector import detect,order_for
from ..analysis.distribution_analyzer import stats

def recommend(df,model='arbres'):
 result={}
 for col in df:
  s=df[col]; kind=detect(s); st=stats(s) if kind.startswith('numérique') else {}
  missing='médiane' if kind.startswith('numérique') else 'mode'
  if kind=='numérique continue' and abs(st['skew'])<.5 and not st['outliers']: missing='moyenne'
  if kind=='catégorielle nominale': missing='Missing'
  if kind=='temporelle': missing='indicateur'
  if kind=='hors périmètre': missing='exclure'
  scaling='aucun'
  if kind.startswith('numérique') and model!='arbres': scaling='robust' if st['outliers'] else 'standard'
  transformation='aucune'
  if kind=='numérique continue' and abs(st['skew'])>1.5 and model!='arbres': transformation='yeo-johnson'
  if kind=='catégorielle nominale': transformation='one-hot'
  if kind=='catégorielle ordinale': transformation='ordinal'
  if kind=='temporelle': transformation='calendrier'
  result[col]={'type':kind,'missing':missing,'transformation':transformation,'scaling':scaling,'order':order_for(s),'reason':f"Type {kind}; manquants {s.isna().mean():.1%}; asymétrie {st.get('skew',0):.2f}; outliers {st.get('outliers',0)}; modèle {model}"}
  result[col]['recommended']={'missing':missing,'transformation':transformation,'scaling':scaling}
  result[col]['alternatives']={'scaling':['aucun','standard','minmax','robust'] if kind.startswith('numérique') else ['aucun'],
    'transformation':['aucune','yeo-johnson','log1p'] if kind.startswith('numérique') else [transformation]}
  result[col]['caveat']='Les règles sont heuristiques; vérifier les hypothèses et les performances du modèle.'
 return result
