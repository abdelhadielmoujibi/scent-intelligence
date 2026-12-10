"""Arbre de décision (CART) — illustration Manim des formules du modèle choisi.

Le modèle illustré est celui réellement utilisé par le backend :
model/decision_tree/tracker_compatible_model.pkl, entraîné par
model/decision_tree/train_tracker_model.py (critère entropie, profondeur max 8,
au moins 5 sessions par feuille, seuil de décision 0,5).

Les chiffres de la scène « GainInformation » sont ceux du premier split
réellement appris par ce modèle.

Rendu (depuis ce dossier) :
    manim -pql decision_tree.py ArbreDecisionComplet   # toute la vidéo
    manim -pql decision_tree.py Entropie               # une seule scène
    manim -qh decision_tree.py ArbreDecisionComplet    # haute qualité
"""

from math import log2

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UL,
    UP,
    Arrow,
    Axes,
    Create,
    DashedLine,
    DecimalNumber,
    Dot,
    FadeIn,
    FadeOut,
    Indicate,
    Line,
    MathTex,
    RoundedRectangle,
    Scene,
    SurroundingRectangle,
    Text,
    TransformMatchingTex,
    ValueTracker,
    VGroup,
    Write,
    always_redraw,
    config,
)

# Palette (validée pour la lisibilité daltonienne sur fond sombre).
ACHAT = "#3987e5"       # classe 1 : la session se termine par un achat
PAS_ACHAT = "#d95926"   # classe 0 : pas d'achat
ACCENT = "#e4c985"      # mise en évidence
GRIS = "#9a9a94"
TEXTE = "#f0efec"

config.background_color = "#141413"


# --------------------------------------------------------------------------
# Fonctions mathématiques — identiques à train_tracker_model.py
# --------------------------------------------------------------------------
def entropie(p: float) -> float:
    """H(p) = -p log2 p - (1-p) log2 (1-p), avec 0·log 0 = 0."""
    h = 0.0
    for q in (p, 1.0 - p):
        if q > 0:
            h -= q * log2(q)
    return h


def gini(p: float) -> float:
    """Indice de Gini binaire : 1 - p² - (1-p)² = 2p(1-p)."""
    return 2.0 * p * (1.0 - p)


def ajuster(mob, marge: float = 0.8):
    """Réduit un objet trop large pour qu'il tienne dans le cadre."""
    limite = config.frame_width - marge
    if mob.width > limite:
        mob.scale_to_fit_width(limite)
    return mob


def titre(texte: str) -> Text:
    return Text(texte, font_size=40, color=TEXTE, weight="BOLD").to_edge(UP, buff=0.4)


def noeud(lignes, couleur=GRIS, largeur=3.6, hauteur=1.3) -> VGroup:
    """Boîte arrondie contenant quelques lignes de texte ou de MathTex."""
    contenu = VGroup(*lignes).arrange(DOWN, buff=0.12)
    boite = RoundedRectangle(
        corner_radius=0.18,
        width=max(largeur, contenu.width + 0.4),
        height=max(hauteur, contenu.height + 0.35),
        stroke_color=couleur,
        stroke_width=3,
        fill_color="#1f1f1d",
        fill_opacity=1,
    )
    contenu.move_to(boite)
    return VGroup(boite, contenu)


# --------------------------------------------------------------------------
# Scène 1 — Qu'est-ce que le modèle prédit ?
# --------------------------------------------------------------------------
class IntroArbre(Scene):
    def construct(self):
        t = titre("Arbre de décision CART")
        sous_titre = Text(
            "Prédire si une session de la boutique se termine par un achat",
            font_size=26,
            color=GRIS,
        ).next_to(t, DOWN, buff=0.25)
        self.play(Write(t), FadeIn(sous_titre, shift=DOWN * 0.2))

        objectif = MathTex(
            r"f(\mathbf{x}) \;=\; \hat{y} \in \{0, 1\}",
            font_size=48,
        ).shift(UP * 0.9)
        self.play(Write(objectif))

        entrees = Text(
            "x = 9 caractéristiques de la session :",
            font_size=26,
            color=TEXTE,
        ).next_to(objectif, DOWN, buff=0.5)
        noms = [
            "Administrative", "Administrative_Duration", "Informational",
            "Informational_Duration", "ProductRelated", "ProductRelated_Duration",
            "Month", "VisitorType", "Weekend",
        ]
        etiquettes = VGroup(
            *[Text(n, font_size=18, color=ACCENT) for n in noms]
        ).arrange_in_grid(rows=3, buff=(0.35, 0.2)).next_to(entrees, DOWN, buff=0.3)
        self.play(FadeIn(entrees))
        self.play(FadeIn(etiquettes, lag_ratio=0.08, run_time=2))

        classes = VGroup(
            VGroup(Dot(color=ACHAT, radius=0.1), Text("y = 1 : achat", font_size=24)).arrange(RIGHT),
            VGroup(Dot(color=PAS_ACHAT, radius=0.1), Text("y = 0 : pas d'achat", font_size=24)).arrange(RIGHT),
        ).arrange(RIGHT, buff=1.2).to_edge(DOWN, buff=0.5)
        self.play(FadeIn(classes))
        self.wait(2)


