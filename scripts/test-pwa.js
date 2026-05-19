#!/usr/bin/env node

/**
 * Simple script to test PWA functionality
 * Run with: node scripts/test-pwa.js
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Testing PWA Configuration...\n');

// Check if manifest.json exists and is valid
const manifestPath = path.join(__dirname, '../public/manifest.json');
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    console.log('✅ PWA Manifest found and valid');
    console.log(`   - Name: ${manifest.name}`);
    console.log(`   - Short Name: ${manifest.short_name}`);
    console.log(`   - Theme Color: ${manifest.theme_color}`);
    console.log(`   - Icons: ${manifest.icons.length} defined`);
  } catch (error) {
    console.log('❌ PWA Manifest is invalid JSON');
  }
} else {
  console.log('❌ PWA Manifest not found');
}

// Check if service worker exists
const swPath = path.join(__dirname, '../public/sw.js');
if (fs.existsSync(swPath)) {
  console.log('✅ Service Worker found');
} else {
  console.log('❌ Service Worker not found');
}

// Check Next.js config for PWA
const configPath = path.join(__dirname, '../next.config.ts');
if (fs.existsSync(configPath)) {
  const config = fs.readFileSync(configPath, 'utf8');
  if (config.includes('withPWA')) {
    console.log('✅ Next.js PWA configuration found');
  } else {
    console.log('❌ Next.js PWA configuration missing');
  }
} else {
  console.log('❌ Next.js config not found');
}

// Check for required directories
const requiredDirs = [
  'src/lib/supabase',
  'src/types',
  'public/icons'
];

requiredDirs.forEach(dir => {
  const dirPath = path.join(__dirname, '..', dir);
  if (fs.existsSync(dirPath)) {
    console.log(`✅ Directory exists: ${dir}`);
  } else {
    console.log(`❌ Directory missing: ${dir}`);
  }
});

// Check for key files
const requiredFiles = [
  'src/lib/constants.ts',
  'src/lib/utils.ts',
  'src/types/index.ts',
  'src/middleware.ts',
  '.env.local.example'
];

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ File exists: ${file}`);
  } else {
    console.log(`❌ File missing: ${file}`);
  }
});

console.log('\n🎉 PWA Infrastructure Test Complete!');
console.log('\n📝 Next Steps:');
console.log('1. Copy .env.local.example to .env.local and fill in your credentials');
console.log('2. Add PWA icons to public/icons/ directory');
console.log('3. Set up your Supabase project');
console.log('4. Configure Twitter OAuth credentials');
console.log('5. Run npm run dev to start development');

console.log('\n🔗 Useful Commands:');
console.log('- npm run dev          # Start development server');
console.log('- npm run build        # Build for production');
console.log('- npm run type-check   # Check TypeScript types');
console.log('- npm run lint         # Run ESLint');