from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass
class OCRResult:
    items: List[Dict[str, Any]]
    requires_manual_review: bool
    notes: List[str]


class OCRProvider:
    name: str = "base"

    def analyze(self, content: bytes, *, metadata: Optional[Dict[str, Any]] = None) -> OCRResult:
        raise NotImplementedError
