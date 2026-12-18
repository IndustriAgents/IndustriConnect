# industriconnect-core: specification

- **Status:** Decisions accepted 2026-12-18; implementation started
- **Date:** 2026-12-18
- **Based on:** suite `1ddcfee`, Modbus `6516884`, OPC UA `8bc4526`
- **Companion:** [Modbus pilot plan](modbus-pilot-plan.md)

## 1. Purpose

`industriconnect-core` is a small Python library that decides whether a tool call
may reach equipment, and records that decision. Each protocol MCP depends on it
the way it depends on `pymodbus` or `python-snap7`.

It closes three gaps in the nine non-OPC UA servers:

1. Policy can name a tool or operation, but not an address or a value.
2. The audit log does not say which address a write was aimed at.
3. The safety code is copied into nine repositories and has started to diverge.

### Independence rules

- Every MCP keeps its own repository, version, package, process, policy file and audit log.
- No MCP depends on another MCP, on the umbrella repository or on a running service.
- The core contains no protocol code and opens no network connection.
- Each MCP upgrades the core on its own schedule.

### Out of scope

- MCP registration, transport and SDK types
- Contract routing (`contract.py`), which differs between servers; reconsider after two servers use the core
- Retries and reconnection, which stay in each protocol adapter
- Human approval prompts, which belong to the MCP client
- A gateway, remote access or multi-user identity
- Functional safety. This is an access control, not a safety function.

## 2. Package

| Property | Value |
|---|---|
| Repository, distribution | `industriconnect-core` (no PyPI project had this name on 2026-12-18) |
| Import name | `industriconnect_core` |
| Python | 3.10 or newer, because Modbus and MQTT support 3.10 |
| Runtime dependencies | None |
| License | MIT |

**The core does not import the MCP SDK.** OPC UA uses `mcp` 2.x and the other nine
are pinned below 2. Staying SDK-free lets one core release serve both, so adopting
the core does not force an SDK upgrade.

```text
industriconnect_core/
  types.py        Operation class, Effect, Refusal, reason codes
  policy.py       Policy document parsing, versions 1 and 2
  policy_file.py  Bounded, regular-file-only reading
  rules.py        Value bounds and their evaluation
  guard.py        Admission, authorization, permits
  audit.py        Records and the append-only file
  limits.py       Request nesting, size and value limits
  testing/        Conformance kit used by each MCP's tests
```

## 3. How a call is checked

```mermaid
flowchart LR
    A[Validated MCP call] --> B[Admission]
    B --> C[Protocol parses arguments<br/>and builds effects]
    C --> D[Authorization]
    D --> E[Audit: authorized]
    E --> F[Send with permit]
    F --> G[Audit: result]
    B -->|refused| X[not_sent]
    D -->|refused| X
    E -->|cannot record| X
```

**Admission** runs before protocol code. It checks request size, allowed tools,
allowed operations, read-only mode and capacity. This is today's behaviour.

**Authorization** is new. It runs inside the protocol's write operation, after
arguments are parsed and encoded and immediately before sending. It must not run
on raw MCP arguments: legacy tools coerce some inputs, so the value checked early
could differ from the value sent.

Reads pass admission only. Restricting what may be read is left for a later version.

## 4. Types

```python
class OperationClass(str, Enum):
    OBSERVE = "observe"    # No effect on equipment or shared state
    SESSION = "session"    # Consumes events, changes subscriptions, scans a bus
    CONTROL = "control"    # Changes a process value
    SYSTEM = "system"      # CPU state, clock, device name or address

UNKNOWN = ...              # Sentinel: the resulting value cannot be determined

@dataclass(frozen=True)
class Effect:
    target: str                                   # Canonical key, e.g. "1/holding/40"
    value: bool | int | Decimal | str | UNKNOWN   # In engineering units
```

Each operation declares its class. An operation with no class is refused. The
servers currently infer writes from `readOnlyHint`, which cannot separate "consumes
an event" from "moves a valve": DNP3 and PROFIBUS reads are already marked as
destructive for this reason.

`read_only: true` permits `observe` only, as today. `system` operations also keep
their separate environment switches.

## 5. Policy document

### Version 2

```json
{
  "version": 2,
  "read_only": false,
  "allowed_tools": null,
  "allowed_operations": null,
  "max_in_flight": 64,
  "max_request_bytes": 1048576,
  "audit": { "path": "/var/log/industriconnect/modbus.jsonl", "include_values": false },
  "control": {
    "targets": [
      { "target": { "tag": "valve_position" }, "min": 0, "max": 100 },
      { "target": { "tag": "system_mode" }, "enum": [0, 1, 2] }
    ]
  }
}
```

| Rule | Behaviour |
|---|---|
| `read_only` omitted | `true`; control must be switched on deliberately |
| Target not listed | Write refused |
| Rule without `min`, `max`, `enum` or `any_value: true` | Configuration error |
| `any_value: true` together with a bound | Configuration error |
| Unknown field, duplicate field, `min` above `max`, non-finite number | Configuration error |
| Two rules that overlap on the equipment | Configuration error |

A configuration error stops the server at startup with a message naming the rule.

The core treats `target` as opaque. Each protocol parses its own form, such as a
Modbus tag or address, an S7 `DB10.DBD4` or an MQTT topic.

The policy does not replace the environment switch. A write needs both
`<PROTOCOL>_WRITES_ENABLED=true` and a policy that allows it.

### Version 1

A file without `version` is today's format and keeps its meaning. Version 1 files
may not contain `control` or `audit`. Servers released before the core reject a
version 2 file as having undocumented fields, so a downgrade fails at startup
instead of silently dropping limits.

### Where policy may come from