# --------------------------------------------------------------------------
# Scène 2 — Mesurer l'impureté d'un nœud : entropie (et Gini)
# --------------------------------------------------------------------------
class Entropie(Scene):
    def construct(self):
        t = titre("Impureté d'un nœud : l'entropie")
        self.play(Write(t))

        proportion = MathTex(
            r"p = \frac{n_{\text{achat}}}{n}",
            font_size=40,
        ).to_corner(UL, buff=0.6).shift(DOWN * 0.9)
        formule = MathTex(
            r"H(p) = -\,p\log_2 p \;-\; (1-p)\log_2(1-p)",
            font_size=40,
        ).next_to(proportion, DOWN, aligned_edge=LEFT, buff=0.35)
        self.play(Write(proportion))
        self.play(Write(formule))

        axes = Axes(
            x_range=[0, 1, 0.25],
            y_range=[0, 1.05, 0.5],
            x_length=6,
            y_length=3.6,
            tips=False,
            axis_config={"color": GRIS, "include_numbers": True, "font_size": 22},
        ).to_edge(RIGHT, buff=0.6).shift(DOWN * 0.7)
        lab_x = axes.get_x_axis_label(MathTex("p", font_size=30))
        lab_y = axes.get_y_axis_label(MathTex("H", font_size=30))
        courbe_h = axes.plot(entropie, x_range=[0.0005, 0.9995], color=ACCENT, stroke_width=4)
        self.play(Create(axes), FadeIn(lab_x, lab_y))
        self.play(Create(courbe_h), run_time=2)

        # Un point qui parcourt la courbe, avec un nœud « boules » à gauche.
        p = ValueTracker(0.1)
        point = always_redraw(lambda: Dot(axes.c2p(p.get_value(), entropie(p.get_value())), color=TEXTE, radius=0.09))
        repere = always_redraw(
            lambda: DashedLine(
                axes.c2p(p.get_value(), 0),
                axes.c2p(p.get_value(), entropie(p.get_value())),
                color=GRIS,
            )
        )

        def boules():
            n_total, n_achat = 10, round(p.get_value() * 10)
            pts = VGroup(*[
                Dot(radius=0.13, color=ACHAT if i < n_achat else PAS_ACHAT)
                for i in range(n_total)
            ]).arrange_in_grid(rows=2, buff=0.12)
            return pts.next_to(formule, DOWN, buff=0.7).align_to(formule, LEFT)

        noeud_boules = always_redraw(boules)
        valeur = always_redraw(
            lambda: VGroup(
                MathTex(r"H =", font_size=34),
                DecimalNumber(entropie(p.get_value()), num_decimal_places=3, font_size=34, color=ACCENT),
            ).arrange(RIGHT, buff=0.15).next_to(noeud_boules, DOWN, buff=0.35).align_to(formule, LEFT)
        )
        self.play(FadeIn(point, repere, noeud_boules, valeur))
        self.play(p.animate.set_value(0.5), run_time=2.5)
        pur = Text("p = 0,5 : nœud le plus mélangé, H = 1", font_size=22, color=ACCENT).next_to(valeur, DOWN, aligned_edge=LEFT)
        self.play(FadeIn(pur))
        self.wait(0.8)
        self.play(FadeOut(pur), p.animate.set_value(1.0), run_time=2.5)
        pur2 = Text("p = 0 ou 1 : nœud pur, H = 0", font_size=22, color=ACCENT).next_to(valeur, DOWN, aligned_edge=LEFT)
        self.play(FadeIn(pur2))
        self.wait(0.8)
        self.play(FadeOut(pur2), p.animate.set_value(0.3), run_time=1.5)

        # Gini, l'autre critère supporté par le code.
        courbe_g = axes.plot(gini, x_range=[0, 1], color=ACHAT, stroke_width=3)
        formule_g = MathTex(
            r"G(p) = 1 - p^2 - (1-p)^2 = 2p(1-p)",
            font_size=32,
            color=ACHAT,
        ).next_to(axes, UP, buff=0.15)
        self.play(Create(courbe_g), Write(formule_g))
        note = Text(
            "Le modèle déployé utilise l'entropie (criterion = \"entropy\").",
            font_size=22,
            color=GRIS,
        ).to_edge(DOWN, buff=0.35)
        self.play(FadeIn(note))
        self.wait(2)


