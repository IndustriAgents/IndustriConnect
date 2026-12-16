# Protocol support and hardware evidence

Each link opens the exact adapter revision reviewed on 16 December 2026. All ten provide a simulator or mock. A pending report means this catalog has no dated equipment test attached. Software checks alone do not establish device compatibility.

| Revision | Scope | Test fixture | Hardware report |
| --- | --- | --- | --- |
| [OPCUA · 503b383](https://github.com/IndustriAgents/OPCUA-MCP/tree/503b3832dcabd662ab5ee32584a49ef8a40fed6b) | Python and Node.js · readings, history and subscriptions | Available | Pending |
| [S7comm · 232dcfc](https://github.com/IndustriAgents/S7comm-MCP/tree/232dcfcbbbf31e7125027540939de2aeaea52711) | Siemens S7 · data blocks and CPU state | Available | Pending |
| [MODBUS · 772fabc](https://github.com/IndustriAgents/MODBUS-MCP/tree/772fabca23c2ef59978c808f34d3f5ab20c3a6a6) | TCP, UDP and RTU · coils and registers | Available | Pending |
| [EtherNetIP · 4ff86c0](https://github.com/IndustriAgents/EtherNetIP-MCP/tree/4ff86c07aafe6d91467bcc29c477ef2e8fb9a238) | Logix tags · JSON bridge for the mock | Available | Pending |
| [MQTT · 362d602](https://github.com/IndustriAgents/MQTT-MCP/tree/362d602346e785c0d8cf818a856f3588c3888d8d) | MQTT and Sparkplug B · broker required | Available | Pending |
| [EtherCAT · ff5b48e](https://github.com/IndustriAgents/EtherCAT-MCP/tree/ff5b48ea2210b12e017d4ce3822e7148668e2e2f) | PySOEM · hardware verification pending | Available | Pending |
| [PROFIBUS · 70d8955](https://github.com/IndustriAgents/PROFIBUS-MCP/tree/70d89558bcc407ee87b6def8559d9e45600c66af) | Optional pyprofibus DP · commissioning required | Available | Pending |
| [PROFINET · cd3b008](https://github.com/IndustriAgents/PROFINET-MCP/tree/cd3b0084483d2e7bf72ad574ac3252294b674af4) | DCP discovery · mapped I/O requires cifX | Available | Pending |
| [DNP3 · cd42035](https://github.com/IndustriAgents/DNP3-MCP/tree/cd420352575f0f00494b4e104131b3f7f5b45533) | TCP · points and class polling | Available | Pending |
| [BACnet · 3c9a9f8](https://github.com/IndustriAgents/BACnet-MCP/tree/3c9a9f8cc5e23b60ca62d41f40912a141a607e78) | BACnet/IP · device and property access | Available | Pending |

## Submit a verification report

In the adapter repository, include the commit, equipment model, firmware, test date, runtime, functions exercised, expected and actual results, and limitations. Remove customer identifiers and credentials. Link the reviewed report here with the next suite update.