A protocol must not accept its policy file or its tag map from an automatically
loaded `.env` when version 2 is used. Both decide where a write can go. They must
come from the process environment or an explicit `--env-file`.

## 6. Value rules

1. Check the value that will be **sent**, decoded back from its encoded form, not the value requested.
2. Compare using `Decimal`. With floats, raw 3 at scale 0.1 becomes `0.30000000000000004` and would fail `max: 0.3`.
3. For floating-point targets, round each bound through the target's type at startup. Otherwise `0.1` stored as float32 would fail `max: 0.1`.
4. Refuse NaN and infinity on any bounded target.
5. `true` and `1` are different values in `enum`.
6. Allow an `UNKNOWN` value only where the rule says `any_value: true`.
7. A call with several effects is all or nothing. One refusal means nothing is sent.

### Added in 0.3: rules that need a fresh read

- `max_change`: largest permitted difference from the current value
- `preconditions`: for example, write a setpoint only while a permit bit is set

The read, check and write run under one lock per server instance. If the read fails,
the write is refused. Another master can still change the value in between, so
neither rule is a substitute for a PLC interlock. Small repeated steps can walk past
`max_change`, so it should be paired with `min` and `max`.

## 7. Interface

```python
class Guard:
    def admit(self, *, tool, operation, operation_class, local) -> Call: ...
    def authorize(self, call: Call, effects: Sequence[Effect]) -> Permit: ...
    def finish(self, call: Call, envelope: Mapping | None) -> None: ...

class TargetResolver(Protocol):
    """Implemented by each MCP."""
    def compile(self, targets: Sequence[TargetRule]) -> CompiledRules: ...
```

`authorize` becomes asynchronous in 0.3, when some rules need a device read. Pre-1.0
minor versions may break the interface (section 10).

**A permit is required to send.** The protocol's send function takes one for every
write and refuses without it. A permit belongs to one call, works once and expires
when that call finishes or is cancelled. A new write tool that forgets to call
`authorize` therefore fails closed instead of bypassing policy.

### Refusals

Refusals use the existing envelope and keep the existing `policy_denied` code, with a
machine-readable reason added:

```json
{
  "success": false,
  "data": null,
  "error": "Write refused: valve_position must be at most 100",
  "meta": {
    "code": "policy_denied",
    "reason": "value_above_max",
    "target": "1/holding/0",
    "outcome": "not_sent",
    "request_sent": false
  }
}
```

Reasons: `tool_not_allowed`, `operation_not_allowed`, `read_only`, `busy`,
`target_not_allowed`, `value_below_min`, `value_above_max`, `value_not_in_enum`,
`value_unverifiable`, `audit_unavailable`. Version 0.3 adds `change_too_large`,
`precondition_failed` and `current_value_unavailable`.

The message may state the limit so the model can correct itself.

## 8. Audit

One JSON object per line:

```json
{"schema_version":2,"timestamp":"2026-12-18T09:00:00.000000+00:00","call_id":"…","protocol":"modbus","endpoint":"192.0.2.10:502","operator_label":null,"tool":"write_values","operation":"write_registers","phase":"authorized","targets":["1/holding/0"],"policy_sha256":"…"}
```

| Phase | Written | If writing fails |
|---|---|---|
| `authorized` | Before sending, then `fsync` | Refuse the write |
| `denied` | On refusal, with `reason` | Log it; the refusal stands |
| `result` | After the call, with `outcome` and `request_sent` | Set `meta.audit_error`; never resend |

- An `authorized` line with no `result` means the outcome is **unknown**.
- A call refused at admission has no parsed targets, so `targets` is `null`.
- `operator_label` is configured text, not a verified identity.
- Values are omitted by default, matching OPC UA, which treats setpoints as process data. `include_values: true` adds them.
- If writes are enabled without an audit path, records go to stderr and startup prints a warning.
- The file is created with mode `0600`. Symlinks, non-regular files, files owned by another account and files writable by others are refused.
- Hash chaining follows in a later version, using OPC UA's format.

## 9. Conformance kit

`industriconnect_core.testing` holds the shared cases. Each MCP supplies a small
adapter that can call a tool and count requests sent to a fake or mock device. The
kit then checks that:

- every control and system operation sends nothing under a deny-all policy
- legacy tool names give the same decision as current names
- boundary values pass, and values just outside are refused
- one refused effect stops the whole call
- a failed audit write stops the send
- a permit cannot be reused, or used after cancellation
- an uncertain result is never reported as `not_sent`

The test that enumerates operations reads the MCP's own contract, so a newly added
write tool is covered automatically.

## 10. Versioning and release

| Version | Contents |
|---|---|
| 0.1 | Existing shared behaviour, moved without change |
| 0.2 | Version 2 policy, target and value rules, permits, new audit record |
| 0.3 | `max_change` and preconditions |
| 1.0 | After Modbus and S7 both ship on it without protocol-specific additions |

- Before 1.0, MCPs depend on one minor series, such as `industriconnect-core>=0.2,<0.3`. After 1.0, `>=1.0,<2`.
- Tightening a rule so that an accepted policy or write is refused is a breaking change, unless it fixes a security flaw.
- Before each core release, run the test suites of every adopting MCP against the release candidate.
- Publish the core before any MCP release that needs it. The npm launchers resolve Python dependencies from PyPI on first run.

## 11. Decisions

Accepted by the maintainer on 2026-12-18.

| # | Question | Decision |
|---|---|---|
| 1 | What happens when writes are enabled but no version 2 policy exists? | Warn for one minor release, then refuse |
| 2 | Should audit records include written values? | No by default, with an opt-in |
| 3 | Is a rule with no limits allowed? | Only with an explicit `any_value: true` |
| 4 | Does OPC UA move onto the core? | Yes, last, so its node, subtree and certificate rules do not shape the first version |
