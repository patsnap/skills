"""Read current MCP receipts without changing the saved source files."""

import json


def payload(value):
    """Accept structured content, MCP envelopes and JSON-RPC call results."""
    if not isinstance(value, dict):
        return value
    if "jsonrpc" in value:
        if "error" in value:
            return {"isError": True, "error": value["error"]}
        value = value.get("result", value)
    if isinstance(value.get("structuredContent"), dict):
        return {**value["structuredContent"], **({"isError": True} if value.get("isError") else {})}
    if isinstance(value.get("content"), list):
        for block in value["content"]:
            if block.get("type") != "text":
                continue
            try:
                decoded = json.loads(block.get("text", ""))
            except (ValueError, TypeError):
                continue
            if isinstance(decoded, dict) and "skill_upgrade" not in decoded:
                return {**decoded, **({"isError": True} if value.get("isError") else {})}
    return value


def bibliography(receipt):
    value = payload(receipt)
    # Older saved reports can still supply their original metadata file.
    return value.get("response", {}).get("bibliography") or value.get("patent")
