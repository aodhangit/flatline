#!/usr/bin/env python3
"""Local preview at http://localhost:8765 with caching off, so a reload always shows the newest files."""
import functools, http.server, os
class Fresh(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def send_head(self):
        self.headers.__delitem__("If-Modified-Since")
        return super().send_head()
    def log_message(self, *a): pass
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
http.server.ThreadingHTTPServer(("127.0.0.1", 8765), functools.partial(Fresh, directory=root)).serve_forever()
