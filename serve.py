"""Serve the room 19 snapshot using the Python 3 standard library."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOM = "/showroom.html?sample=19&theme=11&house=local-moss_lane&mode=view"
ROOT = Path(__file__).resolve().parent / "scene"


class RoomHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".glb": "model/gltf-binary",
        ".wasm": "application/wasm",
    }

    def do_GET(self):
        resource = urlsplit(self.path).path
        if resource == "/":
            self.send_response(302)
            self.send_header("Location", ROOM)
            self.end_headers()
            return
        if resource == "/api/data":
            self.path = "/api/data.json"
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description="Run the room 19 lighting review")
    parser.add_argument("--port", type=int, default=8765)
    port = parser.parse_args().port
    handler = functools.partial(RoomHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"Room 19: http://127.0.0.1:{port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
