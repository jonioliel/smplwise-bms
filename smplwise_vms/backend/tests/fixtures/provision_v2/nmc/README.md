# NMC-shaped Provision-ISR v2 fixtures (PROVISION-V2-2590)

Re-typed from the STRUCTURE of the read-only capture of 2026-12-08 (run 3, HTTPS 443 pinned, two NVRs). Nothing here is a
copy of a device answer: channel names are invented, and there is no device name, serial, MAC, address, GUID or firmware string.

- `supported_apis_push_only.xml` - GetSupportedAPIs as these units answer it (`config version="2.0.0"`, `applicationInterfaces`
  with an `itemType` and CDATA items; 142 names - 140 commands plus two talk profiles - the vendor's public API vocabulary). It lists NEITHER
  `GetAlarmStatus` NOR `GetAlarmStatusInfo` (nor `GetDeviceDetail`); all three answer HTTP 400 with an empty body there.
- `channel_info_push_only.xml` - GetChannelInfo: a `types/channelStatus` enum block, an `itemType` row, then items whose
  `channelId` is a child element (not an attribute), `name` and `status` in CDATA. No IP element.
- `alarm_server_config_v2.xml` - GetAlarmServerConfig (the alarm-server form): `switch`, `serverAddr` (maxLen 15),
  `serverPort` (10-65535), `url` (maxLen 60), `enableHeartbeat`, `heartbeatInterval` (min 5). Values are the factory ones.
