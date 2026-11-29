import pytest
from rest_framework.test import APIClient

from tests.factories import ProductFactory, VariantFactory


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def product(db):
    """1 890 000 so‘m chair with a white variant in stock (10) and an olive one made to order (0)."""
    p = ProductFactory(slug="bodom", price=1_890_000, name_uz="Bodom stuli")
    VariantFactory(product=p, sku="OST-BODOM-WH", color__slug="white", stock=10)
    VariantFactory(product=p, sku="OST-BODOM-OL", color__slug="olive", stock=0)
    return p


@pytest.fixture
def sofa(db):
    p = ProductFactory(slug="ipak", price=14_500_000, old_price=16_200_000, name_uz="Ipak divani")
    VariantFactory(product=p, sku="OST-IPAK-GR", color__slug="grey", stock=3)
    return p
