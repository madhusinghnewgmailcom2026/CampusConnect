# F19, F20, F22 and F23 Setup
## F19 Ticket templates
Run `campusconnect_f19_ticket_templates.sql`. Admins create templates in Management; students select one in the ticket form to prefill title, description and category.

## F20 FAQ auto-suggest
No SQL required. While a student types the issue title/description, related built-in Knowledge Base articles appear under the description.

## F22 Voice complaint
No SQL required. Use Hindi voice or English voice buttons. Browser Web Speech API support and microphone permission are required; transcript is appended to the description.

## F23 Location autocomplete
No SQL required beyond F2. Search building/floor/room in the location field; options filter as the student types.

## Tests
1. Admin creates a ticket template with a title, description and category.
2. Student selects it and confirms form fields prefill.
3. Type “wifi” or “library” in the description and confirm relevant FAQ suggestions appear.
4. Allow microphone access and test Hindi/English speech in a supported browser.
5. Search a building name in the location search and select a matching location.
