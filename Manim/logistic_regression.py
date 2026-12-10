"""Régression logistique — illustration Manim des formules du modèle.

Les formules suivent exactement le notebook
model/logistic_regression/logistic_regression.ipynb :
  * normalisation z-score avec les statistiques d'entraînement,
  * modèle A = sigmoid(X·W + b),
  * coût = entropie croisée binaire moyenne (+ pénalité L1 ou L2 sur W),
  * gradients dW = (1/m)·Xᵀ(A - y), db = (1/m)·Σ(A - y), biais non pénalisé,
  * variante polynomiale de degré 2 : on ajoute les carrés x_j².

Rendu (depuis ce dossier) :
    manim -pql logistic_regression.py LogistiqueComplet   # toute la vidéo
    manim -pql logistic_regression.py Sigmoide            # une seule scène
    manim -qh logistic_regression.py LogistiqueComplet    # haute qualité
"""

from math import exp, log

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UL,
    UP,
    Axes,
    Create,
    DashedLine,
    DecimalNumber,
    Dot,
    FadeIn,
    FadeOut,
    Line,
    MathTex,
    Scene,
    SurroundingRectangle,
    Text,
    ValueTracker,
    VGroup,
    Write,
    always_redraw,
    config,
)

ACHAT = "#3987e5"       # classe 1 : achat
PAS_ACHAT = "#d95926"   # classe 0 : pas d'achat
ACCENT = "#e4c985"
GRIS = "#9a9a94"
TEXTE = "#f0efec"

config.background_color = "#141413"


# --------------------------------------------------------------------------
# Fonctions mathématiques — identiques au notebook
# --------------------------------------------------------------------------
def sigmoid(z: float) -> float:
    z = max(-500.0, min(500.0, z))  # même écrêtage que le notebook
    return 1.0 / (1.0 + exp(-z))


def bce(y: int, a: float) -> float:
    a = max(1e-15, min(1 - 1e-15, a))
    return -y * log(a) - (1 - y) * log(1 - a)


# Données jouets à 1 caractéristique (déjà normalisée) pour la descente de gradient.
JOUET_X = [-2.0, -1.4, -0.9, -0.5, -0.1, 0.3, 0.6, 1.0, 1.5, 2.1]
JOUET_Y = [0, 0, 0, 1, 0, 1, 0, 1, 1, 1]


def cout_jouet(w: float, b: float = 0.0) -> float:
    m = len(JOUET_X)
    return sum(bce(y, sigmoid(w * x + b)) for x, y in zip(JOUET_X, JOUET_Y)) / m


def gradient_jouet(w: float, b: float = 0.0) -> float:
    """dJ/dw = (1/m) Σ (a_i - y_i) x_i."""
    m = len(JOUET_X)
    return sum((sigmoid(w * x + b) - y) * x for x, y in zip(JOUET_X, JOUET_Y)) / m


def ajuster(mob, marge: float = 0.8):
    """Réduit un objet trop large pour qu'il tienne dans le cadre."""
    limite = config.frame_width - marge
    if mob.width > limite:
        mob.scale_to_fit_width(limite)
    return mob


def titre(texte: str) -> Text:
    return Text(texte, font_size=40, color=TEXTE, weight="BOLD").to_edge(UP, buff=0.4)


# --------------------------------------------------------------------------
# Scène 1 — Du vecteur de session à un score linéaire
# --------------------------------------------------------------------------
class ModeleLogistique(Scene):
    def construct(self):
        t = titre("Régression logistique")
        sous_titre = Text(
            "Estimer la probabilité qu'une session se termine par un achat",
            font_size=26,
            color=GRIS,
        ).next_to(t, DOWN, buff=0.25)
        self.play(Write(t), FadeIn(sous_titre, shift=DOWN * 0.2))

        etape1 = Text("1. Normalisation z-score (statistiques d'entraînement)", font_size=26, color=ACCENT)
        norm = MathTex(r"x'_j = \frac{x_j - \mu_j}{\sigma_j}", font_size=44)
        etape2 = Text("2. Score linéaire", font_size=26, color=ACCENT)
        lin = MathTex(
            r"z = \mathbf{w}^\top \mathbf{x}' + b = w_1 x'_1 + w_2 x'_2 + \dots + w_{11} x'_{11} + b",
            font_size=38,
        )
        etape3 = Text("3. Probabilité", font_size=26, color=ACCENT)
        proba = MathTex(r"\hat{p} = \sigma(z) = P(y = 1 \mid \mathbf{x})", font_size=44)

        ajuster(lin)
        bloc = VGroup(etape1, norm, etape2, lin, etape3, proba).arrange(DOWN, buff=0.28).next_to(sous_titre, DOWN, buff=0.45)
        for mob in bloc:
            anim = Write(mob) if isinstance(mob, MathTex) else FadeIn(mob, shift=RIGHT * 0.2)
            self.play(anim, run_time=1.1)
        pourquoi = Text(
            "Sans normalisation, une durée en secondes écraserait un taux entre 0 et 1.",
            font_size=20,
            color=GRIS,
        ).to_edge(DOWN, buff=0.3)
        self.play(FadeIn(pourquoi))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Scène 2 — La sigmoïde transforme le score en probabilité
