from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.chatbot.intents import classify_intent
from backend.chatbot.language import detect_language
from backend.chatbot.memory import append_turn, clear_conversation, get_history, get_or_create_conversation
from backend.chatbot.responses import generate_response

chatbot_bp = Blueprint("chatbot", __name__)

MAX_MESSAGE_LENGTH = 2000


@chatbot_bp.route("/health", methods=["GET"])
def chatbot_health():
    return jsonify({"status": "ok", "engine": "flask-smartprep-assistant"})


@chatbot_bp.route("/message", methods=["POST"])
@chatbot_bp.route("/chat", methods=["POST"])
def post_message():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"detail": "Invalid JSON body. Expected { message, conversation_id?, session_id?, active_section? }."}), 400

    raw_msg = payload.get("message")
    if not isinstance(raw_msg, str) or not raw_msg.strip():
        return jsonify({"detail": "Message must be a non-empty string."}), 400

    message = raw_msg.strip()
    if len(message) > MAX_MESSAGE_LENGTH:
        return jsonify({"detail": f"Message exceeds maximum length of {MAX_MESSAGE_LENGTH} characters."}), 400

    conv_id_req = payload.get("conversation_id")
    session_id = payload.get("session_id")
    active_section = str(payload.get("active_section") or "import")

    conv = get_or_create_conversation(conv_id_req if isinstance(conv_id_req, str) else None)
    conv_id = conv["conversation_id"]

    lang = detect_language(message, fallback=conv.get("last_language", "en"))
    intent_res = classify_intent(message, last_intent=conv.get("last_intent"))

    live_session = None

    append_turn(
        conversation_id=conv_id,
        role="user",
        content=message,
        intent=intent_res.intent,
        language=lang,
        active_section=active_section,
        session_id=session_id if isinstance(session_id, str) else None,
    )

    generated = generate_response(
        intent=intent_res.intent,
        lang=lang,
        user_message=message,
        active_section=active_section,
        session=live_session,
    )

    assistant_msg = append_turn(
        conversation_id=conv_id,
        role="assistant",
        content=generated["reply"],
        intent=intent_res.intent,
        language=lang,
        active_section=active_section,
        session_id=session_id if isinstance(session_id, str) else None,
    )

    return jsonify({
        "conversation_id": conv_id,
        "reply": generated["reply"],
        "language": lang,
        "intent": intent_res.intent,
        "confidence": intent_res.confidence,
        "context_used": generated["context_used"],
        "suggestions": generated["suggestions"],
        "message": assistant_msg,
    })


@chatbot_bp.route("/history/<conversation_id>", methods=["GET"])
def get_conversation_history(conversation_id: str):
    return jsonify({
        "conversation_id": conversation_id,
        "messages": get_history(conversation_id),
    })


@chatbot_bp.route("/history/<conversation_id>", methods=["DELETE"])
def delete_conversation_history(conversation_id: str):
    clear_conversation(conversation_id)
    return jsonify({
        "status": "cleared",
        "conversation_id": conversation_id,
    })
