# Modbus pilot plan for industriconnect-core

- **Status:** Accepted 2026-12-18; step 1 is on [GitHub](https://github.com/IndustriAgents/industriconnect-core), not yet on PyPI
- **Date:** 2026-12-18
- **Starting point:** MODBUS-MCP `6516884`, package version 0.3.0
- **Specification:** [industriconnect-core](industriconnect-core-spec.md)

## Goal

Ship a Modbus MCP where an operator can say "the agent may set the valve between 0
and 100, and nothing else", and where every route to the device obeys it.

The pilot also has to answer a design question: can the core stay free of Modbus
concepts? If it can't, the design changes before S7 starts.

**Baseline:** 426 tests passed and 1 was skipped on 2026-12-18 (macOS, locked dependencies).

## What makes Modbus a demanding test

| Issue | Required behaviour |
|---|---|
| Registers have no name, unit or type | Limits come from the tag map or an explicit address and type |
| Raw writes can reach a tag's registers | Match rules by address, not by the tool used |
| One request can write up to 123 registers | Check every register; any unlisted one refuses the request |
| A 32-bit value spans two registers | Refuse writing only half of a bounded value |
| `mask_write_register` depends on the current value | Value is `UNKNOWN`; needs `any_value: true` |
| FC23 writes and then reads | Check its write part like any other write |
| Unit 0 is broadcast on serial | Never implied; a rule must name unit 0 |
| Legacy tools coerce some arguments | Check after parsing, not before |

Some devices expose the same memory at more than one address. The server cannot
detect this, so the documentation must tell operators to check for it.

## Targets

By tag, or by address when there is no tag:

```json
{
  "version": 2,
  "read_only": false,
  "audit": { "path": "/var/log/industriconnect/modbus.jsonl" },
  "control": {
    "targets": [
      { "target": { "tag": "valve_position" }, "min": 0, "max": 100 },
      { "target": { "unit": 1, "table": "holding", "address": 5 }, "enum": [0, 1, 2] },
      { "target": { "unit": 1, "table": "coil", "address": 0 }, "enum": [true, false] },
      {
        "target": { "unit": 1, "table": "holding", "address": 40, "dtype": "float32", "wordorder": "big" },
        "min": 0, "max": 60
      }
    ]
  }
}
```

- An unknown or read-only tag, or overlapping rules, stops startup.
- `dtype` defaults to `uint16`. Address targets accept the tag map's type, order, scale and offset fields.
- Limits use engineering units, after scale and offset.
- A tag holding several values applies the same limits to each one.
- A tag without `slave_id` uses `MODBUS_DEFAULT_SLAVE_ID`, resolved at startup.

## How a write changes

Today each write operation calls `_request(..., write=True)`. It will build effects
from the **encoded registers**, get a permit and pass it on:

```python
effects = ctx.targets.for_registers(slave_id, address, values)
try:
    permit = ctx.authorize(effects)
except Refusal as refusal:
    return refused(refusal, meta)
_, failure = await _request(ctx, app, op, _call, meta, check=check, permit=permit)
```

`_request` treats a call with a permit as a write and refuses a write without one.
`write_tag` already goes through `write_registers` or `write_coil`, so it needs no
separate check. The at-most-once sending, cancellation and unknown-outcome logic
stays in the Modbus transport.

## Steps

Each step is one reviewable pull request, or one per repository.

### 0. Prepare

- Settle the four decisions in the specification (done 2026-12-18).
- Create the `industriconnect-core` repository with CI on Python 3.10 and the newest supported version.
- Reserve the PyPI name by publishing the first pre-release through a trusted publisher.

**Done when:** an empty package installs from PyPI.

### 1. Core 0.1: move existing code

Move these five modules and their tests, starting from Modbus's copies:

| Modbus module | Core module |
|---|---|
| `domain/policy.py` | `policy.py` |
| `infrastructure/policy_file.py` | `policy_file.py` |
| `infrastructure/audit.py` and `application/execution.py` | `audit.py`, `guard.py` |
| `protocol/request_limits.py` | `limits.py` |

**Done when:** moved tests pass on every supported Python version with no runtime dependencies.

### 2. Modbus uses core 0.1

Replace the local modules with temporary re-exports. Do not change behaviour.

**Done when:**
- all 426 tests pass. Only tests that patch a moved module's internals may change, and each is listed in the pull request
- `contract/tools.json` is unchanged
- the lowest-dependency CI job and the wheel and npm smoke tests pass

### 3. Core 0.2: rules and permits

Add the version 2 policy, value rules, permits, the new audit record and the
conformance kit. Develop it alongside step 4, using an editable local install that
is never committed:

```sh
uv run --with-editable ../../industriconnect-core pytest
```

**Done when:** the core passes its own kit against a fake protocol that is not Modbus-shaped.

### 4. Modbus enforces targets and values

- Add `domain/targets.py`: parse rules, detect overlap, turn registers and coils into effects.
- Require a permit in `_request` for all seven write operations.
- Declare an operation class for every route in the contract.
- Add `MODBUS_POLICY_FILE` to the settings an automatically loaded `.env` may not set. Today it may set it. With a version 2 policy, also refuse `REGISTER_MAP_FILE` from that source.
- Remove the temporary re-exports.

**Done when:** every acceptance test below passes.

### 5. Make it usable

- `list_tags` shows each tag's write limits, so the model can propose a valid value.
- `get_connection_status` shows write scope (`none`, `listed` or `unrestricted`), rule count, audit state and core version.
- Add `--check-policy`, which prints the resolved rules and exits without contacting the device.
- Ship a tag map and policy for the bundled mock, and make the README's first write example work with them.
- Write a migration note from version 1 policies.

**Done when:** someone new can follow the README from install to one permitted write and one refused write.

### 6. Bench test and release

Test against at least one physical Modbus device on an isolated bench, with nothing
connected that can move. Record model, firmware, date, functions and limitations in
the suite's support page.

Release core 0.2.0 first, then Modbus 0.4.0.

**Done when:** both packages install from PyPI and npm in a clean environment, and the report is linked.

### 7. Follow-up: core 0.3

Add `max_change` and preconditions, then release Modbus 0.5.0. Under decision 1,
this release also refuses writes that have no version 2 policy.

## Acceptance tests

They run over stdio against the mock, whose valve position is holding address 0.
The policy is the example above. For every refusal, the send gate must count **zero**
write requests; checking the error message alone is not enough.

| # | Call | Expected |
|---|---|---|
| 1 | Policy allows it, but `MODBUS_WRITES_ENABLED` is off | Refused |
| 2 | Valve = 60 | Written; mock reads 60 |
| 3 | Valve = 0, then 100 | Both written |
| 4 | Valve = 101 | `value_above_max` |
| 5 | Same value through `write_tag`, raw `write_values` and legacy `write_register` | Same decision each time |
| 6 | Raw write of addresses 0 and 1, where 1 is unlisted | Refused; address 0 unchanged |
| 7 | Valve = 50 on unit 2 | `target_not_allowed` |
| 8 | Mask write on the valve | `value_unverifiable` |
| 9 | FC23 writing 500 to the valve | `value_above_max` |
| 10 | Only one register of the float32 at 40 | `value_unverifiable` |
| 11 | NaN written as raw registers to 40 and 41 | `value_unverifiable` |
| 12 | Legacy write with values sent as a JSON string | Checked after parsing |
| 13 | Scaled value exactly at its limit | Written |
| 14 | Audit file cannot be written | `audit_unavailable` |
| 15 | Call cancelled after authorization, before sending | `not_sent`; permit unusable |
| 16 | Device does not reply after sending | `unknown`; not resent |
| 17 | Audit log after tests 2 and 4 | Contains targets and outcomes, but no written values |
| 18 | Modbus 0.3.0 started with the version 2 policy | Refuses to start |

Test 13 needs a scaled tag on an unused register.

## Risks

| Risk | Response |
|---|---|
| The core picks up Modbus-specific ideas | Test it with a non-Modbus fake in step 3; S7 is the real check |
| Existing users lose write access | One release of warnings, a migration note and `--check-policy` |
| A tag map edit moves a limit to another register | Log hashes of the policy and tag map at startup; show resolved rules |
| A faulty core release affects several MCPs | Narrow version ranges; run adopters' tests before release |

**Rollback:** return to Modbus 0.3.0 with a version 1 policy. A version 2 file stops
0.3.0 from starting, so limits cannot disappear unnoticed. Version 1 cannot express
target limits, so set `read_only: true` unless unrestricted writes are acceptable.

## Decision after the pilot

Start S7 if:

- all acceptance tests pass
- the core contains no Modbus terms or special cases
- no write path can send without a permit
- the bench test found no case where policy and device disagreed

S7 is the second test because its targets look different (`DB10.DBD4`, bits within
bytes, strings) and it has a `system` operation, `set_cpu_state`. If S7 needs no
protocol-specific change in the core, release core 1.0 and move the other servers.