# --------------------------------------------------------------------------
class Sigmoide(Scene):
    def construct(self):
        t = titre("La fonction sigmoïde")
        self.play(Write(t))

        formule = MathTex(r"\sigma(z) = \frac{1}{1 + e^{-z}}", font_size=50).to_corner(UL, buff=0.6).shift(DOWN * 0.9)
        self.play(Write(formule))

        axes = Axes(
            x_range=[-6, 6, 2],
            y_range=[0, 1, 0.5],
            x_length=7.5,
            y_length=4,
            tips=False,
            axis_config={"color": GRIS, "include_numbers": True, "font_size": 22},
        ).to_edge(RIGHT, buff=0.5).shift(DOWN * 0.6)
        lab_x = axes.get_x_axis_label(MathTex("z", font_size=30))
        lab_y = axes.get_y_axis_label(MathTex(r"\sigma(z)", font_size=30))
        courbe = axes.plot(sigmoid, x_range=[-6, 6], color=ACCENT, stroke_width=4)
        seuil = DashedLine(axes.c2p(-6, 0.5), axes.c2p(6, 0.5), color=GRIS)
        self.play(Create(axes), FadeIn(lab_x, lab_y))
        self.play(Create(courbe), run_time=2)
        self.play(Create(seuil))

        z = ValueTracker(-4)
        point = always_redraw(lambda: Dot(axes.c2p(z.get_value(), sigmoid(z.get_value())),
                                          color=ACHAT if sigmoid(z.get_value()) >= 0.5 else PAS_ACHAT, radius=0.1))
        lecture = always_redraw(
            lambda: VGroup(
                VGroup(MathTex("z =", font_size=34), DecimalNumber(z.get_value(), num_decimal_places=2, font_size=34)).arrange(RIGHT, buff=0.15),
                VGroup(MathTex(r"\hat{p} =", font_size=34),
                       DecimalNumber(sigmoid(z.get_value()), num_decimal_places=3, font_size=34, color=ACCENT)).arrange(RIGHT, buff=0.15),
                Text("achat" if sigmoid(z.get_value()) >= 0.5 else "pas d'achat", font_size=26,
                     color=ACHAT if sigmoid(z.get_value()) >= 0.5 else PAS_ACHAT),
            ).arrange(DOWN, aligned_edge=LEFT, buff=0.25).next_to(formule, DOWN, buff=0.7).align_to(formule, LEFT)
        )
        self.play(FadeIn(point, lecture))
        self.play(z.animate.set_value(4), run_time=4)
        self.play(z.animate.set_value(0), run_time=1.5)

        regle = MathTex(
            r"\hat{y} = 1 \iff \sigma(z) \ge 0{,}5 \iff z \ge 0",
            font_size=36,
            color=ACCENT,
        ).to_edge(DOWN, buff=0.4)
        self.play(Write(regle))
        self.play(Create(SurroundingRectangle(regle, color=ACCENT, buff=0.15)))
        self.wait(2)


