"""Container Image Retention & Pruning Unit Tests (`tests/test_image_pruning.py`)."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = ROOT_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from vectra_runtime import MAX_RETAINED_IMAGE_VERSIONS, select_stale_image_ids  # noqa: E402


def test_select_stale_image_ids_enforces_max_two_versions_and_protects_active_and_other_repos() -> None:
    """Keep <=2 newest versions per VECTRA repo, remove older/dangling images, and never touch active or external repos."""
    assert MAX_RETAINED_IMAGE_VERSIONS == 2
    images = [
        # VECTRA repo with 4 versions (newest first) -> keep v4 & v3, prune v2 & v1
        ("vectra-api", "v4", "sha256:aaa4", "2026-11-27"),
        ("vectra-api", "v3", "sha256:aaa3", "2026-11-26"),
        ("vectra-api", "v2", "sha256:aaa2", "2026-11-25"),
        ("vectra-api", "v1", "sha256:aaa1", "2026-11-24"),
        # Dangling images: one unused (prune), one active (keep)
        ("<none>", "<none>", "sha256:dang1", "2026-11-20"),
        ("<none>", "<none>", "sha256:dang_active", "2026-11-19"),
        # External repo with 3 versions -> untouched unless all_repos=True
        ("mycelis/core", "v3", "sha256:ext3", "2026-11-27"),
        ("mycelis/core", "v2", "sha256:ext2", "2026-11-26"),
        ("mycelis/core", "v1", "sha256:ext1", "2026-11-25"),
    ]
    in_use = {"sha256:dang_active", "sha256:aaa1"}

    stale = select_stale_image_ids(images, in_use, max_versions=2, all_repos=False)
    assert stale == ["sha256:aaa2", "sha256:dang1"]

    stale_all = select_stale_image_ids(images, in_use, max_versions=2, all_repos=True)
    assert stale_all == ["sha256:aaa2", "sha256:dang1", "sha256:ext1"]
