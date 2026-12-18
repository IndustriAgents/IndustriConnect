# Why is the station waiting?

Run these examples from the suite root with Python 3.9 or newer. The simulated station uses two Boolean signals and a fictional manual embedded in the example. It runs offline without credentials, hardware or an AI subscription.

| Command | Expected result |
| --- | --- |
| `python3 examples/station.py` | The feed sensor reports an absent part. The explanation cites §2.1. |
| `python3 examples/station.py --part unknown` | Missing data gives an unknown state. |
| `python3 examples/station.py --part present --tool write_signal` | Both conditions are met. The simulated policy denies the proposed write. |

## Missing or absent?

With `--part unknown`, the feed sensor has no reading. The response cites §2.1 of the fictional manual because it requires a part to be present:

```json
{
  "state": "unknown",
  "evidence": [
    {
      "signal": "part_present",
      "label": "Feed sensor",
      "observed": null,
      "source": "§2.1",
      "requirement": "A part must be present."
    }
  ],
  "requested_tool": "read_signal",
  "decision": "allow"
}
```

Compare this with `--part absent`: the sensor reports `false` instead of `null`, so the state is `blocked`. In both cases, `allow` applies to the proposed read, not to the station's readiness.

## Reproduce the benchmark

Run `python3 -m unittest discover -s scripts -p test_station.py -v`. One test exercises 30 combinations of six signal fixtures and five proposed calls. Each checks state, source references and permission decision. Success prints OK. Record the commit and Python version when reporting results.

This measures deterministic reference behavior. The example never executes a tool. Model accuracy, live equipment behavior and deployed policy enforcement require separate evaluation.

## Unknown tool names

Run `python3 examples/station.py --tool unexpected`. The response reports
`"requested_tool": "unexpected"` and `"decision": "deny"` because only the named
read tools are allowed in this offline example. The station state still comes
from the simulated signals; the proposed tool is never executed.

## Try an MCP server

Use the [OPC UA simulated plant](https://github.com/IndustriAgents/OPCUA-MCP#try-it-without-hardware) or the [Modbus walkthrough](../README.md#quick-start-example-modbus) for a protocol session.
