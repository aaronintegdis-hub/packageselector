from __future__ import annotations

import io
from typing import Any, Dict, List, Optional

from .base import OCRProvider, OCRResult


class MockOCRProvider(OCRProvider):
    name = "mock"

    def analyze(self, content: bytes, *, metadata: Optional[Dict[str, Any]] = None) -> OCRResult:  # type: ignore[override]
        # A deterministic mock. If content is text-like, parse key=value pairs.
        notes: List[str] = []
        items: List[Dict[str, Any]] = []
        requires_manual_review = False

        # Try to interpret content as UTF-8 text
        try:
            text = content.decode("utf-8")
        except Exception:
            text = ""

        if text:
            # Support simple lines like: item=door quantity=3 unit=count confidence=0.9
            for raw_line in text.splitlines():
                line = raw_line.strip()
                if not line:
                    continue
                parts = dict(
                    token.split("=", 1) for token in [p for p in line.split() if "=" in p]
                )
                item_type = parts.get("item") or parts.get("type")
                if item_type:
                    item: Dict[str, Any] = {"type": item_type}
                    if "label" in parts:
                        item["label"] = parts["label"]
                    if "quantity" in parts:
                        try:
                            item["quantity"] = float(parts["quantity"])
                        except ValueError:
                            pass
                    if "unit" in parts:
                        item["unit"] = parts["unit"]
                    if "confidence" in parts:
                        try:
                            item["confidence"] = float(parts["confidence"])
                        except ValueError:
                            pass
                    items.append(item)
            if not items:
                # Fallback heuristic: count occurrences of words
                for token in ("door", "window", "room"):
                    count = text.lower().count(token)
                    if count:
                        items.append(
                            {
                                "type": token,
                                "quantity": float(count),
                                "unit": "count",
                                "confidence": 0.5,
                            }
                        )
                        notes.append(f"Heuristic counted {count} occurrences of '{token}'.")
        else:
            # Binary data: return a generic placeholder
            requires_manual_review = True
            notes.append("Binary blueprint provided; OCR not available in mock provider.")

        return OCRResult(items=items, requires_manual_review=requires_manual_review, notes=notes)
