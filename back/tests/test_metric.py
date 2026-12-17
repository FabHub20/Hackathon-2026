from collections.abc import Callable
from decimal import Decimal
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Fair, Organization, Site, Stand, User, Zone
from app.models.enums import MemberRole, ZoneType
from tests.support import auth_header


def test_private_plan(
    client: TestClient,
    db: Session,
    make_user: Callable[..., User],
    make_organization: Callable[[str], Organization],
    make_fair: Callable[..., Fair],
) -> None:
    org = make_organization("pilote")
    fair = make_fair(org, "foire")
    site = Site(fair_id=fair.id, name="Terrain")
    db.add(site)
    db.commit()
    url = f"/api/v1/sites/{site.id}/metric-plan"
    h = auth_header(make_user(organization=org))
    assert client.get(url, headers=h).status_code == 422
    site.latitude = Decimal("42.080463")
    site.longitude = Decimal("9.031828")
    db.commit()
    data = client.get(url, headers=h).json()
    assert data["revision"] == 0
    doc = data["document"]
    doc["areas"] = [
        dict(
            kind="boundary",
            id=str(uuid4()),
            name="Terrain",
            rings=[[[0, 0], [10000, 0], [10000, 10000], [0, 10000]]],
        )
    ]
    doc["stands"] = [
        dict(
            kind="stand",
            id=str(uuid4()),
            name="A01",
            width=2500,
            depth=1000,
            height=2200,
            x=5000,
            y=5000,
            angle=3700,
        )
    ]
    for actor in [
        make_user(organization=make_organization("autre")),
        make_user(organization=org, role=MemberRole.VOLUNTEER),
    ]:
        other = auth_header(actor)
        assert client.get(url, headers=other).status_code == 404
        assert client.put(url, headers=other, json=data).status_code == 404
    # Same stand number in both editors must never link the two records.
    zone = Zone(site_id=site.id, type=ZoneType.STANDS, name={"fr": "Parvis"})
    db.add(zone)
    db.flush()
    point = {"type": "point", "lat": 42.08, "lng": 9.03}
    original = Stand(zone_id=zone.id, number="A01", length_m=Decimal("4"), map_geometry=point)
    db.add(original)
    db.commit()
    saved = client.put(url, headers=h, json=data)
    assert saved.status_code == 200
    db.refresh(original)
    db.refresh(zone)
    assert original.map_geometry == point and original.length_m == Decimal("4")
    assert zone.map_geometry is None and zone.name == {"fr": "Parvis"}
    original.length_m = Decimal("6")
    db.commit()
    assert client.get(url, headers=h).json() == saved.json()
    assert client.put(url, headers=h, json=data).status_code == 409
    assert saved.json() == {"revision": 1, "document": doc}
    site.latitude = Decimal("42.090000")
    db.commit()
    assert client.get(url, headers=auth_header(make_user(admin=True))).json() == saved.json()
    data["revision"] = 1
    doc["lat"] = 12
    assert client.put(url, headers=h, json=data).status_code == 409
    doc["lat"] = 42.080463
    doc["stands"][0]["width"] = 0
    assert client.put(url, headers=h, json=data).status_code == 422
    doc["stands"][0]["width"] = 2500
    doc["areas"][0]["rings"] = [[[0, 0], [10000, 10000], [0, 10000], [10000, 0]]]
    assert client.put(url, headers=h, json=data).status_code == 422
    assert client.get(url, headers=h).json() == saved.json()