# --------------------------------------------------------------------------
# Scène 3 — Gain d'information du premier split réellement appris
# --------------------------------------------------------------------------
# Valeurs réelles du nœud racine de tracker_compatible_model.pkl
# (n = sessions d'entraînement, p = proportion d'achats dans le nœud).
RACINE_N, RACINE_P = 16676, 0.5000
GAUCHE_N, GAUCHE_P = 5978, 0.283707
DROITE_N, DROITE_P = 10698, 0.620864


class GainInformation(Scene):
    def construct(self):
        t = titre("Choisir le meilleur split : le gain d'information")
        self.play(Write(t))

        racine = noeud([
            Text("Racine", font_size=22, color=GRIS),
            MathTex(rf"n = {RACINE_N}", font_size=30),
            MathTex(rf"p = {RACINE_P:.3f}\quad H = {entropie(RACINE_P):.3f}", font_size=30),
        ], couleur=ACCENT).shift(UP * 1.6)
        self.play(FadeIn(racine, shift=DOWN * 0.2))

        question = MathTex(r"\text{Administrative\_Duration} \le 0{,}029\;?", font_size=34, color=ACCENT).next_to(racine, DOWN, buff=0.25)
        self.play(Write(question))

        gauche = noeud([
            Text("Oui", font_size=22, color=GRIS),
            MathTex(rf"n_G = {GAUCHE_N}", font_size=30),
            MathTex(rf"p = {GAUCHE_P:.3f}\quad H_G = {entropie(GAUCHE_P):.3f}", font_size=30),
        ], couleur=ACHAT).shift(LEFT * 3.4 + DOWN * 0.9)
        droite = noeud([
            Text("Non", font_size=22, color=GRIS),
            MathTex(rf"n_D = {DROITE_N}", font_size=30),
            MathTex(rf"p = {DROITE_P:.3f}\quad H_D = {entropie(DROITE_P):.3f}", font_size=30),
        ], couleur=PAS_ACHAT).shift(RIGHT * 3.4 + DOWN * 0.9)
        fleches = VGroup(
            Arrow(question.get_bottom(), gauche.get_top(), color=GRIS, buff=0.1),
            Arrow(question.get_bottom(), droite.get_top(), color=GRIS, buff=0.1),
        )
        self.play(Create(fleches), FadeIn(gauche, droite))
        self.wait(1)

        # Formules : impureté pondérée puis gain.
        bas = DOWN * 2.85
        f1 = MathTex(
            r"H_{\text{split}} = \frac{n_G}{n}H_G + \frac{n_D}{n}H_D",
            font_size=36,
        ).shift(bas)
        self.play(Write(f1))
        self.wait(1)
        h_split = (GAUCHE_N * entropie(GAUCHE_P) + DROITE_N * entropie(DROITE_P)) / RACINE_N
        f2 = MathTex(
            rf"H_{{\text{{split}}}} = \frac{{{GAUCHE_N}}}{{{RACINE_N}}}\,{entropie(GAUCHE_P):.3f}"
            rf" + \frac{{{DROITE_N}}}{{{RACINE_N}}}\,{entropie(DROITE_P):.3f} = {h_split:.3f}",
            font_size=34,
        ).shift(bas)
        ajuster(f2)
        self.play(TransformMatchingTex(f1, f2))
        self.wait(1.5)

        gain = entropie(RACINE_P) - h_split
        f3 = MathTex(
            rf"\text{{Gain}} = H - H_{{\text{{split}}}} = {entropie(RACINE_P):.3f} - {h_split:.3f} = {gain:.4f}",
            font_size=36,
            color=ACCENT,
        ).shift(bas)
        ajuster(f3)
        self.play(FadeOut(f2, shift=DOWN * 0.2), Write(f3))
        self.play(Create(SurroundingRectangle(f3, color=ACCENT, buff=0.15)))
        conclusion = Text(
            "Ce split a le plus grand gain parmi les 9 caractéristiques et tous les seuils.",
            font_size=22,
            color=GRIS,
        ).to_edge(DOWN, buff=0.2)
        self.play(FadeIn(conclusion))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Scène 4 — Comment le seuil est choisi (recherche exhaustive)