# --------------------------------------------------------------------------
# Scène 3 — Mesurer l'erreur : entropie croisée binaire (log loss)
# --------------------------------------------------------------------------
class CoutLogLoss(Scene):
    def construct(self):
        t = titre("Fonction de coût : entropie croisée")
        self.play(Write(t))

        formule = MathTex(
            r"J(\mathbf{w}, b) = -\frac{1}{m}\sum_{i=1}^{m}",
            r"\Big[\, y_i \log a_i + (1 - y_i)\log(1 - a_i) \,\Big]",
            font_size=40,
        ).next_to(t, DOWN, buff=0.35)
        ajuster(formule)
        self.play(Write(formule))

        axes = Axes(
            x_range=[0, 1, 0.25],
            y_range=[0, 5, 1],
            x_length=7,
            y_length=3.6,
            tips=False,
            axis_config={"color": GRIS, "include_numbers": True, "font_size": 20},
        ).shift(DOWN * 1.2 + LEFT * 1.6)
        lab_x = MathTex(r"a = \hat{p}", font_size=28).next_to(axes.x_axis, DOWN, buff=0.5)
        lab_y = axes.get_y_axis_label(Text("perte", font_size=20, color=GRIS))
        self.play(Create(axes), FadeIn(lab_x, lab_y))

        c1 = axes.plot(lambda a: -log(a), x_range=[0.0068, 1], color=ACHAT, stroke_width=4)
        c0 = axes.plot(lambda a: -log(1 - a), x_range=[0, 0.9932], color=PAS_ACHAT, stroke_width=4)
        l1 = MathTex(r"y = 1 :\; -\log a", font_size=32, color=ACHAT)
        l0 = MathTex(r"y = 0 :\; -\log(1 - a)", font_size=32, color=PAS_ACHAT)
        legende = VGroup(l1, l0).arrange(DOWN, aligned_edge=LEFT, buff=0.35).next_to(axes, RIGHT, buff=0.6).shift(UP * 0.6)
        self.play(Create(c1), Write(l1))
        self.play(Create(c0), Write(l0))

        explication = VGroup(
            Text("Un acheteur prédit à 1 % coûte", font_size=22, color=GRIS),
            MathTex(rf"-\log(0{{,}}01) = {-log(0.01):.2f}", font_size=30),
            Text("Prédit à 90 % : seulement", font_size=22, color=GRIS),
            MathTex(rf"-\log(0{{,}}9) = {-log(0.9):.2f}", font_size=30),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.15).next_to(legende, DOWN, buff=0.5, aligned_edge=LEFT)
        point_mauvais = Dot(axes.c2p(0.01, min(-log(0.01), 5)), color=TEXTE)
        point_bon = Dot(axes.c2p(0.9, -log(0.9)), color=TEXTE)
        self.play(FadeIn(point_mauvais), FadeIn(explication[:2]))
        self.play(FadeIn(point_bon), FadeIn(explication[2:]))
        note = Text(
            "Les erreurs confiantes sont punies très fort ; le notebook écrête a dans [1e-15, 1 - 1e-15].",
            font_size=19,
            color=GRIS,
        ).to_edge(DOWN, buff=0.2)
        self.play(FadeIn(note))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Scène 4 — Descente de gradient
# --------------------------------------------------------------------------
DESCENTE_PAS = 1.5   # taux d'apprentissage α de la démonstration
DESCENTE_W0 = -2.0   # point de départ


class DescenteGradient(Scene):
    def construct(self):
        t = titre("Apprentissage : descente de gradient")
        self.play(Write(t))

        grads = MathTex(
            r"\frac{\partial J}{\partial \mathbf{w}} = \frac{1}{m}\,X^\top(\mathbf{a} - \mathbf{y})",
            r"\qquad",
            r"\frac{\partial J}{\partial b} = \frac{1}{m}\sum_{i}(a_i - y_i)",
            font_size=34,
        ).next_to(t, DOWN, buff=0.3)
        maj = MathTex(
            r"\mathbf{w} \leftarrow \mathbf{w} - \alpha\,\frac{\partial J}{\partial \mathbf{w}}",
            r"\qquad",
            r"b \leftarrow b - \alpha\,\frac{\partial J}{\partial b}",
            font_size=34,
            color=ACCENT,
        ).next_to(grads, DOWN, buff=0.25)
        ajuster(grads)
        ajuster(maj).next_to(grads, DOWN, buff=0.25)
        self.play(Write(grads))
        self.play(Write(maj))

        axes = Axes(
            x_range=[-2.5, 4, 1],
            y_range=[0, 2.5, 0.5],
            x_length=7.5,
            y_length=3.4,
            tips=False,
            axis_config={"color": GRIS, "include_numbers": True, "font_size": 20},
        ).to_edge(DOWN, buff=0.45).shift(LEFT * 1.6)
        lab_x = axes.get_x_axis_label(MathTex("w", font_size=28))
        lab_y = axes.get_y_axis_label(MathTex("J(w)", font_size=28))
        courbe = axes.plot(cout_jouet, x_range=[-2.5, 4], color=ACCENT, stroke_width=4)
        self.play(Create(axes), FadeIn(lab_x, lab_y), Create(courbe))

        w = DESCENTE_W0
        bille = Dot(axes.c2p(w, cout_jouet(w)), color=TEXTE, radius=0.11)
        compteur = VGroup(
            Text("itération", font_size=22, color=GRIS),
            DecimalNumber(0, num_decimal_places=0, font_size=30),
            MathTex("J =", font_size=30),
            DecimalNumber(cout_jouet(w), num_decimal_places=4, font_size=30, color=ACCENT),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.18).next_to(axes, RIGHT, buff=0.7)
        self.play(FadeIn(bille), FadeIn(compteur))

        for i in range(1, 9):
            g = gradient_jouet(w)
            w_suivant = w - DESCENTE_PAS * g
            tangente = Line(
                axes.c2p(w - 0.6, cout_jouet(w) - 0.6 * g),
                axes.c2p(w + 0.6, cout_jouet(w) + 0.6 * g),
                color=ACHAT,
            )
            self.play(Create(tangente), run_time=0.35)
            self.play(
                bille.animate.move_to(axes.c2p(w_suivant, cout_jouet(w_suivant))),
                compteur[1].animate.set_value(i),
                compteur[3].animate.set_value(cout_jouet(w_suivant)),
                FadeOut(tangente),
                run_time=0.6,
            )
            w = w_suivant

        fin = Text(
            "La pente diminue près du minimum : les pas deviennent naturellement plus petits.",
            font_size=20,
            color=GRIS,
        ).to_edge(DOWN, buff=0.08)
        self.play(FadeIn(fin))
        self.wait(2)


