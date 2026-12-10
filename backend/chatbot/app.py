
from __future__ import annotations

from flask import Flask, jsonify, request

from backend.chatbot.routes import chatbot_bp


def create_chatbot_app() -> Flask:
    flask_app = Flask(__name__)
    flask_app.register_blueprint(chatbot_bp, url_prefix="/")

    allowed_origins = {
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    }

    @flask_app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")

        if origin in allowed_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.headers["Access-Control-Allow-Methods"] = (
                "GET, POST, DELETE, OPTIONS"
            )

        return response

    @flask_app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"detail": "Chatbot endpoint not found."}), 404

    @flask_app.errorhandler(500)
    def handle_500(err):
        return jsonify({"detail": f"Internal chatbot error: {err}"}), 500

    return flask_app


chatbot_flask_app = create_chatbot_app()

if __name__ == "__main__":
    chatbot_flask_app.run(host="127.0.0.1", port=5001, debug=False)
