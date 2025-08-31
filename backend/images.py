import os
from io import BytesIO
from PIL import Image, ImageOps


def process_image(input_path: str, *, max_side: int = 1920, quality: int = 85) -> str:
    """
    Downscale and recompress an image to JPEG for storage efficiency.
    - Fixes orientation via EXIF.
    - Resizes so the longest side <= max_side.
    - Saves as optimized progressive JPEG at given quality.

    Returns the output path (may equal input_path if conversion not possible).
    """
    try:
        with Image.open(input_path) as im:
            im = ImageOps.exif_transpose(im)

            # Convert to RGB for JPEG
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGB")

            # Resize if needed
            w, h = im.size
            scale = min(1.0, float(max_side) / max(w, h))
            if scale < 1.0:
                new_size = (int(w * scale), int(h * scale))
                im = im.resize(new_size, Image.LANCZOS)

            # Determine output path (.jpg)
            root, _ext = os.path.splitext(input_path)
            out_path = root + ".jpg"

            # Avoid overwriting original until success
            tmp_path = out_path + ".tmp"
            im.save(tmp_path, format="JPEG", quality=quality, optimize=True, progressive=True)

            # Replace input if different path; remove old file
            if os.path.abspath(input_path) != os.path.abspath(out_path):
                try:
                    os.replace(tmp_path, out_path)
                    os.remove(input_path)
                except Exception:
                    # On failure, keep original
                    if os.path.exists(tmp_path):
                        os.remove(tmp_path)
                    return input_path
            else:
                os.replace(tmp_path, out_path)

            return out_path
    except Exception:
        # If anything fails, return original path
        return input_path


def generate_thumbnail(input_path: str, thumbs_dir: str, *, max_side: int = 480, quality: int = 80) -> str | None:
    """Create a smaller JPEG thumbnail for input_path into thumbs_dir.
    Returns the thumbnail filename (basename) or None on failure.
    """
    try:
        os.makedirs(thumbs_dir, exist_ok=True)
        with Image.open(input_path) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGB")
            w, h = im.size
            scale = min(1.0, float(max_side) / max(w, h))
            if scale < 1.0:
                im = im.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
            base = os.path.basename(os.path.splitext(input_path)[0]) + ".jpg"
            out_path = os.path.join(thumbs_dir, base)
            tmp = out_path + ".tmp"
            im.save(tmp, format="JPEG", quality=quality, optimize=True, progressive=True)
            os.replace(tmp, out_path)
            return base
    except Exception:
        return None