# --------------------------------------------------------------------------
# Scène 5 — Régularisation L1 / L2 (biais non pénalisé)
# --------------------------------------------------------------------------
class Regularisation(Scene):
    def construct(self):
        t = titre("Régularisation L1 et L2")
        self.play(Write(t))

        l1 = MathTex(
            r"J_{L1} = J + \lambda \sum_j |w_j|",
            r"\qquad",
            r"\frac{\partial J_{L1}}{\partial w_j} = \frac{\partial J}{\partial w_j} + \lambda\,\mathrm{sign}(w_j)",
            font_size=32,
        )
        l2 = MathTex(
            r"J_{L2} = J + \frac{\lambda}{2} \sum_j w_j^2",
            r"\qquad",
            r"\frac{\partial J_{L2}}{\partial w_j} = \frac{\partial J}{\partial w_j} + \lambda\, w_j",
            font_size=32,
        )
        biais = MathTex(r"\text{Le biais } b \text{ n'est jamais p\'enalis\'e.}", font_size=30, color=GRIS)
        ajuster(l1)
        ajuster(l2)
        VGroup(l1, l2, biais).arrange(DOWN, buff=0.3).next_to(t, DOWN, buff=0.35)
        l1[0].set_color(ACHAT)
        l2[0].set_color(PAS_ACHAT)
        self.play(Write(l1))
        self.play(Write(l2))
        self.play(FadeIn(biais))

        def petit_axes():
            return Axes(
                x_range=[-2, 2, 1], y_range=[-2, 2, 1], x_length=4.2, y_length=2.6, tips=False,
                axis_config={"color": GRIS, "include_numbers": True, "font_size": 18},
            )

        a_pen = petit_axes()
        a_grad = petit_axes()
        VGroup(a_pen, a_grad).arrange(RIGHT, buff=1.4).to_edge(DOWN, buff=0.75)
        t_pen = Text("pénalité", font_size=22, color=TEXTE).next_to(a_pen, UP, buff=0.1)
        t_grad = Text("ajout au gradient", font_size=22, color=TEXTE).next_to(a_grad, UP, buff=0.1)
        self.play(Create(a_pen), Create(a_grad), FadeIn(t_pen, t_grad))

        pen1 = a_pen.plot(lambda w: abs(w), x_range=[-2, 2], color=ACHAT, stroke_width=4)
        pen2 = a_pen.plot(lambda w: w * w / 2, x_range=[-2, 2], color=PAS_ACHAT, stroke_width=4)
        grad1 = VGroup(
            Line(a_grad.c2p(-2, -1), a_grad.c2p(0, -1), color=ACHAT, stroke_width=4),
            Line(a_grad.c2p(0, 1), a_grad.c2p(2, 1), color=ACHAT, stroke_width=4),
        )
        grad2 = a_grad.plot(lambda w: w, x_range=[-2, 2], color=PAS_ACHAT, stroke_width=4)
        self.play(Create(pen1), Create(grad1))
        self.play(Create(pen2), Create(grad2))

        legende = VGroup(
            Text("L1 : poussée constante vers 0 → poids exactement nuls (sélection)", font_size=19, color=ACHAT),
            Text("L2 : poussée proportionnelle → poids petits mais non nuls", font_size=19, color=PAS_ACHAT),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.1).to_edge(DOWN, buff=0.1)
        self.play(FadeIn(legende))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Scène 6 — Caractéristiques polynomiales (degré 2)
