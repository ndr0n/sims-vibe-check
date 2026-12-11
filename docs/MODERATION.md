# Moderation guide

Both stores require apps with user-generated content to act on reports of abuse, and Apple expects a response within 24 hours. In this app the only things people can write are their **username** and **display name**, so moderation is small, but it is still your job as the publisher.

There is no moderation screen in the app. You work in the Supabase dashboard, where you have full access to the data.

## Every day

Open your project in the Supabase dashboard, go to **SQL Editor**, and run:

```sql
select created_at, reason, details,
       reported_username, reported_display_name, reported_id, reporter_id, id
from public.reports
where resolved_at is null
order by created_at;
```

No rows means nothing to do. Set a daily reminder for this, or ask to be notified: **Database → Webhooks** can call a service that emails or messages you whenever a row is added to `public.reports`.

Also read the support mailbox shown in the app, because people can report problems there too.

`reported_username` and `reported_display_name` are the names as they were when the report was made, so you can still see them if the person has changed or deleted their account since. `reported_id` and `reporter_id` are empty when that account has been deleted.

## Handling a report

Decide which of these fits, do it, then mark the report as handled (last step).

### The name is offensive

Replace it. The person's friends see the change immediately.

```sql
update public.profiles
set display_name = 'Friend',
    username = 'user_' || substr(replace(id::text, '-', ''), 1, 10)
where id = 'PASTE-reported_id-HERE';
```

Then stop the word being used again. Terms must be lower case and at least two characters:

```sql
insert into private.banned_terms (term, match_exact)
values ('theword', false)        -- false: blocked anywhere inside a name
on conflict (term) do nothing;   -- true: blocked only as the whole name
```

The filter applies to names chosen from now on. To find existing names that contain the word:

```sql
select id, username, display_name
from public.profiles
where username like '%theword%' or lower(display_name) like '%theword%';
```

### Harassment, impersonation or spam

Look at what the person has been doing:

```sql
-- How many reports, and from how many different people?
select count(*) as reports, count(distinct reporter_id) as reporters
from public.reports
where reported_id = 'PASTE-reported_id-HERE';

-- Friend requests they have waiting (many at once suggests spam)
select count(*) from public.friend_requests where from_user = 'PASTE-reported_id-HERE';
```

Then, in **Authentication → Users**, find the account by its ID and use the menu on that row:

- **Ban user** keeps the account but stops it signing in. Use this for repeat or serious abuse: a deleted account can simply sign up again with the same Apple or Google login, a banned one cannot.
- **Delete user** removes the account and everything belonging to it.

A ban stops new sign-ins straight away, but a phone that is already signed in keeps working until its session runs out (up to an hour). To cut a banned person off from other people's data at once, also remove their profile:

```sql
delete from public.profiles where id = 'PASTE-reported_id-HERE';
```

This deletes their needs, friendships, requests and blocks along with it.

### Nothing wrong

Some reports are mistakes or grudges. It is fine to take no action.

### Mark the report as handled

```sql
update public.reports
set resolved_at = now(),
    resolution = 'renamed'     -- or: 'banned', 'deleted', 'no action'
where id = 'PASTE-report-id-HERE';
```

## What users can already do for themselves

- **Block** (on a friend's screen, on a friend request, and on anyone found by username, code or invite link): removes the friendship both ways, hides the blocker from the blocked person's searches, and stops requests. The blocked person is not told.
- **Remove friend:** stops sharing in both directions immediately.
- **Report** (in the same places as Block): adds a row to `public.reports`, and by default blocks the person too (the reporter can untick that); each person can send at most 20 reports a day.
- Nobody can be browsed or discovered. People are found only by their exact username, friend code, or invite link, and both sides must accept before any needs are shared.

## Limits already enforced by the database

| Limit | Value |
|---|---|
| Friends per person | 100 |
| Friend requests one person can have sent and still unanswered | 50 |
| Reports per person per day | 20 |
| Username | 3–20 characters: lower-case letters, digits, underscore |
| Display name | 1–30 characters |
| Avatar | One emoji from a fixed list, plus a colour; no uploads |

## Requests from users about their data

- **"Delete my account"** by email (people who cannot use the app): find them in **Authentication → Users** by email and choose **Delete user**. Reply to confirm. Your privacy policy promises this within 30 days.
- **"Send me my data":** export their rows from `profiles`, `needs`, `friendships`, `friend_requests` and `blocks` (filter by their user ID) and send them.
- **Old reports:** your privacy policy says reports are kept for up to a year. Once a month or so:

  ```sql
  delete from public.reports where created_at < now() - interval '1 year';
  ```

## If something serious comes up

Threats of violence, anything involving the safety of a child, or a request from the police are beyond this guide. Do not delete the evidence; ban the account, keep the report, and get advice (in many countries there are legal duties to report child-safety material to the authorities).
