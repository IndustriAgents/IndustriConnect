# Control · offline reference policy

Run `python3 examples/station.py --tool read_manual` and compare it with `python3 examples/station.py --tool write_signal`. The first decision allows reading and the second denies writing.

From the repository root, evaluate a narrower role in Python.

```python
from examples.control import decide

reader = {"read_signal"}
assert decide("read_signal", reader) == "allow"
assert decide("read_manual", reader) == "deny"
assert decide("write_signal", {"write_signal"}) == "deny"
```

This experimental policy returns a decision for a simulated request. It has no connection to equipment. Each deployed adapter enforces its own permissions. [Run the benchmark](README.md)
