#!/usr/bin/env python3
"""Build a Firefox XPI with ZIP entry names that always use POSIX separators."""

from __future__ import annotations

import json
import os
import stat
import sys
import zipfile
from pathlib import Path


def main() -> int:
    project_root = Path(__file__).resolve().parents[1]
    build_root = project_root / "dist" / "extension"
    if not build_root.is_dir():
        print(
            f"Missing {build_root}. Run the build preparation step first.",
            file=sys.stderr,
        )
        return 1

    manifest_path = build_root / "manifest.json"
    if not manifest_path.is_file():
        print("The staged extension is missing manifest.json.", file=sys.stderr)
        return 1

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    version = str(manifest.get("version", "")).strip()
    if not version:
        print("The staged manifest has no version.", file=sys.stderr)
        return 1

    output_path = project_root.parent / (
        f"{project_root.name}-firefox-v{version}-amo.xpi"
    )
    temporary_path = output_path.with_suffix(output_path.suffix + ".tmp")
    files = sorted(path for path in build_root.rglob("*") if path.is_file())
    if not files:
        print("The staged extension directory is empty.", file=sys.stderr)
        return 1

    try:
        if temporary_path.exists():
            temporary_path.unlink()

        with zipfile.ZipFile(
            temporary_path,
            mode="w",
            compression=zipfile.ZIP_DEFLATED,
            compresslevel=9,
        ) as archive:
            for file_path in files:
                archive_name = file_path.relative_to(build_root).as_posix()
                archive_parts = archive_name.split("/")
                if (
                    not archive_name
                    or "\\" in archive_name
                    or archive_name.startswith("/")
                    or any(part in ("", ".", "..") for part in archive_parts)
                ):
                    raise ValueError(f"Unsafe ZIP entry name: {archive_name!r}")

                info = zipfile.ZipInfo(archive_name)
                info.create_system = 3
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = (stat.S_IFREG | 0o644) << 16
                archive.writestr(
                    info,
                    file_path.read_bytes(),
                    compress_type=zipfile.ZIP_DEFLATED,
                    compresslevel=9,
                )

        with zipfile.ZipFile(temporary_path, mode="r") as archive:
            bad_entries = [
                entry.orig_filename
                for entry in archive.infolist()
                if (
                    "\\" in entry.orig_filename
                    or entry.orig_filename.startswith("/")
                    or any(
                        part in ("", ".", "..")
                        for part in entry.orig_filename.split("/")
                    )
                )
            ]
            if bad_entries:
                raise ValueError(
                    f"Invalid raw ZIP entry names: {bad_entries[:5]!r}"
                )
            if archive.testzip() is not None:
                raise ValueError("The generated XPI failed its ZIP CRC check.")

            archived_manifest = json.loads(archive.read("manifest.json"))
            if archived_manifest.get("version") != version:
                raise ValueError("The archived manifest version does not match.")

        os.replace(temporary_path, output_path)
    except Exception as error:  # Keep a failed build from replacing the last good XPI.
        if temporary_path.exists():
            temporary_path.unlink()
        print(f"XPI build failed: {error}", file=sys.stderr)
        return 1

    print(f"Created: {output_path}")
    print(f"Version: {version}")
    print(f"Files: {len(files)}")
    print("ZIP entry names: POSIX '/' verified; raw backslash paths: 0")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
