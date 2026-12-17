"""Local WGS84 transverse Mercator. East/north millimetres, clockwise centidegrees."""

import math
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, model_validator
from shapely.geometry import Polygon

from app.schemas.common import InputModel

Coord = Annotated[int, Field(strict=True, ge=-2_000_000, le=2_000_000)]
Size = Annotated[int, Field(strict=True, ge=10, le=500_000)]
Ring = Annotated[list[tuple[Coord, Coord]], Field(min_length=3, max_length=2000)]
Label = Annotated[str, Field(min_length=1, max_length=80)]


class AreaItem(InputModel):
    id: UUID
    kind: Literal["boundary", "excluded", "sector"]
    name: Label
    rings: list[Ring] = Field(min_length=1, max_length=32)


class BoothItem(InputModel):
    id: UUID
    kind: Literal["stand"]
    name: Label
    x: Coord
    y: Coord
    width: Size
    depth: Size
    height: Size
    angle: int = Field(strict=True, ge=0, lt=36000)


class MetricDraft(InputModel):
    version: Literal[1]
    lon: float = Field(ge=-180, le=180)
    lat: float = Field(ge=-85, le=85)
    areas: list[AreaItem] = Field(max_length=128)
    stands: list[BoothItem] = Field(max_length=1000)

    @model_validator(mode="after")
    def check_geometry(self) -> Self:
        ids = [a.id for a in self.areas] + [s.id for s in self.stands]
        if len(set(ids)) != len(ids) or sum(len(r) for a in self.areas for r in a.rings) > 10000:
            raise ValueError("invalid_plan")
        for area in self.areas:
            if any(math.hypot(*p) > 2_000_000 for r in area.rings for p in r):
                raise ValueError("outside_frame")
            shape = Polygon(area.rings[0], area.rings[1:])
            if not shape.is_valid or shape.area <= 0:
                raise ValueError("invalid_ring")
        for stand in self.stands:
            if math.hypot(stand.x, stand.y) + math.hypot(stand.width, stand.depth) / 2 > 2_000_000:
                raise ValueError("outside_frame")
        return self


class MetricSnapshot(InputModel):
    revision: int = Field(ge=0, strict=True)
    document: MetricDraft
