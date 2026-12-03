# pip install pandas scikit-learn imbalanced-learn
import pandas as pd
from collections import Counter

from imblearn.over_sampling import SMOTENC
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, f1_score

# 1) Charger les données
df = pd.read_csv("online_shoppers_intention.csv")
df["Revenue"] = df["Revenue"].astype(int)
df["Weekend"] = df["Weekend"].astype(int)

X = df.drop(columns="Revenue")
y = df["Revenue"]
print("Distribution originale :", Counter(y))

# 2) Colonnes catégorielles (SMOTE normal ne gère pas bien les catégories)
cat_cols = ["Month", "VisitorType", "Weekend",
            "OperatingSystems", "Browser", "Region", "TrafficType"]

# Encoder les textes en codes numériques pour SMOTENC
X_enc = X.copy()
mappings = {}
for c in ["Month", "VisitorType"]:
    X_enc[c], uniques = pd.factorize(X_enc[c])
    mappings[c] = uniques

# 3) Split AVANT SMOTE (très important : pas de SMOTE sur le test !)
X_train, X_test, y_train, y_test = train_test_split(
    X_enc, y, test_size=0.2, stratify=y, random_state=42
)

# 4) SMOTE uniquement sur le train
cat_idx = [X_train.columns.get_loc(c) for c in cat_cols]
smote = SMOTENC(categorical_features=cat_idx,
                sampling_strategy=1.0,   # 1.0 = 50/50 ; ex: 0.5 = minorité = 50% de la majorité
                k_neighbors=5,
                random_state=42)
X_res, y_res = smote.fit_resample(X_train, y_train)
print("Après SMOTE (train)    :", Counter(y_res))

# 5) Entraîner un modèle et évaluer sur le test ORIGINAL (non modifié)
model = RandomForestClassifier(n_estimators=300, random_state=42, n_jobs=-1)
model.fit(X_res, y_res)
pred = model.predict(X_test)
print(classification_report(y_test, pred, digits=3))
print("F1 (classe achat) :", round(f1_score(y_test, pred), 3))

# 6) (Optionnel) Sauvegarder le dataset équilibré, avec les textes d'origine
balanced = X_res.copy()
for c, uniques in mappings.items():
    balanced[c] = balanced[c].round().astype(int).map(lambda i: uniques[i])
balanced["Revenue"] = y_res.values
balanced.to_csv("online_shoppers_balanced_train.csv", index=False)
print("Fichier sauvegardé : online_shoppers_balanced_train.csv")