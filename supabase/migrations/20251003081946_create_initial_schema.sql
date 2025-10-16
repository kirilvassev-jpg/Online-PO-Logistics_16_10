/*
  # Create Initial Schema for Order Application

  ## Overview
  Creates the database structure for a full-stack order management application with user authentication,
  company profiles, and product catalog.

  ## New Tables
  
  ### 1. `profiles`
  User profile information for clients/companies
  - `id` (uuid, primary key) - Links to auth.users
  - `company_name` (text) - Name of the company
  - `contact_name` (text) - Name of contact person
  - `phone` (text) - Contact phone number
  - `email` (text) - Contact email (synced with auth)
  - `created_at` (timestamptz) - Record creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `products`
  Product catalog for ordering
  - `id` (uuid, primary key) - Unique product identifier
  - `code` (text, unique) - Product code/SKU
  - `name` (text) - Product name
  - `price` (numeric) - Product price
  - `unit` (text) - Unit of measure (kg, бр., л., etc.)
  - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Enable RLS on all tables
  - Profiles: Users can read all profiles but only update their own
  - Products: All authenticated users can read products, only admins can modify

  ## Important Notes
  1. Profiles are automatically created when users sign up
  2. Product prices use numeric type for precision
  3. All timestamps default to current time
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  price numeric(10, 2) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'бр.',
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Products policies
CREATE POLICY "Authenticated users can view products"
  ON products FOR SELECT
  TO authenticated
  USING (true);

-- Create function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, company_name, contact_name)
  VALUES (
    new.id,
    new.email,
    '',
    COALESCE(new.raw_user_meta_data->>'full_name', '')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);