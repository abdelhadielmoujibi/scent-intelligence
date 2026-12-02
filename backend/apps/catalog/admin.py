from django.contrib import admin
from .models import Category, Product

admin.site.register(Category)
@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "brand", "category", "price", "stock", "is_active")
    list_filter = ("category", "gender", "is_active")
    search_fields = ("name", "brand")
    list_editable = ("stock", "is_active")
    list_select_related = ("category",)
    ordering = ("name",)
