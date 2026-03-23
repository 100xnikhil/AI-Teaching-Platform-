const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function setup() {
  const defaultClient = new Client({
    user: process.env.DB_USER || process.env.USER,
    host: process.env.DB_HOST || 'localhost',
    database: 'postgres',
    password: process.env.DB_PASSWORD || '',
    port: process.env.DB_PORT || 5432,
});

  try {
    console.log('Connecting to default postgres database...');
    await defaultClient.connect();
    const res = await defaultClient.query("SELECT 1 FROM pg_database WHERE datname='ai_teaching_db'");
    if (res.rowCount === 0) {
      console.log('Creating database ai_teaching_db...');
      await defaultClient.query('CREATE DATABASE ai_teaching_db');
    } else {
      console.log('Database ai_teaching_db already exists.');
    }
  } catch (err) {
    console.error('Error creating database. Please ensure PostgreSQL is running with the default postgres user / no password on port 5432.', err);
  } finally {
    await defaultClient.end();
  }

  const appClient = new Client({
    user: process.env.DB_USER || process.env.USER,
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'ai_teaching_db',
    password: process.env.DB_PASSWORD || '',
    port: process.env.DB_PORT || 5432,
  });

  try {
    console.log('Connecting to ai_teaching_db...');
    await appClient.connect();
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    console.log('Running schema.sql...');
    await appClient.query(schemaSql);
    console.log('Schema execution completed successfully!');
  } catch (err) {
    console.error('Error running schema:', err);
  } finally {
    await appClient.end();
  }
}

setup();
