"""PredictionKNN Pro: interface Tkinter moderne, pedagogique et locale."""
from __future__ import annotations
import os
import time
import tkinter as tk
from collections import Counter
from tkinter import filedialog, messagebox, ttk
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
from matplotlib.figure import Figure
from knn_core import (KNNValidationError, PreparedData, build_sklearn_model, class_counts,
    dataset_profile, load_csv_file, numeric_columns, predict_manual, predict_sklearn,
    prepare_data, rank_observations, standardize_data, target_candidates, validate_k, validate_observation)

NAVY, NAVY2, BLUE, BG, CARD, TEXT, MUTED = "#0F172A", "#172554", "#2563EB", "#F4F7FB", "#FFFFFF", "#162033", "#64748B"
PAGES = (("dashboard", "▦  Dashboard"), ("import", "⇧  Import Dataset"), ("explorer", "◫  Data Explorer"),
         ("configuration", "⚙  Configuration"), ("manual", "≡  KNN Manual"), ("visualization", "◉  KNN Visualization"),
         ("sklearn", "⌘  Scikit-learn"), ("comparison", "⇄  Model Comparison"), ("api", "⌁  API"), ("about", "ⓘ  About Project"))


class ScrollPage(ttk.Frame):
    """Canvas + frame avec une scrollbar unique par page."""
    def __init__(self, parent):
        super().__init__(parent, style="App.TFrame")
        self.canvas = tk.Canvas(self, bg=BG, highlightthickness=0)
        bar = ttk.Scrollbar(self, orient="vertical", command=self.canvas.yview)
        self.canvas.configure(yscrollcommand=bar.set)
        self.body = ttk.Frame(self.canvas, style="App.TFrame", padding=(28, 24, 28, 34))
        self.window = self.canvas.create_window((0, 0), window=self.body, anchor="nw")
        self.canvas.pack(side="left", fill="both", expand=True); bar.pack(side="right", fill="y")
        self.body.bind("<Configure>", lambda _e: self.canvas.configure(scrollregion=self.canvas.bbox("all")))
        self.canvas.bind("<Configure>", lambda e: self.canvas.itemconfigure(self.window, width=e.width))


