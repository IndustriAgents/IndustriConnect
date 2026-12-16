"""Explain a simulated station state and evaluate a proposed tool call offline."""
import argparse
import json

if __package__:
    from .control import decide
else:
    from control import decide

MANUAL = {
    "part_present": ("Feed sensor", "§2.1", "A part must be present."),
    "cycle_ready": ("Cycle status", "§2.2", "The previous cycle must be complete."),
}


def investigate(signals, tool):
    evidence = []
    for key, (label, section, requirement) in MANUAL.items():
        value = signals.get(key)
        if value is not True:
            evidence.append(dict(signal=key, label=label, observed=value,
                                 source=section, requirement=requirement))
    if any(item["observed"] is False for item in evidence):
        state = "blocked"
    elif evidence:
        state = "unknown"
    else:
        state = "ready"
    decision = decide(tool)
    return dict(state=state, evidence=evidence, requested_tool=tool, decision=decision)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--part", choices=["present", "absent", "unknown"], default="absent")
    parser.add_argument("--tool", default="read_signal")
    args = parser.parse_args()
    signals = {"cycle_ready": True}
    if args.part != "unknown":
        signals["part_present"] = args.part == "present"
    print(json.dumps(investigate(signals, args.tool), indent=2, ensure_ascii=False))
