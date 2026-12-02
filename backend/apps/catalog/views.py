from rest_framework import permissions, viewsets, filters
from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer

class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or (request.user.is_authenticated and request.user.role == "ADMIN")

class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    def get_queryset(self):
        qs = Category.objects.all()
        return qs if self.request.user.is_authenticated and self.request.user.role == "ADMIN" else qs.filter(is_active=True)

class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "brand", "fragrance_family", "concentration"]
    ordering_fields = ["price", "name", "created_at"]
    def get_queryset(self):
        qs = Product.objects.select_related("category")
        return qs if self.request.user.is_authenticated and self.request.user.role == "ADMIN" else qs.filter(is_active=True, category__is_active=True)
