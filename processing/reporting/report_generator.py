"""Rapports fondés sur le pipeline effectivement ajusté."""
import json
from datetime import datetime
from pathlib import Path
import pandas as pd
from preprocessing.feature_analysis import analyze

def _plain(v):
    if isinstance(v,dict): return {str(k):_plain(x) for k,x in v.items()}
    if isinstance(v,(list,tuple)): return [_plain(x) for x in v]
    if hasattr(v,'item'):
        try:return v.item()
        except (TypeError,ValueError):pass
    return v

def build_history(df, config, pipeline, transformed, dataset='', mode='hybride', target=None):
    history=[]
    names=list(map(str,transformed.columns))
    fitted={cols[0]:step for _,step,cols in pipeline.transformers_ if cols and hasattr(step,'named_steps')}
    for col,c in config.items():
        original=analyze(df[col],c['type']); step=fitted.get(col)
        generated=[n for n in names if n==col or n.startswith(col+'_')]
        applied=[];parameters={}
        if step is not None:
            for name,est in step.named_steps.items():
                applied.append(name)
                if name=='impute':parameters['imputation_value']=_plain(est.statistics_[0]);parameters['imputation_strategy']=est.strategy
                if name=='scale':
                    for attr in ('mean_','scale_','center_','data_min_','data_max_'):
                        if hasattr(est,attr):parameters[attr]=_plain(getattr(est,attr).tolist())
                if name=='ordinal':parameters['order']=c.get('order',[])
                if name=='encode':parameters['categories']=[list(map(str,x)) for x in est.categories_]
        after={n:analyze(transformed[n],'numérique continue') for n in generated}
        history.append({'column':col,'initial_dtype':str(df[col].dtype),'type':c['type'],
            'before':original,'recommended':c.get('recommended',{}),'configured':{k:c.get(k) for k in ('missing','transformation','scaling','order')},
            'applied':applied,'parameters':parameters,'reason':c['reason'],
            'generated':generated,'removed':step is None,'after':after,
            'status':'excluded' if step is None else 'transformed'})
    return {'dataset':dataset,'executed_at':datetime.now().isoformat(timespec='seconds'),
            'mode':mode,'target':target,'initial_shape':list(df.shape),'final_shape':list(transformed.shape),
            'columns':history}

def export_report(path,df,config,features,pipeline=None,transformed=None,dataset='',mode='hybride',target=None):
    base=Path(path)
    if pipeline is None or transformed is None:
        history={'dataset':dataset,'columns':[{'column':k,'configured':v,'status':'not verified'} for k,v in config.items()]}
    else:history=build_history(df,config,pipeline,transformed,dataset,mode,target)
    with open(str(base)+'.json','w',encoding='utf-8') as f:json.dump(_plain(history),f,ensure_ascii=False,indent=2,default=str)
    rows=[]
    for item in history['columns']:
        rows.append({'Variable':item['column'],'Type':item.get('type',''),'Transformations appliquées':', '.join(item.get('applied',[])),
          'Paramètres':json.dumps(item.get('parameters',{}),ensure_ascii=False,default=str),
          'Colonnes générées':', '.join(item.get('generated',[])), 'Statut':item['status']})
    pd.DataFrame(rows).to_csv(str(base)+'.csv',index=False)
    from html import escape
    from html import escape
    def pretty(obj):
        return escape(json.dumps(obj,ensure_ascii=False,indent=2,default=str))
    css="""body{background:#f0f4fa;color:#20314b;font:15px 'Segoe UI',Arial,sans-serif;margin:0}header{background:linear-gradient(115deg,#123b64,#148d92);color:white;padding:44px max(5vw,24px)}h1{margin:0 0 12px;font-size:32px}.wrap{max-width:1100px;margin:32px auto;padding:0 20px}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:15px}.metric,.feature{background:white;border-radius:14px;box-shadow:0 5px 22px #1b375116;padding:22px;margin-bottom:18px}.metric b{font-size:24px;display:block;color:#087f85}.feature{border-left:5px solid #148d92}.pill{display:inline-block;background:#e3f5f2;color:#086f72;border-radius:30px;padding:5px 12px;font-size:12px;font-weight:bold}details{margin-top:10px}summary{cursor:pointer;font-weight:600;color:#0c6982}pre{background:#f4f7fb;border-radius:8px;padding:15px;white-space:pre-wrap;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%}td,th{padding:9px;border-bottom:1px solid #e2e8f0;text-align:left}th{width:210px;color:#456}small{color:#667}h2{margin-top:0}footer{text-align:center;padding:25px;color:#64748b}"""
    content=[f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rapport de prétraitement</title><style>{css}</style></head><body>',
             '<header><h1>Smart Data Preprocessing</h1><p>Rapport de nettoyage et de transformation — opérations effectivement appliquées</p></header><main class="wrap"><div class="metrics">']
    for title,key in [('Dataset','dataset'),('Date','executed_at'),('Mode','mode'),('Dimensions initiales','initial_shape'),('Dimensions finales','final_shape'),('Cible','target')]:
        content.append(f'<div class="metric"><small>{escape(title)}</small><b>{escape(str(history.get(key,"")))}</b></div>')
    content.append('</div><h2>Historique par feature</h2>')
    for item in history['columns']:
        content.append('<section class="feature"><h2>'+escape(item['column'])+'</h2><span class="pill">'+escape(item['status'])+'</span>')
        content.append('<table>')
        for title,key in [('Type détecté','type'),('Problèmes / statistiques initiales','before'),('Recommandé','recommended'),('Choix utilisateur','configured'),('Appliqué','applied'),('Paramètres appris','parameters'),('Colonnes générées','generated'),('Justification','reason'),('Colonne exclue','removed')]:
            content.append(f'<tr><th>{escape(title)}</th><td>{escape(str(item.get(key,"")))}</td></tr>')
        content.append('</table><details><summary>Statistiques après transformation</summary><pre>'+pretty(item.get('after',{}))+'</pre></details></section>')
    content.append('</main><footer>Rapport généré par Smart Data Preprocessing</footer></body></html>')
    (base.parent/(base.name+'.html')).write_text('\n'.join(content),encoding='utf-8')
    return history
