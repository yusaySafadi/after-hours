# No metrics that need the other person's messages

A Grindr export contains only the messages the person sent: in the server part every `sender` field is empty and conversations carry no link to the other person. We therefore don't calculate reply rate, response time, who started a conversation, ghosting or anything per person, and we don't approximate them either. Grindr's own estimates are shown as Grindr's guess, labelled as such. For the same reason a first message is never called an "opener".

## Consequences

Grindr's dictionary for the on-device part of an export describes conversations whose `title` is the other person's display name, and group chats. If such data appears, the importer drops the names, as it does any field that is not on the allowlist (ADR 0003), and phone and server conversations are not merged in v1. Showing names would be a separate, explicit opt-in decision. Profile notes, which pair another person's display name with the person's own note about them, are dropped for the same reason.
