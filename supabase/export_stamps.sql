-- Export the Passport stamps for certificates.
-- In Supabase: SQL Editor, paste this, press Run, then click "Export" and choose CSV.
select passport, stamp, created_at::date as date, room_code
from stamps
order by passport, created_at;
