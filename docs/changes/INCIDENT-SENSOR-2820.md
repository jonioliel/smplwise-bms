# INCIDENT-SENSOR-2820 - an incident opens from an event without a camera (version 2.82)

| | |
|---|---|
| Branch | `pilot/INCIDENT-SENSOR-2820`, on 2.81.0 (`a6c5aca472`) |
| Database | no migration |
| State | code and test written; tested on the workstation, 26.12.2026 |

## Before

With the incidents module on (`incident.enabled`, off by default), opening an incident from an event that names no camera - a door sensor, a
recorder's own event - ended in a server error. The event was read without the recorder that sent it, and the permission check asks for it.

## Now

The event is read with its recorder (`services/incidents_store.event`), and the incident opens. The permissions are as they were.

## Release note

- פתיחת אירוע חירום מאירוע של חיישן או של מקליט, בלי מצלמה, נכשלה בשגיאה. עכשיו היא עובדת. - Opening an incident from an event of a sensor or of a recorder, without a camera, ended in an error. It works now.

## Tests

`tests/test_incident_from_sensor_2820.py`: a sensor's event and an event of the product itself. With
`tests/test_incidents_scope_limit_2670.py`: 7 passed on this branch. On the code before the change the new test fails, as it should.
