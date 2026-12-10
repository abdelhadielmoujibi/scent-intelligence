# Animations Manim — formules des modèles

Ce dossier utilise la bibliothèque [Manim Community](https://www.manim.community/) pour illustrer les formules mathématiques des modèles de Scent Intelligence. Les formules et les chiffres affichés proviennent du code réel du projet, pas d'exemples génériques.

| Fichier | Modèle | Source des formules |
| --- | --- | --- |
| `decision_tree.py` | Arbre de décision CART (modèle déployé) | `model/decision_tree/train_tracker_model.py` et `tracker_compatible_model.pkl` |
| `logistic_regression.py` | Régression logistique | `model/logistic_regression/logistic_regression.ipynb` |

## Scènes

**Arbre de décision** (`decision_tree.py`)

| Scène | Contenu |
| --- | --- |
| `IntroArbre` | La tâche : prédire `y ∈ {0, 1}` à partir des 9 caractéristiques de session |
| `Entropie` | `H(p) = -p log₂ p - (1-p) log₂(1-p)`, courbe animée ; comparaison avec Gini `2p(1-p)` |
| `GainInformation` | Premier split réellement appris (`Administrative_Duration ≤ 0,029`) : impureté pondérée et gain = 0,0773 |
| `SeuilOptimal` | Seuils candidats `(x₍ₖ₎ + x₍ₖ₊₁₎)/2`, taille minimale des feuilles, choix de l'argmax du gain |
| `PredictionFeuille` | `p̂ = n₁/n` dans la feuille, seuil 0,5, règles d'arrêt (profondeur 8, n < 10, nœud pur, gain ≤ 10⁻⁷) |
| `ArbreDecisionComplet` | Toutes les scènes à la suite |

**Régression logistique** (`logistic_regression.py`)

| Scène | Contenu |
| --- | --- |
| `ModeleLogistique` | Normalisation z-score, score linéaire `z = wᵀx + b`, probabilité `σ(z)` |
| `Sigmoide` | `σ(z) = 1/(1+e⁻ᶻ)`, courbe animée, règle `ŷ = 1 ⇔ z ≥ 0` |
| `CoutLogLoss` | Entropie croisée binaire, courbes `-log a` et `-log(1-a)` |
| `DescenteGradient` | `∂J/∂w = (1/m)Xᵀ(a-y)`, mises à jour, bille qui descend la courbe de coût |
| `Regularisation` | Pénalités L1 `λΣ|w|` et L2 `(λ/2)Σw²`, leurs gradients, biais non pénalisé |
| `CaracteristiquesPolynomiales` | Ajout des carrés `xⱼ²` : une frontière linéaire devient possible |
| `LogistiqueComplet` | Toutes les scènes à la suite |

## Générer les vidéos sur la VM (recommandé)

Le script `render_videos.sh` rend les deux vidéos complètes, les copie dans `Manim/videos/` et vérifie que chaque fichier existe. S'il se termine sans erreur, les vidéos sont enregistrées.

```sh
# Depuis la racine du projet, sur la VM
bash Manim/render_videos.sh        # 1080p (par défaut)
bash Manim/render_videos.sh m      # 720p, plus rapide (l = 480p, k = 4K)
```

Résultat :

```text
Manim/videos/arbre_de_decision_1080p60.mp4
Manim/videos/regression_logistique_1080p60.mp4
```

**Avec Docker** (utilisé automatiquement s'il est disponible) : le script utilise l'image officielle `manimcommunity/manim`, qui contient déjà LaTeX. Rien d'autre à installer. Le premier lancement télécharge l'image (environ 1 à 2 Go) ; vérifiez l'espace disque avec `df -h`.

**Sans Docker** (Ubuntu/Debian), installez d'abord Manim et LaTeX, puis lancez le script avec `MODE=native` :

```sh
sudo apt update
sudo apt install -y python3-pip python3-venv build-essential pkg-config \
  libcairo2-dev libpango1.0-dev ffmpeg \
  texlive texlive-latex-extra texlive-fonts-recommended cm-super dvisvgm
python3 -m venv ~/manim-venv && source ~/manim-venv/bin/activate
pip install -r Manim/requirements.txt
MODE=native bash Manim/render_videos.sh
```

## Récupérer les vidéos sur votre ordinateur

Depuis votre ordinateur (pas depuis la VM) :

```sh
scp <utilisateur>@<ip-de-la-vm>:<chemin-du-projet>/Manim/videos/*.mp4 .
```

Le script affiche la commande avec le bon chemin à la fin du rendu. Les dossiers `media/` et `videos/` sont ignorés par Git : les vidéos ne sont pas commitées.

## Rendre une seule scène

```sh
cd Manim
manim -ql decision_tree.py Entropie                        # aperçu rapide 480p
manim -qh logistic_regression.py Sigmoide                  # 1080p
manim -ql -a decision_tree.py                              # toutes les scènes du fichier
```

N'ajoutez pas `-p` sur la VM : cette option ouvre un lecteur vidéo, et une VM n'a pas d'écran. Les vidéos d'une seule scène sont écrites dans `Manim/media/videos/<fichier>/<qualité>/`.
