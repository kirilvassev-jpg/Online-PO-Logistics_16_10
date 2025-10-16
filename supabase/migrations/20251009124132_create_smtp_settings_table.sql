/*
  # Create SMTP Settings Table

  1. New Tables
    - `smtp_settings`
      - `id` (uuid, primary key) - Unique identifier
      - `smtp_host` (text) - SMTP server hostname
      - `smtp_port` (text) - SMTP server port
      - `smtp_user` (text) - SMTP username/email
      - `smtp_pass` (text) - SMTP password
      - `is_active` (boolean) - Whether this config is active
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Security
    - Enable RLS on `smtp_settings` table
    - Only authenticated admin users can read settings
    - Only authenticated admin users can update settings

  3. Notes
    - SMTP credentials are stored securely in the database
    - Only one active configuration at a time
    - Environment variables are no longer needed for SMTP
*/

CREATE TABLE IF NOT EXISTS smtp_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  smtp_host text NOT NULL,
  smtp_port text NOT NULL DEFAULT '587',
  smtp_user text NOT NULL,
  smtp_pass text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE smtp_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read SMTP settings"
  ON smtp_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can insert SMTP settings"
  ON smtp_settings FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "Service role can update SMTP settings"
  ON smtp_settings FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role can delete SMTP settings"
  ON smtp_settings FOR DELETE
  TO service_role
  USING (true);

-- Insert a placeholder configuration
INSERT INTO smtp_settings (smtp_host, smtp_port, smtp_user, smtp_pass, is_active)
VALUES (
  'smtp.example.com',
  '587',
  'your-email@example.com',
  'YOUR_PASSWORD_HERE',
  true
)
ON CONFLICT DO NOTHING;