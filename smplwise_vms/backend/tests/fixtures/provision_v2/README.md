Synthetic Provision-ISR API v2.1 answers for tests/test_provision_v2_2590.py (PROVISION-V2-2590).

Typed by hand from the structure of the vendor's v2.1 short-polling guide (2026-08). No value comes from a real unit: no
serial number, MAC, address, user name or site name. When a live capture is used to correct a shape, only the element
structure is copied; values stay invented (addresses from 192.0.2.0/24, serials `FAKE...`).

| File | Command | What it shows |
|---|---|---|
| `supported_apis_nvr.xml` | GetSupportedAPIs | an NVR on 1.4.12-class firmware listing the v2 reads next to the "hidden" v1 ones |
| `alarm_status_info_idle.xml` | GetAlarmStatusInfo | nothing active: no `alarmStatusInfo` element at all, only `alarmOutStatusInfo` |
| `alarm_status_info_active.xml` | GetAlarmStatusInfo | device alarms (disk full, one disk R/W error, illegal access), motion, a smart alarm, one channel offline |
| `alarm_status_info_cleared.xml` | GetAlarmStatusInfo | the next read: the disk alarms and the offline channel are gone, motion stays |
| `channel_info_nvr.xml` | GetChannelInfo | an NVR's channels with names and status, no `attribute` (NVR), with the `ip` element |
| `failed_invalid_xml_content.xml` | any | the 400 body `errorCode="3"` |
