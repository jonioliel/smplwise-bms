# An announcement at a station, and opening a door: where it goes, and which door opens (2.79)

Source: original (English edition of `docs/user-guide/he/57-station-announcements_HE.md`)

> For the operator who announces at the entrance stations and opens doors. Written from the code and the texts of the screens before the
> release. It was not checked against real stations, and there are no screenshots yet.

## What it is

Two rules, on every screen that announces or opens a door:

- **An announcement goes exactly where you chose.** The target does not change by itself while the window is open.
- **When a station has more than one door, the question and the button say which door.**

## Who may do it

Announce: `access.call`. Open a door: `access.doors.open`. Both permissions are sensitive.

## How do I... announce

1. On the screen **"Stations and doors"** press **"Announce"** at the top of the screen, or **"Announcement"** in the panel of a station.
2. Under **"To"** choose a target: one station, "All stations", or a floor or an area with more than one station. A target of several
   stations says how many they are. Only a connected station is listed.
3. Write the **"Message"**, or choose one of the "Quick phrases".
4. Press **"Send the announcement"**. The button has the name of the target, for example "Send the announcement · Lobby".
5. For more than one station the screen asks first, with the name of the target and the number of stations: "Play the announcement at 3
   stations: Floor 2?". Press **"Confirm and send"**, or **"Back"**. It is sent exactly to the stations of the question.

For one station one press is enough.

| On the screen | What it means |
|---|---|
| More targets appear at the end of the list after the window opened | The floors and the areas are read after the stations. The targets that are already shown do not move |
| "The chosen target, … , is not available right now · choose another one" | The station was disconnected. The target stays in its place, marked, and nothing can be sent until you choose another one. The system does not choose for you |
| No target is chosen | You opened the window from a station that is not connected. Choose a target |
| "Confirm and send" does not answer at once | The button opens after half a second, so that a double press does not confirm by mistake |
| "playback at the station is not verified" | The announcement was sent. The system does not know whether anybody heard it |

**To allow one station only:** Settings › General › the switches of the entrance screens, the row **"Announcement targets"**: "A station, a
place or all stations", or "One station at a time".

## Which door opens

- A station with one door is as before.
- With more than one door, the question and the button say the name of the door. A door without a name is "Lock 2", by its number at the
  station.
- Two doors have the same name, or the name is long? The number comes before the name, so that it is not cut on a phone.

It is so on the screen "Stations and doors", in a video call, in the window of an incoming call, in a call on the home screen and in the entry
center.

Give every door a name. "Lock 2" is right, and a name says more.

## Please note

- An announcement is written in the audit log without its text.
- "Send open" sends a real command to the door. Read the name of the door before you confirm.
- An announcement on the speakers of the house is another feature.
