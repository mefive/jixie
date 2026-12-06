"""Prepare the API's read-only Pyright inputs from hash-pinned upstream wheels."""

import errno
import hashlib
import io
import json
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
LOCK_PATH = API_ROOT / "research-types/wheels.lock.json"
RUNTIME_REQUIREMENTS = API_ROOT.parent / "sandboxd/python/requirements-research-runtime.txt"


def check_runtime_versions(lock):
    # 核对运行时契约导出的版本；独立 stub 包可有自己的发布版本。
    # Check versions against the runtime contract export. Stub packages version independently.
    requirements = dict(
        line.split("==")
        for line in RUNTIME_REQUIREMENTS.read_text().splitlines()
        if line and not line.startswith("#")
    )
    targets = dict(lock["runtimeTargets"])
    for name in ("numpy", "matplotlib"):
        targets[name] = lock["wheels"][name]["version"]

    for name, version in targets.items():
        if requirements[name] != version:
            raise ValueError(f"Review the Research editor type lock for {name}=={requirements[name]}")


def extract_types(wheel, destination):
    with urllib.request.urlopen(wheel["url"], timeout=60) as response:
        content = response.read()
    if hashlib.sha256(content).hexdigest() != wheel["sha256"]:
        raise ValueError(f'Invalid wheel checksum: {wheel["url"]}')

    # Pyright 也从 .py 读取内联声明。保留许可证，无需解压原生扩展。
    # Pyright reads inline annotations from .py too. Preserve licenses and omit native extensions.
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        for member in archive.infolist():
            path = Path(member.filename)
            if path.is_absolute() or ".." in path.parts:
                raise ValueError(f"Invalid wheel path: {path}")
            if member.is_dir():
                continue
            license_file = "licenses" in path.parts or path.name.upper().startswith(
                ("LICENSE", "COPYING", "NOTICE")
            )
            if path.suffix in (".pyi", ".py") or path.name == "py.typed" or license_file:
                archive.extract(member, destination)


def prepare():
    raw_lock = LOCK_PATH.read_bytes()
    lock = json.loads(raw_lock)
    check_runtime_versions(lock)

    cache = LOCK_PATH.parent / ".bundles"
    cache.mkdir(exist_ok=True)
    destination = cache / hashlib.sha256(raw_lock).hexdigest()
    if destination.is_dir():
        return destination

    # 在同一文件系统完整准备后原子发布，避免并发请求读取半成品。
    # Stage on the same filesystem and publish atomically so concurrent readers see complete inputs.
    staging = Path(tempfile.mkdtemp(dir=cache))
    try:
        for wheel in lock["wheels"].values():
            extract_types(wheel, staging)
        staging.chmod(0o755)
        try:
            staging.rename(destination)
        except OSError as error:
            if error.errno not in (errno.EEXIST, errno.ENOTEMPTY) or not destination.is_dir():
                raise
    finally:
        if staging.exists():
            shutil.rmtree(staging)
    return destination


if __name__ == "__main__":
    print(f"[research-types] {prepare()}")