# --------------------------------------------------------------------------
# Une caractéristique normalisée ; les acheteurs (1) sont au centre.
POLY_X = [-2.2, -1.8, -1.5, -1.2, -0.6, -0.3, 0.0, 0.35, 0.7, 1.25, 1.6, 2.0]
POLY_Y = [0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0]


class CaracteristiquesPolynomiales(Scene):
    def construct(self):
        t = titre("Variante polynomiale de degré 2")
        self.play(Write(t))

        formule = MathTex(
            r"\mathbf{x} = (x_1, \dots, x_{11}) \;\longmapsto\; (x_1, \dots, x_{11},\; x_1^2, \dots, x_{11}^2)",
            font_size=34,
        ).next_to(t, DOWN, buff=0.3)
        ajuster(formule)
        note = Text("(carrés seulement, puis nouvelle normalisation z-score)", font_size=20, color=GRIS).next_to(formule, DOWN, buff=0.15)
        self.play(Write(formule), FadeIn(note))

        axes = Axes(
            x_range=[-2.5, 2.5, 1], y_range=[-0.5, 5, 1], x_length=7, y_length=4, tips=False,
            axis_config={"color": GRIS, "include_numbers": True, "font_size": 18},
        ).to_edge(DOWN, buff=0.35).shift(LEFT * 1.8)
        lab_x = axes.get_x_axis_label(MathTex("x", font_size=28))
        self.play(Create(axes), FadeIn(lab_x))

        points = VGroup(*[
            Dot(axes.c2p(x, 0), radius=0.1, color=ACHAT if y else PAS_ACHAT) for x, y in zip(POLY_X, POLY_Y)
        ])
        self.play(FadeIn(points, lag_ratio=0.08))

        probleme = Text(
            "Sur x seul, aucun seuil unique\nne sépare les deux classes.",
            font_size=22, color=TEXTE, line_spacing=0.8,
        ).next_to(axes, RIGHT, buff=0.5).shift(UP * 0.8)
        self.play(FadeIn(probleme))
        self.wait(1)

        lab_y = axes.get_y_axis_label(MathTex("x^2", font_size=28))
        parabole = axes.plot(lambda x: x * x, x_range=[-2.2, 2.2], color=GRIS, stroke_width=2)
        self.play(FadeIn(lab_y), Create(parabole))
        self.play(*[
            d.animate.move_to(axes.c2p(x, x * x)) for d, x in zip(points, POLY_X)
        ], run_time=2)

        frontiere = DashedLine(axes.c2p(-2.5, 1.1), axes.c2p(2.5, 1.1), color=ACCENT, stroke_width=4)
        eq = MathTex(r"w_1 x + w_2 x^2 + b = 0", font_size=30, color=ACCENT)
        solution = VGroup(
            Text("Avec x², une frontière linéaire\nsuffit dans le nouvel espace :", font_size=22, color=TEXTE, line_spacing=0.8),
            eq,
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.2).next_to(axes, RIGHT, buff=0.5).shift(DOWN * 0.4)
        self.play(FadeOut(probleme), Create(frontiere), FadeIn(solution))
        bilan = Text(
            "Variante retenue dans le notebook : logistic-poly2-v1 (exactitude 86,1 % sur le split équilibré)",
            font_size=18, color=GRIS,
        ).to_edge(DOWN, buff=0.05)
        self.play(FadeIn(bilan))
        self.wait(2.5)


# --------------------------------------------------------------------------
# Vidéo complète
# --------------------------------------------------------------------------
class LogistiqueComplet(Scene):
    SCENES = (ModeleLogistique, Sigmoide, CoutLogLoss, DescenteGradient, Regularisation, CaracteristiquesPolynomiales)

    def construct(self):
        for scene_cls in self.SCENES:
            scene_cls.construct(self)
            self.play(*[FadeOut(m) for m in self.mobjects])
            self.wait(0.3)
