from django.core.management.base import BaseCommand
from django.utils.text import slugify

from apps.catalog.models import Category, Product


# Initial demo inventory mirrors the bundled storefront catalog. It is inserted
# only when the public catalog has no visible products.
INITIAL_PRODUCTS = (
    ("abir-st-moritz", "ABIR – ST. MORITZ", "FRAGRANCE", "Crisp alpine air infused with frosted Calabrian citron, white cedar needles, and luminous solar neroli over a sheer skin-musk drydown.", "172.00", "190.00", 125, "UNISEX", "Citrus Woody", "EDT", 24),
    ("abir-crush-absolu", "ABIR VELVET CRUSH ABSOLU", "FRAGRANCE", "A sensual, enveloping holiday edition blending velvety Taif rose petals with spiced mandarin peel and roasted Madagascar vanilla bean.", "195.00", None, 100, "WOMEN", "Ambery Floral", "EDP", 18),
    ("abir-velvet", "ABIR VELVET", "FRAGRANCE", "Irresistible amber-floral radiance. Sparkling Sicilian orange opens onto an airy veil of Turkish rose, vetiver, and luminous white musk.", "185.00", None, 100, "WOMEN", "Floral Chypre", "EDP", 30),
    ("aura-splendide", "AURA D’ABIR SPLENDIDE", "FRAGRANCE", "A radiant floral-fruity constellation of wild raspberry, Florentine iris, and warm violet woods housed in a circular jewel flacon.", "178.00", None, 100, "WOMEN", "Floral Fruity", "EDP", 21),
    ("noir-de-abir", "NOIR DE ABIR", "FRAGRANCE", "Deep, aromatic woody intensity built on incense-laced sandalwood, warm ambergris, ginger zest, and smoked New Caledonian cedar.", "165.00", None, 100, "MEN", "Woody Aromatic", "EDP", 27),
    ("abir-no-1-edp", "ABIR N°1", "FRAGRANCE", "The iconic ABIR floral aldehyde composition—Grasse jasmine, May rose, creamy sandalwood, and radiant vanilla dressed for winter.", "190.00", "210.00", 100, "WOMEN", "Floral Aldehyde", "EDP", 14),
    ("noir-exclusif-coffret", "NOIR DE ABIR L’EXCLUSIF LE COFFRET", "HOLIDAY SETS", "A bespoke obsidian double-door presentation chest housing Noir de ABIR Extrait alongside the Eau de Parfum collector flacon.", "395.00", "430.00", 200, "MEN", "Woody Oud", "PARFUM", 7),
    ("noir-de-abir-exclusif", "NOIR DE ABIR L’EXCLUSIF", "OUD & EXTRAITS", "High-concentration 34% extrait marrying smoky oud wood, warm amber-resin, and crisp silver birch.", "275.00", None, 100, "MEN", "Smoked Oud", "PARFUM", 11),
    ("oud-royal-extrait", "ABIR OUD ROYAL", "OUD & EXTRAITS", "Rare wild-harvested agarwood balanced by golden saffron threads, velvet Damascus rose, and resinous ambergris.", "295.00", None, 100, "UNISEX", "Oriental Oud", "PARFUM", 9),
    ("hojari-sacred", "HOJARI SACRED EXTRAIT", "OUD & EXTRAITS", "Translucent green frankincense tears distilled over warm Somali myrrh, wild honeyed labdanum, and dry cypress.", "260.00", None, 100, "UNISEX", "Resinous Amber", "PARFUM", 15),
    ("twist-and-spray-set", "ABIR TWIST & SPRAY SET", "HOLIDAY SETS", "A festive white-and-gold embossed holiday coffret pairing the signature 3.4 fl. oz. ABIR N°1 flacon with a refillable travel atomizer.", "228.00", None, 120, "WOMEN", "Floral Aldehyde", "EDP", 16),
    ("bougie-dhiver", "ABIR BOUGIE D’HIVER", "HOME & CANDLES", "Hand-poured botanical wax in matte Limoges porcelain, scenting winter interiors with roasted fig, atlas cedar, and smoked myrrh.", "98.00", None, 280, "UNISEX", "Woody Smoke", "EDC", 32),
    ("discovery-wardrobe", "ABIR COFFRET DÉCOUVERTE", "HOLIDAY SETS", "Five miniature crystal flacons showcasing ABIR N°1, Noir de ABIR, ABIR Velvet, ABIR – St. Moritz, and Oud Royal inside an ivory keepsake box.", "160.00", None, 50, "UNISEX", "Discovery Set", "EDP", 22),
    ("bakhoor-amber-candle", "AMBRE & BAKHOOR CANDLE", "HOME & CANDLES", "Deep black glass candle diffusing dark amber, roasted benzoin tears, and subtle agarwood smoke.", "112.00", None, 300, "UNISEX", "Ambery Incense", "EDC", 19),
    ("mist-cachemire", "BRUME DE CACHEMIRE", "HOME & CANDLES", "Delicate textile fragrance formulated for wool throws, pillowcases, and curtains—leaving a quiet veil of Florentine orris and neroli.", "84.00", None, 150, "UNISEX", "Musk Floral", "EDC", 25),
    ("duo-coffret-noir-n1", "LE COFFRET N°1 & NOIR", "HOLIDAY SETS", "Our two house icons—ABIR N°1 Eau de Parfum and Noir de ABIR—framed side by side in a gold-trimmed winter presentation chest.", "335.00", "355.00", 200, "UNISEX", "Floral & Woody Duo", "EDP", 8),
)


class Command(BaseCommand):
    help = "Create the bundled demo catalog if the database has no products."

    def handle(self, *args, **options):
        if Product.objects.filter(is_active=True, category__is_active=True).exists():
            self.stdout.write("Catalog already has visible products; initial catalog was not added.")
            return

        created = 0
        for (slug, name, category_name, description, price, original_price,
             volume_ml, gender, fragrance_family, concentration, stock) in INITIAL_PRODUCTS:
            category, _ = Category.objects.get_or_create(
                slug=slugify(category_name),
                defaults={"name": category_name, "is_active": True},
            )
            if not category.is_active:
                category.is_active = True
                category.save(update_fields=["is_active"])

            product, was_created = Product.objects.get_or_create(
                slug=slug,
                defaults={
                    "category": category,
                    "brand": "ABIR",
                    "name": name,
                    "description": description,
                    "price": price,
                    "original_price": original_price,
                    "volume_ml": volume_ml,
                    "gender": gender,
                    "fragrance_family": fragrance_family,
                    "concentration": concentration,
                    "stock": stock,
                    "is_active": True,
                },
            )
            if not product.is_active:
                product.is_active = True
                product.save(update_fields=["is_active"])
            created += int(was_created)

        self.stdout.write(self.style.SUCCESS(f"Initial catalog ready; created {created} products."))
