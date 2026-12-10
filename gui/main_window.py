import tkinter as tk
from tkinter import ttk,filedialog,messagebox,simpledialog
import threading,queue
from pathlib import Path
import numpy as np
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from preprocessing.data_loader import load_csv
from preprocessing.recommendation_engine import recommend
from preprocessing.pipeline_builder import build
from reporting.report_generator import export_report
from preprocessing.descriptive_analysis import describe
from preprocessing.feature_analysis import analyze
import json
import webbrowser
from matplotlib.figure import Figure
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
TYPES=['numérique continue','numérique discrète','catégorielle nominale','catégorielle ordinale','temporelle','hors périmètre']
class App(tk.Tk):
 def __init__(self):
  super().__init__();self.title('Smart Data Preprocessing — Tkinter');self.geometry('1200x780');self.df=None;self.output=None;self.pipe=None;self.configs={};self.target=tk.StringVar(value='(aucune)');self.model=tk.StringVar(value='arbres');self.mode=tk.StringVar(value='hybride');self.q=queue.Queue();self.current_step=0;self.busy=False
  self.style=ttk.Style(self)
  if 'clam' in self.style.theme_names():self.style.theme_use('clam')
  self.style.configure('TNotebook.Tab',padding=(17,12),font=('Segoe UI',10,'bold'))
  self.style.configure('TButton',padding=(11,7))
  self.style.configure('Treeview',rowheight=27,font=('Segoe UI',10))
  self.style.configure('Treeview.Heading',font=('Segoe UI',10,'bold'))
  self.configure(bg='#eef3f8')
  self.style.configure('WizardTitle.TLabel',font=('Segoe UI',19,'bold'))
  self.style.configure('WizardSub.TLabel',font=('Segoe UI',10),foreground='#536476')
  self.style.configure('Wizard.TButton',padding=(16,9))
  header=ttk.Frame(self,padding=(20,14));header.pack(fill='x')
  ttk.Label(header,text='Smart Data Preprocessing',style='WizardTitle.TLabel').pack(anchor='w')
  ttk.Label(header,text='Assistant guidé de préparation des données • Aucune programmation nécessaire',style='WizardSub.TLabel').pack(anchor='w')
  self.step_label=ttk.Label(header,font=('Segoe UI',11,'bold'));self.step_label.pack(anchor='w',pady=(12,4))
  self.step_progress=ttk.Progressbar(header,mode='determinate',maximum=6);self.step_progress.pack(fill='x')
  self.tabs=ttk.Notebook(self)
  self.tabs.pack(fill='both',expand=True)
  self.tabs.bind('<<NotebookTabChanged>>',self._sync_tab)
  self.steps=['Importation','Analyse descriptive','Configuration','Transformation','Résultats','Exportation']
  self.frames={}
  for title in self.steps:
   frame=ttk.Frame(self.tabs,padding=10);self.tabs.add(frame,text=title);self.frames[title]=frame
  a=self.frames['Importation'];ttk.Button(a,text='Importer CSV',command=self.load).pack(anchor='w');self.info=ttk.Label(a,text='Choisissez un fichier CSV');self.info.pack(anchor='w',pady=8)
  ttk.Label(a,text='Variable cible :').pack(anchor='w');self.targetbox=ttk.Combobox(a,textvariable=self.target,state='readonly');self.targetbox.pack(anchor='w');self.targetbox.bind('<<ComboboxSelected>>',lambda e:self.refresh())
  ttk.Label(a,text='Famille de modèles :').pack(anchor='w');ttk.Combobox(a,textvariable=self.model,values=['arbres','modèle sensible à l’échelle'],state='readonly').pack(anchor='w');ttk.Button(a,text='Actualiser recommandations',command=self.refresh).pack(anchor='w')
  self.preview=self.table(a)
  b=self.frames['Analyse descriptive'];ttk.Button(b,text='Histogramme / boxplot de la variable sélectionnée',command=self.plot).pack(anchor='w');self.analysis=self.table(b)
  detail=ttk.Frame(b);detail.pack(fill='both',expand=True)
  ttk.Label(detail,text='Analyse par variable (avant / après) :').pack(side='left')
  self.column_choice=tk.StringVar();self.columnbox=ttk.Combobox(detail,textvariable=self.column_choice,state='readonly',width=25)
  self.columnbox.pack(side='left');self.columnbox.bind('<<ComboboxSelected>>',lambda e:self.show_detail())
  ttk.Button(detail,text='Statistiques',command=self.show_detail).pack(side='left')
  ttk.Button(detail,text='Graphiques avant / après',command=self.plot).pack(side='left')
  self.detail=tk.Text(b,height=10,wrap='word',font=('Consolas',10),background='#f6f9fc',foreground='#19304b');self.detail.pack(fill='both',expand=True)
  self.graph_area=ttk.Frame(b);self.graph_area.pack(fill='both',expand=True)
  c=self.frames['Configuration'];ttk.Label(c,text='Sélectionnez une variable puis modifiez ses paramètres. Pour les ordinales, confirmez l’ordre.').pack(anchor='w');self.ctree=self.table(c);self.ctree.bind('<<TreeviewSelect>>',self.select_col)
  edit=ttk.Frame(c);edit.pack(fill='x');self.fields={}
  for label,opts in [('type',TYPES),('missing',['moyenne','médiane','mode','Missing','indicateur','constante','exclure']),('transformation',['aucune','yeo-johnson','log1p','one-hot','ordinal','calendrier']),('scaling',['aucun','standard','minmax','robust'])]:
   ttk.Label(edit,text=label).pack(side='left');v=tk.StringVar();self.fields[label]=v;ttk.Combobox(edit,textvariable=v,values=opts,width=19).pack(side='left',padx=4)
  ttk.Button(c,text='Appliquer à la variable',command=self.apply_config).pack(anchor='w',pady=5)
  ttk.Label(c,text='Justification statistique et alternatives pour la variable sélectionnée :').pack(anchor='w')
  self.recommend_detail=tk.Text(c,height=9,wrap='word',font=('Segoe UI',10),background='#f6f9fc',foreground='#19304b');self.recommend_detail.pack(fill='both',expand=True)
  d=self.frames['Transformation'];ttk.Label(d,text='Mode :').pack(anchor='w');ttk.Combobox(d,textvariable=self.mode,values=['automatique','manuel','hybride'],state='readonly').pack(anchor='w');ttk.Button(d,text='Valider le plan et transformer',command=self.transform).pack(anchor='w',pady=8);self.progress=ttk.Progressbar(d,mode='indeterminate');self.progress.pack(fill='x');self.log=tk.Text(d,height=20);self.log.pack(fill='both',expand=True)
  r=self.frames['Résultats'];self.resultinfo=ttk.Label(r,text='Aucun résultat');self.resultinfo.pack(anchor='w');self.results=self.table(r)
  x=self.frames['Exportation'];ttk.Button(x,text='Exporter CSV, rapports et pipeline',command=self.export).pack(anchor='w');ttk.Button(x,text='Ouvrir le dernier rapport HTML',command=self.open_report).pack(anchor='w',pady=7);ttk.Label(x,text='En mode supervisé : train_transformed.csv et test_transformed.csv seront aussi exportés.').pack(anchor='w')
  footer=ttk.Frame(self,padding=(20,10));footer.pack(fill='x')
  self.help_label=ttk.Label(footer,text='',style='WizardSub.TLabel',wraplength=750)
  self.help_label.pack(side='left',fill='x',expand=True)
  self.next_button=ttk.Button(footer,text='Suivant  →',style='Wizard.TButton',command=self.next_step)
  self.next_button.pack(side='right',padx=(8,0))
  self.back_button=ttk.Button(footer,text='←  Précédent',style='Wizard.TButton',command=self.previous_step)
  self.back_button.pack(side='right')
  self._show_step(0)
  self.after(100,self.poll)
 def _sync_tab(self,event=None):
  self.current_step=self.tabs.index(self.tabs.select())
  self._update_navigation()
 def _update_navigation(self):
  i=self.current_step
  self.step_label.config(text=f'Onglet {i+1} / 6  •  {self.steps[i]}')
  self.step_progress['value']=i+1
  self.help_label.config(text=['Importer votre CSV et choisir la cible.','Sélectionner une colonne pour examiner statistiques et graphiques.','Cliquer sur une feature, lire la recommandation puis choisir ses transformations.','Choisir un mode et lancer le nettoyage.','Contrôler les features numériques produites.','Exporter CSV, pipeline et rapport HTML détaillé.'][i])
  self.back_button.config(state='normal' if i>0 and not self.busy else 'disabled')
  self.next_button.config(text='Terminer' if i==5 else 'Suivant →',state='disabled' if self.busy else 'normal')
 def _show_step(self,index):
  self.current_step=index
  self.tabs.select(index)
  self._update_navigation()
 def next_step(self):
  if self.busy:return
  if self.current_step==5:return
  if self.current_step==0 and self.df is None:
   messagebox.showwarning('CSV requis','Importez un fichier CSV avant de continuer.');return
  if self.current_step==3 and self.pipe is None:
   messagebox.showwarning('Transformation requise','Lancez le nettoyage avant de consulter les résultats.');return
  self._show_step(self.current_step+1)
 def previous_step(self):
  if not self.busy and self.current_step>0:self._show_step(self.current_step-1)
 def table(self,parent):
  frame=ttk.Frame(parent);frame.pack(fill='both',expand=True,pady=8);tree=ttk.Treeview(frame,show='headings');ys=ttk.Scrollbar(frame,orient='vertical',command=tree.yview);xs=ttk.Scrollbar(frame,orient='horizontal',command=tree.xview);tree.configure(yscrollcommand=ys.set,xscrollcommand=xs.set);tree.grid(row=0,column=0,sticky='nsew');ys.grid(row=0,column=1,sticky='ns');xs.grid(row=1,column=0,sticky='ew');frame.rowconfigure(0,weight=1);frame.columnconfigure(0,weight=1);return tree
 def populate(self,tree,df):
  tree.delete(*tree.get_children());tree['columns']=list(map(str,df.columns))
  for col in tree['columns']:tree.heading(col,text=col);tree.column(col,width=145,stretch=False)
  for i,row in df.head(200).iterrows():tree.insert('', 'end',values=[str(x)[:120] for x in row])
 def load(self):
  path=filedialog.askopenfilename(filetypes=[('CSV','*.csv'),('Tous','*.*')]);
  if not path:return
  try:self.dataset_name=Path(path).name;self.df=load_csv(path);self.pipe=None;self.output=None;self.targetbox['values']=['(aucune)',*self.df.columns];self.target.set('(aucune)');self.info.config(text=f'{path} — {self.df.shape[0]} lignes × {self.df.shape[1]} colonnes — {self.df.duplicated().sum()} doublons');self.populate(self.preview,self.df.head(10));self.refresh()
  except Exception as e:messagebox.showerror('Importation',str(e))
 def refresh(self):
  if self.df is None:return
  df=self.df.drop(columns=[self.target.get()],errors='ignore');self.configs=recommend(df,self.model.get());self.show_configs()
  stats=describe(self.df).reset_index().rename(columns={'index':'statistique'});self.populate(self.analysis,stats);self.columnbox['values']=list(self.df.columns);self.column_choice.set(str(self.df.columns[0]));self.show_detail()
 def show_configs(self):
  rows=[{'Variable':k,'Type':v['type'],'Missing':v['missing'],'Transformation':v['transformation'],'Scaling':v['scaling'],'Pourquoi':v['reason']} for k,v in self.configs.items()];self.populate(self.ctree,pd.DataFrame(rows))
 def select_col(self,event):
  sel=self.ctree.selection()
  if not sel:return
  col=self.ctree.item(sel[0],'values')[0];self.selected=col
  for k,v in self.fields.items():v.set(self.configs[col][k])
  c=self.configs[col];a=analyze(self.df[col],c['type']);self.recommend_detail.delete('1.0','end');self.recommend_detail.insert('end',f'FEATURE : {col}\n\nSTATISTIQUES : {json.dumps(a,ensure_ascii=False,default=str)}\n\nRECOMMANDATION : {c["recommended"]}\n\nJUSTIFICATION : {c["reason"]}\n\nAUTRES CHOIX : {c["alternatives"]}\n\nATTENTION : {c["caveat"]}')
 def apply_config(self):
  if not hasattr(self,'selected'):return
  c=self.configs[self.selected]
  for k,v in self.fields.items():c[k]=v.get()
  if c['type']=='catégorielle ordinale':
   old=', '.join(c.get('order',[]));raw=simpledialog.askstring('Ordre ordinal',f'Ordre croissant pour {self.selected}, séparé par virgules :',initialvalue=old)
   if raw is None:return
   c['order']=[x.strip() for x in raw.split(',') if x.strip()]
  c['reason']+='; paramètres confirmés/modifiés manuellement';self.show_configs()
 def show_detail(self):
  if self.df is None:return
  col=self.column_choice.get()
  if col not in self.df.columns:return
  kind=self.configs.get(col,{}).get('type')
  before=analyze(self.df[col],kind)
  report={'avant':before,'recommandation':self.configs.get(col,{})}
  if self.output is not None:
   report['après']={n:analyze(self.output[n],'numérique continue') for n in self.output if n==col or n.startswith(col+'_')}
  self.detail.delete('1.0','end');self.detail.insert('end',json.dumps(report,ensure_ascii=False,indent=2,default=str));self.plot()
 def plot(self):
  if self.df is None:return
  col=self.column_choice.get()
  if col not in self.df:return
  kind=self.configs.get(col,{}).get('type','')
  s=self.df[col]
  fig=Figure(figsize=(10,4),dpi=90,facecolor='#f6f9fc');axs=fig.subplots(2,2);ax=axs.ravel()
  if kind.startswith('numérique'):
   x=pd.to_numeric(s,errors='coerce').dropna()
   if not x.empty:
    ax[0].hist(x,bins=min(30,max(1,x.nunique())),density=True)
    if x.nunique()>2 and len(x)>3:
     try:x.plot.kde(ax=ax[0])
     except (ValueError,TypeError):pass
    ax[1].boxplot(x)
  elif kind=='temporelle':
   dates=pd.to_datetime(s,errors='coerce',dayfirst=True).dropna()
   if not dates.empty:dates.dt.to_period('M').value_counts().sort_index().plot.bar(ax=ax[0])
  else:s.astype('string').value_counts().head(20).plot.bar(ax=ax[0])
  ax[2].bar(['Manquantes','Présentes'],[s.isna().sum(),s.notna().sum()])
  ax[0].set_title('Distribution avant');ax[1].set_title('Boxplot avant');ax[2].set_title('Complétude')
  names=[n for n in self.output.columns if n==col or n.startswith(col+'_')] if self.output is not None else []
  if names:
   self.output[names].iloc[:,:min(5,len(names))].plot.hist(ax=ax[3],alpha=.5,bins=20)
   ax[3].set_title('Distribution après (5 premières features)')
  else:ax[3].text(.1,.5,'Transformez les données pour comparer',transform=ax[3].transAxes)
  fig.suptitle(col);fig.tight_layout()
  for child in self.graph_area.winfo_children():child.destroy()
  canvas=FigureCanvasTkAgg(fig,master=self.graph_area);canvas.draw();canvas.get_tk_widget().pack(fill='both',expand=True);self.graph_canvas=canvas
 def transform(self):
  if self.df is None:return
  if self.mode.get()=='automatique':self.refresh()
  if self.mode.get()=='manuel' and not messagebox.askyesno('Confirmation','Avez-vous vérifié toutes les transformations ?'):return
  try:
   for col,c in self.configs.items():
    if c['type']=='catégorielle ordinale' and not c.get('order'):raise ValueError(f'Ordre ordinal non confirmé : {col}')
   self.busy=True;self._show_step(3);self.progress.start();self.log.insert('end','Transformation en cours...\n');threading.Thread(target=self.worker,daemon=True).start()
  except Exception as e:messagebox.showerror('Configuration',str(e))
 def worker(self):
  try:
   target=self.target.get();X=self.df.drop(columns=[target],errors='ignore');pipeline=build(X,self.configs)
   if target!='(aucune)':
    valid=self.df[target].notna();X=X.loc[valid];y=self.df.loc[valid,target];indices=np.arange(len(X));tr,te=train_test_split(indices,test_size=.2,random_state=42);train=pipeline.fit_transform(X.iloc[tr]);test=pipeline.transform(X.iloc[te]);names=pipeline.get_feature_names_out();train_df=pd.DataFrame(train,columns=names,index=X.iloc[tr].index);test_df=pd.DataFrame(test,columns=names,index=X.iloc[te].index);self.train=train_df;self.test=test_df;self.output=pd.concat([train_df,test_df]).sort_index();self.target_train=y.iloc[tr];self.target_test=y.iloc[te]
   else:
    vals=pipeline.fit_transform(X);names=pipeline.get_feature_names_out();self.output=pd.DataFrame(vals,columns=names,index=X.index);self.train=None;self.test=None
   if not np.isfinite(self.output.to_numpy(dtype=float)).all():raise ValueError('Valeurs non finies détectées dans le résultat')
   self.pipe=pipeline;self.q.put(('ok',None))
  except Exception as e:self.q.put(('error',str(e)))
 def poll(self):
  try:
   while True:
    kind,msg=self.q.get_nowait();self.progress.stop();self.busy=False
    if kind=='error':self.log.insert('end','ERREUR : '+msg+'\n');messagebox.showerror('Transformation',msg);self._show_step(3)
    else:self.populate(self.results,self.output.head(200));self.resultinfo.config(text=f'{self.output.shape[0]} lignes × {self.output.shape[1]} features numériques — {int(self.output.isna().sum().sum())} valeurs manquantes');self.log.insert('end','Transformation terminée.\n');self._show_step(4)
  except queue.Empty:pass
  self.after(100,self.poll)
 def export(self):
  if self.pipe is None:messagebox.showwarning('Export','Effectuez une transformation avant export.');return
  folder=filedialog.askdirectory();
  if not folder:return
  path=Path(folder)
  try:
   self.output.to_csv(path/'dataset_transformed.csv',index=False);export_report(path/'transformation_report',self.df.drop(columns=[self.target.get()],errors='ignore'),self.configs,list(self.output.columns),pipeline=self.pipe,transformed=self.output,dataset=getattr(self,'dataset_name',''),mode=self.mode.get(),target=self.target.get());joblib.dump(self.pipe,path/'preprocessing_pipeline.joblib')
   if self.train is not None:
    self.train.assign(**{self.target.get():self.target_train}).to_csv(path/'train_transformed.csv',index=False)
    self.test.assign(**{self.target.get():self.target_test}).to_csv(path/'test_transformed.csv',index=False)
   self.last_report=path/'transformation_report.html'
   messagebox.showinfo('Export','Fichiers enregistrés dans '+str(path))
  except Exception as e:messagebox.showerror('Export',str(e))

 def open_report(self):
  if getattr(self,'last_report',None) and self.last_report.exists():webbrowser.open(self.last_report.as_uri())
  else:messagebox.showinfo('Rapport','Exportez les résultats pour générer le rapport HTML.')