# --------------------------------------------------------------------------
# Petit jeu d'exemple : temps passé sur les fiches produits (secondes) de
# 12 sessions (déjà triées) et leur résultat.
EXEMPLE_X = [15, 40, 60, 90, 130, 180, 240, 320, 410, 520, 650, 800]
EXEMPLE_Y = [0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1]
EXEMPLE_MIN_FEUILLE = 2  # 5 dans le vrai modèle ; 2 ici car l'exemple est petit


def gain_split(y, k: int) -> float:
    """Gain si l'on coupe après la k-ième valeur triée (k sessions à gauche)."""
    n = len(y)
    g, d = y[:k], y[k:]
    h_split = len(g) / n * entropie(sum(g) / len(g)) + len(d) / n * entropie(sum(d) / len(d))
    return entropie(sum(y) / n) - h_split


class SeuilOptimal(Scene):
    def construct(self):
        t = titre("Trouver le meilleur seuil")
        self.play(Write(t))

        regle = MathTex(
            r"s_k = \frac{x_{(k)} + x_{(k+1)}}{2}",
            r"\qquad n_G \ge 5,\; n_D \ge 5",
            font_size=34,
        ).next_to(t, DOWN, buff=0.3)
        self.play(Write(regle))

        axe = Axes(
            x_range=[0, 850, 200],
            y_range=[0, 0.6, 0.2],
            x_length=10,
            y_length=3.2,
            tips=False,
            axis_config={"color": GRIS, "font_size": 20},
            x_axis_config={"include_numbers": True, "decimal_number_config": {"num_decimal_places": 0}},
            y_axis_config={"include_numbers": True, "decimal_number_config": {"num_decimal_places": 1}},
        ).shift(DOWN * 0.8)
        lab_x = Text("ProductRelated_Duration (s)", font_size=20, color=GRIS).next_to(axe.x_axis, DOWN, buff=0.3)
        lab_y = Text("gain", font_size=20, color=GRIS).next_to(axe.y_axis, UP, buff=0.1)
        self.play(Create(axe), FadeIn(lab_x, lab_y))

        points = VGroup(*[
            Dot(axe.c2p(x, 0), radius=0.1, color=ACHAT if y else PAS_ACHAT)
            for x, y in zip(EXEMPLE_X, EXEMPLE_Y)
        ])
        self.play(FadeIn(points, lag_ratio=0.1))

        # Balayage de tous les seuils candidats : barre du gain correspondant.
        meilleur_k, meilleur_gain, barres = None, -1.0, VGroup()
        curseur = DashedLine(axe.c2p(0, 0), axe.c2p(0, 0.58), color=TEXTE)
        self.add(curseur)
        for k in range(EXEMPLE_MIN_FEUILLE, len(EXEMPLE_X) - EXEMPLE_MIN_FEUILLE + 1):
            s = (EXEMPLE_X[k - 1] + EXEMPLE_X[k]) / 2
            g = gain_split(EXEMPLE_Y, k)
            barre = Line(axe.c2p(s, 0), axe.c2p(s, max(g, 1e-3)), color=ACCENT, stroke_width=6)
            cible = DashedLine(axe.c2p(s, 0), axe.c2p(s, 0.58), color=TEXTE)
            self.play(curseur.animate.become(cible), Create(barre), run_time=0.45)
            barres.add(barre)
            if g > meilleur_gain:
                meilleur_k, meilleur_gain = k, g

        s_best = (EXEMPLE_X[meilleur_k - 1] + EXEMPLE_X[meilleur_k]) / 2
        self.play(curseur.animate.become(DashedLine(axe.c2p(s_best, 0), axe.c2p(s_best, 0.58), color=ACCENT)))
        self.play(Indicate(barres[meilleur_k - EXEMPLE_MIN_FEUILLE], color=ACCENT, scale_factor=1.3))
        resultat = MathTex(
            rf"s^* = \arg\max_k \text{{Gain}}(s_k) = {s_best:.0f}\,\text{{s}}"
            rf"\qquad \text{{Gain}} = {meilleur_gain:.3f}",
            font_size=32,
            color=ACCENT,
        ).to_edge(DOWN, buff=0.25)
        ajuster(resultat)
        self.play(Write(resultat))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Scène 5 — Prédire avec une feuille + règles d'arrêt
