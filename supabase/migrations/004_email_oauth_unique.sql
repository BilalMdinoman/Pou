create unique index if not exists email_oauth_credentials_account_id_idx
  on email_oauth_credentials (email_account_id);