class KNNApplication(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("PredictionKNN Pro — Machine Learning Explorer"); self.geometry("1360x860"); self.minsize(1060, 680); self.configure(bg=BG)
        self.columns, self.rows, self.feature_order, self.value_entries = [], [], [], {}
        self.profile, self.last_data, self.display_data = {}, None, None
        self.last_values, self.last_neighbors, self.last_votes = [], [], Counter()
        self.manual_prediction = self.sklearn_prediction = "—"; self.manual_ms = self.sklearn_ms = 0.0; self.manual_step = 0
        self.target_var, self.k_var, self.metric_var, self.standardize_var = tk.StringVar(), tk.StringVar(value="3"), tk.StringVar(value="euclidean"), tk.BooleanVar(value=False)
        self.status_var = tk.StringVar(value="Prêt. Importez un dataset pour commencer.")
        self.pages, self.nav = {}, {}
        self._style(); self._shell(); self.bind_all("<MouseWheel>", self._wheel, add="+"); self.show_page("dashboard")

    def _style(self):
        s = ttk.Style(self); s.theme_use("clam")
        s.configure("App.TFrame", background=BG); s.configure("Card.TLabelframe", background=CARD, borderwidth=0)
        s.configure("Card.TLabelframe.Label", background=CARD, foreground=TEXT, font=("Segoe UI", 11, "bold"))
        s.configure("Title.TLabel", background=BG, foreground=TEXT, font=("Segoe UI", 23, "bold")); s.configure("Sub.TLabel", background=BG, foreground=MUTED, font=("Segoe UI", 10))
        s.configure("Primary.TButton", background=BLUE, foreground="white", padding=(14, 8), font=("Segoe UI", 10, "bold")); s.map("Primary.TButton", background=[("active", "#1D4ED8")])
        s.configure("Secondary.TButton", background="#E8EEF8", foreground=NAVY, padding=(11, 7), font=("Segoe UI", 10, "bold"))
        s.configure("Treeview", background=CARD, fieldbackground=CARD, foreground=TEXT, rowheight=27, font=("Segoe UI", 9)); s.configure("Treeview.Heading", background="#E8EEF8", foreground=NAVY, font=("Segoe UI", 9, "bold"))

    def card(self, parent, title): return ttk.LabelFrame(parent, text=title, style="Card.TLabelframe", padding=16)
    def header(self, page, title, subtitle):
        ttk.Label(page, text=title, style="Title.TLabel").pack(anchor="w"); ttk.Label(page, text=subtitle, style="Sub.TLabel", wraplength=980).pack(anchor="w", pady=(3, 18))
    def stat(self, parent, title, detail):
        box = tk.Frame(parent, bg=CARD, padx=14, pady=12); box.pack(side="left", fill="both", expand=True, padx=(0, 8))
        tk.Label(box, text=title.upper(), bg=CARD, fg=MUTED, font=("Segoe UI", 8, "bold")).pack(anchor="w")
        value = tk.Label(box, text="—", bg=CARD, fg=TEXT, font=("Segoe UI", 17, "bold")); value.pack(anchor="w", pady=(3, 0))
        tk.Label(box, text=detail, bg=CARD, fg=MUTED, font=("Segoe UI", 8)).pack(anchor="w"); return value
    def table(self, parent, columns, height=7):
        wrap = tk.Frame(parent, bg=CARD); wrap.pack(fill="both", expand=True); tree = ttk.Treeview(wrap, columns=columns, show="headings", height=height)
        for col in columns: tree.heading(col, text=col); tree.column(col, width=max(105, 840 // max(1, len(columns))), minwidth=75, anchor="w")
        y = ttk.Scrollbar(wrap, orient="vertical", command=tree.yview); x = ttk.Scrollbar(wrap, orient="horizontal", command=tree.xview); tree.configure(yscrollcommand=y.set, xscrollcommand=x.set)
        tree.grid(row=0, column=0, sticky="nsew"); y.grid(row=0, column=1, sticky="ns"); x.grid(row=1, column=0, sticky="ew"); wrap.grid_rowconfigure(0, weight=1); wrap.grid_columnconfigure(0, weight=1); return tree
    def clear(self, tree):
        for item in tree.get_children(): tree.delete(item)

    def _shell(self):
        side = tk.Frame(self, bg=NAVY, width=244); side.pack(side="left", fill="y"); side.pack_propagate(False)
        tk.Label(side, text="PredictionKNN", bg=NAVY, fg="white", font=("Segoe UI", 19, "bold")).pack(anchor="w", padx=22, pady=(25, 1)); tk.Label(side, text="PRO  •  MACHINE LEARNING", bg=NAVY, fg="#9FB1CE", font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=22, pady=(0, 23))
        for key, label in PAGES:
            b = tk.Button(side, text=label, command=lambda n=key: self.show_page(n), anchor="w", bd=0, bg=NAVY, fg="#D6E1F2", activebackground=NAVY2, activeforeground="white", font=("Segoe UI", 10), padx=20, pady=9, cursor="hand2"); b.pack(fill="x"); self.nav[key] = b
        tk.Label(side, text="KNN • 5 features • local", bg=NAVY, fg="#7C90B1", font=("Segoe UI", 8)).pack(side="bottom", anchor="w", padx=22, pady=20)
        main = ttk.Frame(self, style="App.TFrame"); main.pack(side="left", fill="both", expand=True)
        for key, _ in PAGES: self.pages[key] = ScrollPage(main)
        self._dashboard(); self._import(); self._explorer(); self._configuration(); self._manual(); self._visualization(); self._sklearn(); self._comparison(); self._api(); self._about()
        tk.Label(self, textvariable=self.status_var, anchor="w", bg="#E8EEF8", fg="#40516E", padx=12, pady=5, font=("Segoe UI", 9)).pack(side="bottom", fill="x")

    def _wheel(self, event):
        page = next((p for p in self.pages.values() if p.winfo_ismapped()), None)
        if not page or not event.delta: return
        widget = self.winfo_containing(event.x_root, event.y_root)
        while widget:
            if widget is page: page.canvas.yview_scroll(-int(event.delta / 120), "units"); return
            widget = widget.master
    def show_page(self, name):
        for key, page in self.pages.items(): page.pack_forget(); self.nav[key].configure(bg=NAVY)
        self.pages[name].pack(fill="both", expand=True); self.nav[name].configure(bg=NAVY2)
        if name == "explorer": self.refresh_explorer()
        if name == "manual": self.render_manual()
        if name == "visualization": self.draw_viz()
        if name == "sklearn": self.refresh_sklearn()
        if name == "comparison": self.refresh_comparison()

    def _dashboard(self):
        p = self.pages["dashboard"].body; self.header(p, "PredictionKNN Pro", "Un environnement local pour comprendre, configurer et comparer une classification KNN à cinq variables.")
        row = ttk.Frame(p, style="App.TFrame"); row.pack(fill="x"); self.d_rows = self.stat(row, "Observations", "jeu chargé"); self.d_features = self.stat(row, "Features", "sélectionnées / 5"); self.d_classes = self.stat(row, "Classes", "détectées"); self.d_k = self.stat(row, "K", "voisins actuels"); self.d_prediction = self.stat(row, "Prédiction", "dernier résultat")
        c = self.card(p, "Actions rapides"); c.pack(fill="x", pady=18)
        for label, target in (("Importer un dataset", "import"), ("Configurer le modèle", "configuration"), ("Lancer une classification", "configuration"), ("Consulter les résultats", "comparison")): ttk.Button(c, text=label, style="Primary.TButton" if target in ("import", "configuration") else "Secondary.TButton", command=lambda n=target: self.show_page(n)).pack(side="left", padx=(0, 10))
        c = self.card(p, "État du modèle"); c.pack(fill="x"); self.dashboard_status = ttk.Label(c, text="Aucun dataset importé.", background=CARD, foreground=MUTED, wraplength=900, justify="left", font=("Segoe UI", 10)); self.dashboard_status.pack(anchor="w")

    def _import(self):
        p = self.pages["import"].body; self.header(p, "Import Dataset", "Chargez un CSV ou TSV. Le séparateur est détecté automatiquement et aucune donnée n’est supprimée automatiquement.")
        c = self.card(p, "Source de données"); c.pack(fill="x"); ttk.Button(c, text="Choisir un fichier CSV / TSV", style="Primary.TButton", command=self.load_file).pack(side="left"); self.import_info = ttk.Label(c, text="Aucun fichier chargé.", background=CARD, foreground=MUTED); self.import_info.pack(side="left", padx=14)
        c = self.card(p, "Validation et qualité"); c.pack(fill="x", pady=16); self.import_validation = ttk.Label(c, text="Les contrôles apparaîtront après import.", background=CARD, foreground=MUTED, wraplength=900, justify="left"); self.import_validation.pack(anchor="w")
        c = self.card(p, "Aperçu du dataset (20 premières lignes)"); c.pack(fill="both", expand=True); self.import_preview = self.table(c, [], 10)
    def load_file(self):
        path = filedialog.askopenfilename(title="Importer un dataset", filetypes=[("Datasets", "*.csv *.tsv *.txt"), ("Tous", "*.*")])
        if not path: return
        try:
            self.columns, self.rows = load_csv_file(path); self.profile = dataset_profile(self.columns, self.rows); candidates = target_candidates(self.columns, self.rows); self.target_var.set((candidates or self.columns)[0])
            self.import_info.config(text=f"{os.path.basename(path)}  •  {len(self.rows)} lignes  •  {len(self.columns)} colonnes")
            missing = sum(self.profile["missing"].values()); self.import_validation.config(text=f"Colonnes numériques : {len(self.profile['numeric_columns'])} | catégorielles : {len(self.profile['categorical_columns'])} | valeurs manquantes : {missing}. Les données sont uniquement analysées.")
            self.fill(self.import_preview, self.columns, [[r[n] for n in self.columns] for r in self.rows[:20]]); self.refresh_config(); self.update_dashboard(); self.status_var.set("Dataset importé avec succès. Configurez exactement cinq features."); self.show_page("explorer")
        except KNNValidationError as e: self.status_var.set("Import refusé : " + str(e)); messagebox.showerror("Import impossible", str(e))

    def _explorer(self):
        p = self.pages["explorer"].body; self.header(p, "Data Explorer", "Structure, statistiques descriptives, classes et valeurs atypiques sont affichées sans modifier le dataset.")
        c = self.card(p, "Bilan du dataset"); c.pack(fill="x"); self.explorer_summary = ttk.Label(c, text="Importez un dataset pour explorer ses données.", background=CARD, foreground=MUTED, wraplength=900, justify="left"); self.explorer_summary.pack(anchor="w")
        c = self.card(p, "Statistiques descriptives et valeurs atypiques (IQR)"); c.pack(fill="both", expand=True, pady=16); self.stats_tree = self.table(c, ["Feature", "Min", "Moyenne", "Médiane", "Max", "Atypiques"], 7)
        c = self.card(p, "Distributions"); c.pack(fill="both", expand=True); self.exp_fig = Figure(figsize=(8, 3.5), dpi=100, facecolor=CARD); self.exp_ax1, self.exp_ax2 = self.exp_fig.subplots(1, 2); self.exp_canvas = FigureCanvasTkAgg(self.exp_fig, c); self.exp_canvas.get_tk_widget().pack(fill="both", expand=True)
    def refresh_explorer(self):
        if not self.rows: return
        self.explorer_summary.config(text=f"{self.profile['rows']} observations, {self.profile['columns']} colonnes. Numériques : {', '.join(self.profile['numeric_columns']) or 'aucune'}. Catégorielles : {', '.join(self.profile['categorical_columns']) or 'aucune'}.")
        self.clear(self.stats_tree)
        for n, v in self.profile["statistics"].items(): self.stats_tree.insert("", "end", values=(n, *(f"{v[k]:.3g}" for k in ("min", "mean", "median", "max")), self.profile["outliers"][n]))
        self.exp_ax1.clear(); self.exp_ax2.clear(); nums = self.profile["numeric_columns"]
        if nums:
            n = nums[0]; self.exp_ax1.hist([float(r[n]) for r in self.rows], bins=min(12, max(4, len(self.rows)//2)), color=BLUE); self.exp_ax1.set_title(f"Distribution : {n}", fontsize=10)
        if self.target_var.get() in self.columns:
            counts = class_counts(self.rows, self.target_var.get()); self.exp_ax2.bar(list(counts), list(counts.values()), color=[BLUE, "#7C3AED", "#0F766E", "#EA580C"][:len(counts)]); self.exp_ax2.set_title(f"Classes : {self.target_var.get()}", fontsize=10)
        self.exp_fig.tight_layout(); self.exp_canvas.draw_idle()

    def _configuration(self):
        p = self.pages["configuration"].body; self.header(p, "Configuration KNN", "Cible, ordre des cinq features, K, métrique et standardisation sont partagés par le KNN manuel et scikit-learn.")
        c = self.card(p, "Paramètres du modèle"); c.pack(fill="x"); ttk.Label(c, text="Cible :", background=CARD).grid(row=0, column=0, sticky="w"); self.target_box = ttk.Combobox(c, textvariable=self.target_var, state="readonly", width=22); self.target_box.grid(row=0, column=1, padx=(8,22)); self.target_box.bind("<<ComboboxSelected>>", lambda _e: self.refresh_config())
        ttk.Label(c, text="K :", background=CARD).grid(row=0, column=2); ttk.Entry(c, textvariable=self.k_var, width=7).grid(row=0, column=3, padx=(8,22)); ttk.Label(c, text="Distance :", background=CARD).grid(row=0, column=4); ttk.Combobox(c, textvariable=self.metric_var, state="readonly", values=("euclidean", "manhattan"), width=14).grid(row=0, column=5, padx=8)
        ttk.Checkbutton(c, text="Standardiser les features", variable=self.standardize_var).grid(row=1, column=0, columnspan=3, sticky="w", pady=(10,2)); ttk.Label(c, text="StandardScaler est ajusté sur les données d’entraînement puis réutilisé pour le nouvel individu. Les échelles différentes influencent les distances.", background=CARD, foreground=MUTED, wraplength=800).grid(row=2, column=0, columnspan=6, sticky="w")
        row = ttk.Frame(p, style="App.TFrame"); row.pack(fill="x", pady=16); a = self.card(row, "Features numériques disponibles"); a.pack(side="left", fill="both", expand=True, padx=(0,8)); self.available = tk.Listbox(a, height=7, exportselection=False, font=("Segoe UI", 10)); self.available.pack(fill="both", expand=True)
        controls = ttk.Frame(row, style="App.TFrame"); controls.pack(side="left", padx=4); ttk.Button(controls, text="Ajouter →", style="Secondary.TButton", command=self.add_feature).pack(pady=(20,6)); ttk.Button(controls, text="← Retirer", style="Secondary.TButton", command=self.remove_feature).pack(pady=6)
        b = self.card(row, "Features sélectionnées — ordre du modèle"); b.pack(side="left", fill="both", expand=True, padx=(8,0)); self.selected = tk.Listbox(b, height=7, exportselection=False, font=("Segoe UI", 10)); self.selected.pack(side="left", fill="both", expand=True); mv = tk.Frame(b, bg=CARD); mv.pack(side="left", padx=8); ttk.Button(mv, text="↑", width=3, command=lambda: self.move(-1)).pack(pady=(7,5)); ttk.Button(mv, text="↓", width=3, command=lambda: self.move(1)).pack()
        self.selection_hint = ttk.Label(p, text="Sélectionnez exactement 5 features.", style="Sub.TLabel"); self.selection_hint.pack(anchor="w")
        c = self.card(p, "Nouvel individu — cinq valeurs à classifier"); c.pack(fill="x", pady=13); self.values_frame = tk.Frame(c, bg=CARD); self.values_frame.pack(fill="x")
        bottom = ttk.Frame(p, style="App.TFrame"); bottom.pack(fill="x"); self.predict_button = ttk.Button(bottom, text="Lancer la classification", style="Primary.TButton", command=self.predict, state="disabled"); self.predict_button.pack(side="left"); ttk.Button(bottom, text="Réinitialiser l’expérience", style="Secondary.TButton", command=self.reset).pack(side="left", padx=10); self.config_result = ttk.Label(bottom, text="Configuration en attente.", style="Sub.TLabel"); self.config_result.pack(side="left")
    def refresh_config(self):
        if not self.rows: return
        candidates = target_candidates(self.columns, self.rows); self.target_box["values"] = candidates or self.columns
        nums = [n for n in numeric_columns(self.columns, self.rows) if n != self.target_var.get()]; self.feature_order = [n for n in self.feature_order if n in nums]
        if not self.feature_order and len(nums) >= 5: self.feature_order = nums[:5]
        self.available.delete(0,"end"); self.selected.delete(0,"end")
        for n in nums:
            if n not in self.feature_order: self.available.insert("end", n)
        for n in self.feature_order: self.selected.insert("end", n)
        self.rebuild_inputs(); self.update_dashboard()
    def add_feature(self):
        choice = self.available.curselection()
        if not choice: return
        if len(self.feature_order) >= 5: self.status_var.set("Cinq features sont déjà sélectionnées."); return
        self.feature_order.append(self.available.get(choice[0])); self.refresh_config()
    def remove_feature(self):
        choice = self.selected.curselection()
        if choice: self.feature_order.pop(choice[0]); self.refresh_config()
    def move(self, direction):
        choice = self.selected.curselection()
        if not choice: return
        i, j = choice[0], choice[0]+direction
        if 0 <= j < len(self.feature_order): self.feature_order[i], self.feature_order[j] = self.feature_order[j], self.feature_order[i]; self.refresh_config(); self.selected.selection_set(j)
    def rebuild_inputs(self):
        for child in self.values_frame.winfo_children(): child.destroy()
        self.value_entries = {}
        for i, n in enumerate(self.feature_order):
            ttk.Label(self.values_frame, text=f"{i+1}. {n}", background=CARD).grid(row=i//3, column=(i%3)*2, sticky="w", padx=(0,8), pady=5); e = ttk.Entry(self.values_frame, width=15); e.grid(row=i//3, column=(i%3)*2+1, sticky="w", padx=(0,18), pady=5); self.value_entries[n] = e
        valid = len(self.feature_order)==5; self.selection_hint.config(text=f"{len(self.feature_order)}/5 features sélectionnées : {', '.join(self.feature_order) or 'aucune'}." if valid else f"{len(self.feature_order)}/5 features sélectionnées. La classification requiert exactement cinq features."); self.predict_button.config(state="normal" if valid else "disabled")
    def current(self):
        if not self.rows: raise KNNValidationError("Importez un dataset avant de classifier.")
        data = prepare_data(self.rows, self.columns, self.target_var.get(), self.feature_order, required_feature_count=5); values = validate_observation([self.value_entries[n].get() for n in self.feature_order], 5)
        try: k = int(self.k_var.get())
        except ValueError as exc: raise KNNValidationError("k doit etre un entier positif.") from exc
        validate_k(k, len(data.X)); return data, values, k
    def predict(self):
        try:
            raw, raw_values, k = self.current(); data, values = raw, raw_values
            if self.standardize_var.get(): data, values, _ = standardize_data(raw, raw_values)
            start=time.perf_counter(); manual, neighbors, votes = predict_manual(data, values, k, self.metric_var.get()); self.manual_ms=(time.perf_counter()-start)*1000
            model=build_sklearn_model(data,k,self.metric_var.get()); start=time.perf_counter(); sklearn=predict_sklearn(data,values,k,model,self.metric_var.get()); self.sklearn_ms=(time.perf_counter()-start)*1000
            self.last_data,self.display_data,self.last_values,self.last_neighbors,self.last_votes=data,raw,values,neighbors,votes; self.manual_prediction,self.sklearn_prediction=manual,sklearn
            self.config_result.config(text=f"Prédiction : {manual} — méthodes {'concordantes' if manual==sklearn else 'différentes'}.", foreground="#15803D" if manual==sklearn else "#B91C1C"); self.status_var.set(f"Classification terminée : {manual}. Les temps sur petit dataset sont indicatifs."); self.update_dashboard(); self.refresh_manual(); self.refresh_sklearn(); self.refresh_comparison(); self.draw_viz()
        except KNNValidationError as e: self.status_var.set("Configuration invalide : "+str(e)); messagebox.showerror("Classification impossible",str(e))
    def reset(self):
        if not messagebox.askyesno("Réinitialiser", "Effacer la dernière prédiction et les valeurs saisies ?"): return
        for e in self.value_entries.values(): e.delete(0,"end")
        self.last_data=self.display_data=None; self.last_values=[]; self.last_neighbors=[]; self.last_votes=Counter(); self.manual_prediction=self.sklearn_prediction="—"; self.config_result.config(text="Expérience réinitialisée."); self.update_dashboard()

    def _manual(self):
        p=self.pages["manual"].body; self.header(p,"KNN Manual","Parcours pédagogique : données, distances dans cinq dimensions, classement, voisins, vote et classe prédite.")
        c=self.card(p,"Parcours pédagogique"); c.pack(fill="x"); ttk.Button(c,text="← Précédent",style="Secondary.TButton",command=lambda:self.step(-1)).pack(side="left"); self.manual_title=ttk.Label(c,text="Étape 1",background=CARD,foreground=TEXT,font=("Segoe UI",12,"bold")); self.manual_title.pack(side="left",padx=16); ttk.Button(c,text="Suivant →",style="Primary.TButton",command=lambda:self.step(1)).pack(side="left")
        c=self.card(p,"Explication et calcul"); c.pack(fill="x",pady=16); self.manual_text=ttk.Label(c,text="Lancez une classification.",background=CARD,foreground=MUTED,wraplength=940,justify="left",font=("Segoe UI",10)); self.manual_text.pack(anchor="w")
        c=self.card(p,"Distances et classement"); c.pack(fill="both",expand=True); self.manual_tree=self.table(c,["Rang","Observation","Classe","Différences (5 features)","Distance"],9)
    def step(self,d): self.manual_step=max(0,min(4,self.manual_step+d)); self.render_manual()
    def refresh_manual(self):
        if not self.last_data:return
        self.clear(self.manual_tree)
        for rank,item in enumerate(rank_observations(self.last_data,self.last_values,self.metric_var.get()),1): self.manual_tree.insert("","end",values=(rank,item["index"]+1,item["label"],", ".join(f"{n}:{v:+.3g}" for n,v in zip(self.last_data.feature_names,item["differences"])),f"{item['distance']:.5g}"))
        self.render_manual()
    def render_manual(self):
        titles=("1 / 5 — Données et nouvel individu","2 / 5 — Formule et différences","3 / 5 — Classement","4 / 5 — K voisins","5 / 5 — Vote et décision"); self.manual_title.config(text=titles[self.manual_step])
        if not self.last_data: self.manual_text.config(text="Aucune expérience active. Configurez cinq features et lancez une classification."); return
        formula="√Σ(xᵢ − yᵢ)²" if self.metric_var.get()=="euclidean" else "Σ|xᵢ − yᵢ|"
        texts=(f"{len(self.last_data.X)} observations. Ordre strict des features : {', '.join(self.last_data.feature_names)}.",f"Métrique {self.metric_var.get()} : {formula}. Standardisation : {'active' if self.standardize_var.get() else 'désactivée'}.","Le tableau trie toutes les distances réelles en cinq dimensions ; ce n’est pas une projection 2D.","Voisins retenus : "+", ".join(f"#{x['index']+1} ({x['label']}, {x['distance']:.4g})" for x in self.last_neighbors)+".",f"Vote : {', '.join(f'{n} = {v}' for n,v in self.last_votes.items())}. Classe finale : {self.manual_prediction}.")
        self.manual_text.config(text=texts[self.manual_step])

    def _visualization(self):
        p=self.pages["visualization"].body; self.header(p,"KNN Visualization","La projection affiche deux features choisies ; la classification et les distances utilisent toujours les cinq variables.")
        c=self.card(p,"Axes de projection 2D"); c.pack(fill="x"); self.x_var,self.y_var=tk.StringVar(),tk.StringVar(); ttk.Label(c,text="Axe X",background=CARD).pack(side="left"); self.xbox=ttk.Combobox(c,textvariable=self.x_var,state="readonly",width=18); self.xbox.pack(side="left",padx=7); self.xbox.bind("<<ComboboxSelected>>",lambda _e:self.draw_viz()); ttk.Label(c,text="Axe Y",background=CARD).pack(side="left",padx=(12,0)); self.ybox=ttk.Combobox(c,textvariable=self.y_var,state="readonly",width=18); self.ybox.pack(side="left",padx=7); self.ybox.bind("<<ComboboxSelected>>",lambda _e:self.draw_viz())
        c=self.card(p,"Données, voisins et votes"); c.pack(fill="both",expand=True,pady=16); self.viz_fig=Figure(figsize=(9,5),dpi=100,facecolor=CARD); self.viz_ax,self.vote_ax=self.viz_fig.subplots(1,2); self.viz_canvas=FigureCanvasTkAgg(self.viz_fig,c); self.viz_canvas.get_tk_widget().pack(fill="both",expand=True)
    def draw_viz(self):
        self.viz_ax.clear();self.vote_ax.clear()
        if not self.last_data or not self.display_data: self.viz_ax.text(.5,.5,"Lancez une classification.",ha="center",va="center");self.viz_ax.set_axis_off();self.vote_ax.set_axis_off();self.viz_canvas.draw_idle();return
        f=self.display_data.feature_names;self.xbox["values"]=f;self.ybox["values"]=f
        if self.x_var.get() not in f:self.x_var.set(f[0])
        if self.y_var.get() not in f:self.y_var.set(f[1])
        x,y=f.index(self.x_var.get()),f.index(self.y_var.get()); colors=(BLUE,"#7C3AED","#0F766E","#EA580C","#DB2777")
        for color,label in zip(colors,dict.fromkeys(self.display_data.y)):
            points=[r for r,l in zip(self.display_data.X,self.display_data.y) if l==label];self.viz_ax.scatter([q[x] for q in points],[q[y] for q in points],label=label,color=color,s=48)
        vals=[float(self.value_entries[n].get()) for n in f];self.viz_ax.scatter(vals[x],vals[y],marker="*",s=180,color=TEXT,label="Nouvel individu",zorder=5)
        for item in self.last_neighbors:
            r=self.display_data.X[item["index"]];self.viz_ax.plot([vals[x],r[x]],[vals[y],r[y]],"--",color="#94A3B8")
        self.viz_ax.set_title("Projection 2D (calcul en 5D)",fontsize=10);self.viz_ax.set_xlabel(f[x]);self.viz_ax.set_ylabel(f[y]);self.viz_ax.legend(fontsize=8);self.viz_ax.grid(alpha=.18);self.vote_ax.bar(list(self.last_votes),list(self.last_votes.values()),color=colors[:len(self.last_votes)]);self.vote_ax.set_title("Vote des K voisins",fontsize=10);self.vote_ax.set_ylabel("Nombre de voisins");self.viz_fig.tight_layout();self.viz_canvas.draw_idle()

    def _sklearn(self):
        p=self.pages["sklearn"].body;self.header(p,"Scikit-learn","KNeighborsClassifier reçoit strictement les mêmes observations, ordre des features, métrique et prétraitement que le calcul manuel.")
        c=self.card(p,"Paramètres du modèle");c.pack(fill="x");self.sklearn_info=ttk.Label(c,text="Aucun modèle exécuté.",background=CARD,foreground=MUTED,wraplength=900,justify="left");self.sklearn_info.pack(anchor="w")
        c=self.card(p,"Voisins et distances");c.pack(fill="both",expand=True,pady=16);self.sklearn_tree=self.table(c,["Rang","Observation","Classe","Distance","Vote"],9)
    def refresh_sklearn(self):
        if not self.last_data:return
        self.sklearn_info.config(text=f"KNeighborsClassifier(n_neighbors={len(self.last_neighbors)}, metric='{self.metric_var.get()}'). Features : {', '.join(self.last_data.feature_names)}. Prétraitement : {'StandardScaler' if self.standardize_var.get() else 'données brutes'}. Prédiction : {self.sklearn_prediction}.");self.clear(self.sklearn_tree)
        for i,item in enumerate(self.last_neighbors,1):self.sklearn_tree.insert("","end",values=(i,item["index"]+1,item["label"],f"{item['distance']:.5g}",self.last_votes[item["label"]]))
    def _comparison(self):
        p=self.pages["comparison"].body;self.header(p,"Model Comparison","Les deux méthodes exécutent la même requête. Les temps sur très petit dataset restent indicatifs.")
        row=ttk.Frame(p,style="App.TFrame");row.pack(fill="x");self.c_manual=self.stat(row,"KNN manuel","prédiction");self.c_sklearn=self.stat(row,"Scikit-learn","prédiction");self.c_match=self.stat(row,"Concordance","mêmes paramètres")
        c=self.card(p,"Analyse comparative");c.pack(fill="both",expand=True,pady=16);self.comparison_text=ttk.Label(c,text="Lancez une classification pour comparer les méthodes.",background=CARD,foreground=MUTED,wraplength=920,justify="left",font=("Segoe UI",10));self.comparison_text.pack(anchor="w")
    def refresh_comparison(self):
        self.c_manual.config(text=self.manual_prediction);self.c_sklearn.config(text=self.sklearn_prediction);same=self.manual_prediction==self.sklearn_prediction and self.manual_prediction!="—";self.c_match.config(text="Identiques" if same else "En attente" if self.manual_prediction=="—" else "Différentes",fg="#15803D" if same else TEXT)
        if self.last_data:self.comparison_text.config(text=f"KNN manuel — prédiction {self.manual_prediction}, {len(self.last_neighbors)} voisins, vote [{', '.join(f'{n}: {v}' for n,v in self.last_votes.items())}], temps ≈ {self.manual_ms:.4f} ms.\n\nScikit-learn — prédiction {self.sklearn_prediction}, mêmes voisins et distances par contrat de configuration, temps ≈ {self.sklearn_ms:.4f} ms.\n\nLe moteur manuel privilégie la transparence pédagogique ; scikit-learn fournit une implémentation éprouvée. Une mesure unique sur petit dataset varie avec la machine et la charge système.")

    def _api(self):
        p=self.pages["api"].body;self.header(p,"API locale","Réutilisez le même moteur de classification depuis un autre programme local.");c=self.card(p,"Routes et exemple");c.pack(fill="x")
        ttk.Label(c,text="POST /api/predire/manuelle\nPOST /api/predire/sklearn\n\nExemple JSON :\n{\"Age\": 30, \"Weight\": 70, \"Height\": 173, \"BloodPressure\": 119, \"Glucose\": 93}\n\npython api_knn.py --csv examples/sante_5_features.csv --target Class --features Age,Weight,Height,BloodPressure,Glucose --k 3 --metric euclidean --standardize\n\nToute requête exige exactement les clés configurées. Les erreurs sont retournées en JSON avec HTTP 400.",background=CARD,foreground=TEXT,justify="left",wraplength=920,font=("Cascadia Mono",9)).pack(anchor="w")
    def _about(self):
        p=self.pages["about"].body;self.header(p,"About PredictionKNN Pro","Application pédagogique de classification supervisée, locale et explicable.");c=self.card(p,"Principes de conception");c.pack(fill="x")
        ttk.Label(c,text="• Moteur partagé : interface, API, KNN manuel et scikit-learn utilisent le même contrat de données.\n• Reproductibilité : ordre des cinq features, K, métrique et standardisation visibles.\n• Pédagogie : distances, rang, voisins et vote accessibles pas à pas.\n• Confidentialité : application et API locales.\n\nLimite : une démonstration KNN ne remplace pas une évaluation train/test sur des données représentatives.",background=CARD,foreground=TEXT,justify="left",wraplength=920,font=("Segoe UI",10)).pack(anchor="w")
    def fill(self,tree,columns,rows):
        self.clear(tree);tree.configure(columns=columns)
        for n in columns:tree.heading(n,text=n);tree.column(n,width=max(105,840//max(1,len(columns))))
        for r in rows:tree.insert("","end",values=r)
    def update_dashboard(self):
        self.d_rows.config(text=str(len(self.rows)) if self.rows else "—");self.d_features.config(text=f"{len(self.feature_order)} / 5");classes=len(class_counts(self.rows,self.target_var.get())) if self.rows and self.target_var.get() else 0;self.d_classes.config(text=str(classes) if classes else "—");self.d_k.config(text=self.k_var.get() or "—");self.d_prediction.config(text=self.manual_prediction)
        msg="Aucun dataset importé. Importez un CSV pour démarrer une expérience reproductible." if not self.rows else f"Configuration incomplète : sélectionnez exactement 5 features (actuellement {len(self.feature_order)})." if len(self.feature_order)!=5 else f"Prêt : {', '.join(self.feature_order)} | cible : {self.target_var.get()} | métrique : {self.metric_var.get()}.";self.dashboard_status.config(text=msg)

if __name__ == "__main__": KNNApplication().mainloop()
