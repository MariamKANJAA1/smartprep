from __future__ import annotations

import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from backend.chatbot.language import LanguageCode

MAX_HISTORY_TURNS = 40

_LOCK = threading.Lock()
_CONVERSATIONS: Dict[str, Dict[str, Any]] = {}


def get_or_create_conversation(conversation_id: Optional[str] = None) -> Dict[str, Any]:
    with _LOCK:
        cid = (conversation_id or "").strip() or f"conv_{uuid.uuid4().hex[:12]}"
        if cid not in _CONVERSATIONS:
            _CONVERSATIONS[cid] = {
                "conversation_id": cid,
                "messages": [],
                "last_intent": None,
                "last_language": "en",
                "active_section": "import",
                "session_id": None,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        return _CONVERSATIONS[cid]


def append_turn(
    conversation_id: str,
    role: str,
    content: str,
    intent: Optional[str] = None,
    language: Optional[LanguageCode] = None,
    active_section: Optional[str] = None,
    session_id: Optional[str] = None,
) -> Dict[str, Any]:
    with _LOCK:
        conv = _CONVERSATIONS.get(conversation_id)
        if conv is None:
            conv = {
                "conversation_id": conversation_id,
                "messages": [],
                "last_intent": None,
                "last_language": language or "en",
                "active_section": active_section or "import",
                "session_id": session_id,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            _CONVERSATIONS[conversation_id] = conv

        msg = {
            "id": f"msg_{uuid.uuid4().hex[:10]}",
            "role": role,
            "content": content,
            "intent": intent,
            "language": language,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        conv["messages"].append(msg)
        if len(conv["messages"]) > MAX_HISTORY_TURNS:
            conv["messages"] = conv["messages"][-MAX_HISTORY_TURNS:]
        if intent and role == "assistant":
            conv["last_intent"] = intent
        if language:
            conv["last_language"] = language
        if active_section:
            conv["active_section"] = active_section
        if session_id is not None:
            conv["session_id"] = session_id
        conv["updated_at"] = datetime.now(timezone.utc).isoformat()
        return msg


def get_history(conversation_id: str) -> List[Dict[str, Any]]:
    with _LOCK:
        conv = _CONVERSATIONS.get(conversation_id)
        return list(conv["messages"]) if conv else []


def clear_conversation(conversation_id: str) -> None:
    with _LOCK:
        if conversation_id in _CONVERSATIONS:
            _CONVERSATIONS[conversation_id]["messages"] = []
            _CONVERSATIONS[conversation_id]["last_intent"] = None
            _CONVERSATIONS[conversation_id]["updated_at"] = datetime.now(timezone.utc).isoformat()
