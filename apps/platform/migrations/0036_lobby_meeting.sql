-- A reusable room link can host multiple distinct LiveKit meetings.
alter table lobby_requests add column meeting_sid text;