# --------------------------------------------------------------------------
class PredictionFeuille(Scene):
    def construct(self):
        t = titre("De la feuille à la prédiction")
        self.play(Write(t))

        # Chemin réel des trois premiers niveaux du modèle déployé : du temps
        # passé sur les pages compte, au moins une page compte, novembre/décembre.
        n0 = noeud([MathTex(r"\text{Administrative\_Duration} \le 0{,}029", font_size=26)], couleur=ACCENT, largeur=4.6, hauteur=0.8).shift(UP * 1.9 + LEFT * 3)
        n1 = noeud([MathTex(r"\text{Administrative} \le 0{,}5", font_size=28)], couleur=ACCENT, largeur=3.6, hauteur=0.8).shift(UP * 0.4 + LEFT * 4.5)
        n2 = noeud([MathTex(r"\text{Month} \le 10{,}5", font_size=28)], couleur=ACCENT, largeur=3.4, hauteur=0.8).shift(DOWN * 1.1 + LEFT * 3.6)
        feuille = noeud([
            Text("Feuille", font_size=20, color=GRIS),
            MathTex(r"n = n_1 + n_0", font_size=28),
        ], couleur=ACHAT, largeur=3.0, hauteur=1.0).shift(DOWN * 2.6 + LEFT * 4.5)
        f1 = Arrow(n0.get_bottom(), n1.get_top(), buff=0.08, color=GRIS)
        f2 = Arrow(n1.get_bottom(), n2.get_top(), buff=0.08, color=GRIS)
        f3 = Arrow(n2.get_bottom(), feuille.get_top(), buff=0.08, color=GRIS)
        reponses = VGroup(*[Text("non", font_size=18, color=GRIS).next_to(f, LEFT, buff=0.08) for f in (f1, f2, f3)])

        self.play(FadeIn(n0))
        for a, b in ((f1, n1), (f2, n2), (f3, feuille)):
            self.play(Create(a), FadeIn(b), run_time=0.7)
        self.play(FadeIn(reponses))

        droite = RIGHT * 2.6
        proba = MathTex(
            r"\hat{p}(\mathbf{x}) = \frac{n_1}{n_1 + n_0}",
            font_size=40,
        ).shift(droite + UP * 1.6)
        decision = MathTex(
            r"\hat{y} = \begin{cases} 1 & \text{si } \hat{p} \ge 0{,}5 \\ 0 & \text{sinon} \end{cases}",
            font_size=38,
        ).next_to(proba, DOWN, buff=0.5)
        self.play(Write(proba))
        self.play(Write(decision))

        arret_titre = Text("Le nœud devient une feuille si :", font_size=24, color=TEXTE)
        regles = VGroup(
            MathTex(r"\text{profondeur} \ge 8", font_size=30),
            MathTex(r"n < 2 \times 5", font_size=30),
            MathTex(r"p \in \{0, 1\}\;\;(\text{n\oe ud pur})", font_size=30),
            MathTex(r"\text{Gain} \le 10^{-7}", font_size=30),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.18)
        VGroup(arret_titre, regles).arrange(DOWN, aligned_edge=LEFT, buff=0.25).next_to(decision, DOWN, buff=0.6)
        self.play(FadeIn(arret_titre))
        self.play(FadeIn(regles, lag_ratio=0.3, run_time=2))

        bilan = Text(
            "Arbre final : 132 feuilles · test (2 466 sessions) : exactitude 69,5 %, rappel 54,2 %",
            font_size=20,
            color=GRIS,
        ).to_edge(DOWN, buff=0.2)
        self.play(FadeIn(bilan))
        self.wait(3)


# --------------------------------------------------------------------------
# Vidéo complète : enchaîne toutes les scènes ci-dessus
# --------------------------------------------------------------------------
class ArbreDecisionComplet(Scene):
    SCENES = (IntroArbre, Entropie, GainInformation, SeuilOptimal, PredictionFeuille)

    def construct(self):
        for scene_cls in self.SCENES:
            scene_cls.construct(self)
            self.play(*[FadeOut(m) for m in self.mobjects])
            self.wait(0.3)


__all__ = [
    "IntroArbre",
    "Entropie",
    "GainInformation",
    "SeuilOptimal",
    "PredictionFeuille",
    "ArbreDecisionComplet",
]
