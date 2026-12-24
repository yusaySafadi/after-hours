# After Hours

After Hours lets a person explore their own dating-app data export in their own browser. It reads Grindr exports first.

## Source data

**Export**:
The complete package of personal data a platform hands to a person on request.
_Avoid_: dump, download, data request, archive

**Report**:
One file inside an export that covers one area, such as chats or locations. This is Grindr's own word.
_Avoid_: file, dataset, table

**Coverage**:
The time range a single report actually contains. Each report has its own coverage, and none of them has to start on the day the account was created.
_Avoid_: history, retention, date range

**Demo export**:
A made-up export, generated from a fixed seed, with the same shape as a real one.
_Avoid_: sample data, mock data, fake data, synthetic data

## Conversations

**Conversation**:
A thread in an export that holds only the messages the person sent. It has no name and no link to the other person.
_Avoid_: chat, thread, match

**Other person**:
Whoever the person was talking to in a conversation. An export never identifies them, and After Hours never tries to.
_Avoid_: partner, match, contact

**Message**:
One thing the person sent in a conversation, at a single moment.
_Avoid_: text (that is one message type), chat

**Message type**:
Grindr's label for what a message is, such as Text, Album or Location. Some messages arrive with no label at all; their type is unknown.
_Avoid_: kind, format

**Message category**:
A coarse grouping of message types: Text, Albums, Photos and video, Location, Other.
_Avoid_: group, type

**First message**:
The earliest message the person sent in a conversation within the chat report's coverage. It may have been a reply, and a conversation may have started before coverage begins.
_Avoid_: opener, icebreaker, first line

**Conversation size**:
How many messages the person sent in a conversation.
_Avoid_: length, conversation length

**Conversation span**:
The time from a conversation's first message to its last.
_Avoid_: duration, lifetime, length

**Duplicate record**:
A record that repeats another one in the same conversation, at the same millisecond, with the same content. It counts as one message.
_Avoid_: double, copy

**Session**:
A run of messages across all conversations with no gap between them longer than a set threshold.
_Avoid_: visit, burst, streak

**Character**:
One character as a reader sees it, so an emoji with a skin tone is one character.
_Avoid_: letter, code unit

## Time

**Viewing time zone**:
The time zone in which local hours and weekdays are shown. The person chooses it, and it defaults to their browser's.
_Avoid_: local time zone, home time zone

**Night**:
The hours from 18:00 to 06:00 in the viewing time zone, belonging to the evening they start on. So 01:00 on a Sunday is part of Saturday night.
_Avoid_: late night, evening, after hours (that is the product's name)

## What the platform says

**Grindr's guess**:
A value Grindr inferred about the person and put in the export, such as how often they reply. After Hours shows it but cannot check it.
_Avoid_: insights, stats, score

**Masking**:
Hiding phone numbers, email addresses and links inside message text before it is shown.
_Avoid_: redaction, censoring, anonymisation

## The product

**Explorer**:
The part of After Hours where a person freely looks through their own export.
_Avoid_: dashboard, analytics

**Skyline**:
The picture of the demo export on the landing page. Every week is a building as tall as its messages, and each lit window stands for night messages.
_Avoid_: city, cityscape, bar chart

**Window**:
One lit square on a building in the skyline. All buildings share one scale, so a window stands for the same number of night messages everywhere.
_Avoid_: light, dot, pixel

**Moon**:
The crescent over the busiest complete week in the skyline. A partial week never gets it.
_Avoid_: sun, badge, star (that is a conversation in the star field)

**Star field**:
A view of the Explorer where every conversation is drawn as one star. It is deferred until a prototype shows it is useful.
_Avoid_: Observatory, universe, sky, constellation

**Star**:
One conversation as drawn in the star field.
_Avoid_: dot, point, node

**Intro**:
The short guided sequence of a few slides that leads a first-time visitor into the Explorer.
_Avoid_: Wrapped, story, recap, onboarding

**Slice**:
A feature that can be built and released on its own, such as the location map.
_Avoid_: milestone, epic, phase
