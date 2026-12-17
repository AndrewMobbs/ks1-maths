#!/usr/bin/env python3
"""Serve the built game, on this machine or on the LAN for the tablet.

    python3 tools/serve.py            # http://<this machine>:8380/
    python3 tools/serve.py -p 8080    # another port
    python3 tools/serve.py -b 127.0.0.1   # keep it to this machine

Every path answers with dist/index.html, which is the whole game: it makes no other
request (the build test enforces that), so there is nothing else to serve. Cache-Control:
no-store, so a reload after a rebuild really reloads the new game.
"""

from __future__ import annotations

import argparse
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Handler(SimpleHTTPRequestHandler):
    def _payload(self) -> tuple[bytes, str]:
        path = Path(self.path.split("?")[0])
        name = path.name
        if name in ("", ".", "index.html"):
            target = self.translates_path  # type: ignore[attr-defined]
        elif name.endswith(".html"):
            target = Path(self.directory) / name  # type: ignore[attr-defined]
        else:
            return b"this app is one html file", "text/plain; charset=utf-8"
        return target.read_bytes(), "text/html; charset=utf-8"

    def do_GET(self) -> None:  # noqa: N802
        body, content_type = self._payload()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self) -> None:  # noqa: N802
        body, content_type = self._payload()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("-p", "--port", type=int, default=8380)
    parser.add_argument(
        "-f",
        "--file",
        type=Path,
        default=ROOT / "dist" / "index.html",
        help="the single-file build to serve (default: this repo's dist/index.html)",
    )
    parser.add_argument(
        "-b",
        "--bind",
        default="0.0.0.0",
        help="0.0.0.0 answers on the LAN, so the address below works on the tablet",
    )
    args = parser.parse_args()

    file_path = args.file.expanduser().resolve()
    if not file_path.is_file():
        raise SystemExit(f"{file_path} does not exist — run `npm run build` first")

    # A class attribute, not one on the partial: attribute assignment on functools.partial
    # does not reach the instance the server constructs.
    Handler.translates_path = file_path  # type: ignore[attr-defined]
    handler = partial(Handler, directory=str(file_path.parent))

    server = ThreadingHTTPServer((args.bind, args.port), handler)
    host = socket.gethostbyname(socket.gethostname())
    print(f"serving {file_path}")
    print(f"  this machine: http://{args.bind if args.bind != '0.0.0.0' else '127.0.0.1'}:{args.port}/")
    if args.bind == "0.0.0.0":
        print(f"  tablet:       http://{host}:{args.port}/")
    print("ctrl-c to stop")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")


if __name__ == "__main__":
    main()
