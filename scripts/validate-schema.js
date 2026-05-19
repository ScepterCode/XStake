#!/usr/bin/env node

/**
 * Database Schema Validation Script
 * 
 * This script validates the database schema implementation by checking:
 * 1. All required tables exist
 * 2. All required indexes are created
 * 3. All RLS policies are in place
 * 4. All triggers and functions are defined
 */

const fs = require('fs');
const path = require('path');

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function readMigrationFiles() {
  const migrationsDir = path.join(__dirname, '..', 'supabase', 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();
  
  return files.map(file => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    return { file, content };
  });
}

function extractStatements(migrations) {
  const statements = {
    tables: [],
    indexes: [],
    policies: [],
    triggers: [],
    functions: [],
    views: [],
    constraints: []
  };

  migrations.forEach(({ file, content }) => {
    // Extract CREATE TABLE statements
    const tableMatches = content.match(/CREATE TABLE\s+(\w+)/gi);
    if (tableMatches) {
      statements.tables.push(...tableMatches.map(m => m.replace(/CREATE TABLE\s+/i, '')));
    }

    // Extract CREATE INDEX statements
    const indexMatches = content.match(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?(\w+)/gi);
    if (indexMatches) {
      statements.indexes.push(...indexMatches.map(m => 
        m.replace(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?/i, '')
      ));
    }

    // Extract CREATE POLICY statements
    const policyMatches = content.match(/CREATE POLICY\s+"([^"]+)"/gi);
    if (policyMatches) {
      statements.policies.push(...policyMatches.map(m => 
        m.replace(/CREATE POLICY\s+"/i, '').replace(/"$/, '')
      ));
    }

    // Extract CREATE TRIGGER statements
    const triggerMatches = content.match(/CREATE TRIGGER\s+(\w+)/gi);
    if (triggerMatches) {
      statements.triggers.push(...triggerMatches.map(m => 
        m.replace(/CREATE TRIGGER\s+/i, '')
      ));
    }

    // Extract CREATE FUNCTION statements
    const functionMatches = content.match(/CREATE\s+(?:OR REPLACE\s+)?FUNCTION\s+(\w+)/gi);
    if (functionMatches) {
      statements.functions.push(...functionMatches.map(m => 
        m.replace(/CREATE\s+(?:OR REPLACE\s+)?FUNCTION\s+/i, '').replace(/\(.*$/, '')
      ));
    }

    // Extract CREATE VIEW statements
    const viewMatches = [...content.matchAll(/CREATE\s+(?:OR\s+)?REPLACE\s+VIEW\s+(\w+)/gi)];
    if (viewMatches.length > 0) {
      statements.views.push(...viewMatches.map(m => m[1]));
    }

    // Extract ALTER TABLE ADD CONSTRAINT statements
    const constraintMatches = content.match(/ADD CONSTRAINT\s+(\w+)/gi);
    if (constraintMatches) {
      statements.constraints.push(...constraintMatches.map(m => 
        m.replace(/ADD CONSTRAINT\s+/i, '')
      ));
    }
  });

  return statements;
}

