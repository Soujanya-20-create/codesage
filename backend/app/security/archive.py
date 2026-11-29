import shutil
import tarfile
from pathlib import Path, PurePosixPath
from typing import IO


class UnsafeArchiveError(ValueError):
    pass


_NONCODE_ASSET_EXTS = {
    ".mp4", ".mov", ".webm", ".avi", ".mkv", ".mp3", ".wav", ".ogg",
    ".flac", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico",
    ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".zip", ".gz",
    ".exe", ".dll", ".so", ".dylib", ".wasm", ".pyc", ".pyo",
}


def safe_extract_tarball(
    tar_stream: IO[bytes],
    dest_dir: Path,
    max_size_mb: int,
    max_files: int,
    max_file_bytes: int,
) -> list[Path]:
    dest_root = dest_dir.resolve()
    max_total_bytes = max_size_mb * 1024 * 1024
    extracted: list[Path] = []
    total_bytes = 0
    seen_files = 0

    try:
        with tarfile.open(fileobj=tar_stream, mode="r|gz") as tf:
            for member in tf:
                if member.issym() or member.islnk() or member.ischr() or member.isblk() or member.isfifo():
                    raise UnsafeArchiveError(f"Disallowed tar entry type: {member.name}")
                if not (member.isreg() or member.isdir()):
                    raise UnsafeArchiveError(f"Unsupported tar entry type: {member.name}")

                raw_path = PurePosixPath(member.name)
                if raw_path.is_absolute() or ".." in raw_path.parts:
                    raise UnsafeArchiveError(f"Unsafe archive path: {member.name}")

                target = (dest_root / Path(*raw_path.parts)).resolve()
                if target != dest_root and dest_root not in target.parents:
                    raise UnsafeArchiveError(f"Archive path escapes root: {member.name}")

                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                    continue

                seen_files += 1
                if seen_files > max_files:
                    raise UnsafeArchiveError(f"Archive exceeds max_files ({max_files})")
                if member.size < 0:
                    raise UnsafeArchiveError(f"Invalid file size: {member.name}")
                total_bytes += member.size
                if total_bytes > max_total_bytes:
                    raise UnsafeArchiveError(f"Archive exceeds max_size_mb ({max_size_mb})")
                if target.suffix.lower() in _NONCODE_ASSET_EXTS:
                    continue
                if member.size > max_file_bytes:
                    raise UnsafeArchiveError(f"File exceeds max_file_bytes ({max_file_bytes}): {member.name}")

                target.parent.mkdir(parents=True, exist_ok=True)
                src = tf.extractfile(member)
                if src is None:
                    continue
                with src, open(target, "wb") as out:
                    bytes_written = 0
                    while chunk := src.read(65536):
                        bytes_written += len(chunk)
                        if bytes_written > max_file_bytes:
                            raise UnsafeArchiveError(f"Streamed file exceeds max_file_bytes: {member.name}")
                        out.write(chunk)
                extracted.append(target)
    except Exception:
        shutil.rmtree(dest_root, ignore_errors=True)
        raise

    return extracted
