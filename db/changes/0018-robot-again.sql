-- Automatic replies are quiet for a day after a person answered. From this moment on they may speak in this talk again.
alter table chats add column robot_from timestamptz;