function validateRequirements(statements, migrations) {
  const results = {
    passed: [],
    failed: []
  };

  // Required tables from design document
  const requiredTables = [
    'users',
    'bets',
    'bet_umpires',
    'transactions',
    'reputation_events',
    'bet_evidence',
    'notifications'
  ];

  log('\n📋 Validating Required Tables...', 'cyan');
  requiredTables.forEach(table => {
    if (statements.tables.includes(table)) {
      log(`  ✓ ${table}`, 'green');
      results.passed.push(`Table: ${table}`);
    } else {
      log(`  ✗ ${table} - MISSING`, 'red');
      results.failed.push(`Table: ${table}`);
    }
  });

  // Check for performance indexes
  log('\n🚀 Validating Performance Indexes...', 'cyan');
  const criticalIndexes = [
    'idx_users_twitter_id',
    'idx_users_phone_number',
    'idx_bets_status',
    'idx_bets_creator',
    'idx_transactions_user',
    'idx_bet_umpires_bet',
    'idx_bet_umpires_umpire'
  ];

  criticalIndexes.forEach(index => {
    if (statements.indexes.includes(index)) {
      log(`  ✓ ${index}`, 'green');
      results.passed.push(`Index: ${index}`);
    } else {
      log(`  ✗ ${index} - MISSING`, 'red');
      results.failed.push(`Index: ${index}`);
    }
  });

  // Check for RLS policies
  log('\n🔒 Validating Row Level Security Policies...', 'cyan');
  if (statements.policies.length > 0) {
    log(`  ✓ Found ${statements.policies.length} RLS policies`, 'green');
    results.passed.push(`RLS Policies: ${statements.policies.length}`);
  } else {
    log(`  ✗ No RLS policies found`, 'red');
    results.failed.push('RLS Policies');
  }

  // Check for triggers
  log('\n⚡ Validating Triggers...', 'cyan');
  const requiredTriggers = [
    'update_users_updated_at',
    'update_wallet_on_transaction_complete',
    'validate_bet_acceptance_trigger'
  ];

  requiredTriggers.forEach(trigger => {
    if (statements.triggers.includes(trigger)) {
      log(`  ✓ ${trigger}`, 'green');
      results.passed.push(`Trigger: ${trigger}`);
    } else {
      log(`  ✗ ${trigger} - MISSING`, 'red');
      results.failed.push(`Trigger: ${trigger}`);
    }
  });

  // Check for functions
  log('\n🔧 Validating Functions...', 'cyan');
  const requiredFunctions = [
    'update_updated_at_column',
    'update_wallet_balance',
    'calculate_reputation_score',
    'validate_bet_acceptance'
  ];

  requiredFunctions.forEach(func => {
    if (statements.functions.includes(func)) {
      log(`  ✓ ${func}`, 'green');
      results.passed.push(`Function: ${func}`);
    } else {
      log(`  ✗ ${func} - MISSING`, 'red');
      results.failed.push(`Function: ${func}`);
    }
  });

  // Check for views
  log('\n👁️  Validating Views...', 'cyan');
  const requiredViews = [
    'active_bets_summary',
    'umpire_performance',
    'user_transaction_summary'
  ];

  requiredViews.forEach(view => {
    // Check if view name appears in any migration file
    const found = migrations.some(({ content }) => content.includes(view));
    if (found) {
      log(`  ✓ ${view}`, 'green');
      results.passed.push(`View: ${view}`);
    } else {
      log(`  ✗ ${view} - MISSING`, 'red');
      results.failed.push(`View: ${view}`);
    }
  });

  return results;
}

function generateReport(statements, results) {
  log('\n' + '='.repeat(60), 'blue');
  log('DATABASE SCHEMA VALIDATION REPORT', 'blue');
  log('='.repeat(60), 'blue');

  log('\n📊 Summary:', 'cyan');
  log(`  Tables: ${statements.tables.length}`, 'yellow');
  log(`  Indexes: ${statements.indexes.length}`, 'yellow');
  log(`  RLS Policies: ${statements.policies.length}`, 'yellow');
  log(`  Triggers: ${statements.triggers.length}`, 'yellow');
  log(`  Functions: ${statements.functions.length}`, 'yellow');
  log(`  Views: ${statements.views.length}`, 'yellow');
  log(`  Constraints: ${statements.constraints.length}`, 'yellow');

  log('\n✅ Validation Results:', 'cyan');
  log(`  Passed: ${results.passed.length}`, 'green');
  log(`  Failed: ${results.failed.length}`, results.failed.length > 0 ? 'red' : 'green');

  if (results.failed.length > 0) {
    log('\n❌ Failed Checks:', 'red');
    results.failed.forEach(item => log(`  - ${item}`, 'red'));
  }

  log('\n' + '='.repeat(60), 'blue');
  
  if (results.failed.length === 0) {
    log('✅ ALL VALIDATIONS PASSED!', 'green');
    log('The database schema implementation is complete.', 'green');
    return 0;
  } else {
    log('❌ SOME VALIDATIONS FAILED', 'red');
    log('Please review the failed checks above.', 'red');
    return 1;
  }
}

// Main execution
try {
  log('\n🔍 Starting Database Schema Validation...', 'cyan');
  
  const migrations = readMigrationFiles();
  log(`\n📁 Found ${migrations.length} migration files`, 'yellow');
  migrations.forEach(({ file }) => log(`  - ${file}`, 'yellow'));

  const statements = extractStatements(migrations);
  const results = validateRequirements(statements, migrations);
  const exitCode = generateReport(statements, results);

  process.exit(exitCode);
} catch (error) {
  log(`\n❌ Error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
}
