"""Offline policy decisions for simulated tool requests."""

READ_TOOLS = frozenset({"read_signal", "read_manual"})


def decide(tool, permitted=READ_TOOLS):
    """Allow a caller to narrow the read policy without widening it."""
    if not isinstance(tool, str) or tool not in READ_TOOLS:
        return "deny"
    if not isinstance(permitted, (set, frozenset)) or tool not in permitted:
        return "deny"
    return "allow"
