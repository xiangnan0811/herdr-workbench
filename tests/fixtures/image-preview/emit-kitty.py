#!/usr/bin/env python3
"""Print PNG files as Kitty graphics (a=T), then an optional text marker.

No path is printed. This is intentionally enough to exercise the terminal's
retained image, scrollback, and multiple placements without any agent adapter.
"""
import argparse
import base64
import sys
import time


def emit(path: str, image_id: int, chunk: int = 4096) -> None:
    data = base64.b64encode(open(path, "rb").read())
    parts = [data[i:i + chunk] for i in range(0, len(data), chunk)]
    for n, part in enumerate(parts):
        more = 1 if n + 1 < len(parts) else 0
        keys = f"f=100,a=T,i={image_id},q=2,m={more};" if n == 0 else f"m={more};"
        sys.stdout.write(f"\x1b_G{keys}{part.decode()}\x1b\\")
    sys.stdout.write("\r\n\r\n")
    sys.stdout.flush()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("images", nargs="+")
    ap.add_argument("--hold", action="store_true", help="sleep after emitting")
    ap.add_argument("--marker", default="kitty images emitted (no path)")
    args = ap.parse_args()
    for i, path in enumerate(args.images, 201):
        emit(path, i)
        time.sleep(0.15)
    sys.stdout.write(args.marker + "\r\n")
    sys.stdout.flush()
    if args.hold:
        time.sleep(3600)


if __name__ == "__main__":
    main()
