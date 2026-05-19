#!/usr/bin/env node

/**
 * PWA Icon Generator Script
 * 
 * This script generates placeholder PWA icons for the XStake platform.
 * In production, replace these with professionally designed icons.
 * 
 * Usage: node scripts/generate-pwa-icons.js
 */

const fs = require('fs');
const path = require('path');

// Icon sizes needed for PWA
const ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];
const SHORTCUT_SIZE = 96;
const APPLE_TOUCH_ICON_SIZE = 180;

// Brand colors
const PRIMARY_COLOR = '#1DA1F2'; // Twitter Blue
const BACKGROUND_COLOR = '#FFFFFF';
const TEXT_COLOR = '#FFFFFF';

/**
 * Generate SVG icon with XStake branding
 */
function generateSVGIcon(size, text = 'X') {
  const fontSize = Math.floor(size * 0.6);
  const strokeWidth = Math.max(2, Math.floor(size * 0.05));
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <!-- Background -->
  <rect width="${size}" height="${size}" fill="${PRIMARY_COLOR}" rx="${size * 0.15}"/>
  
  <!-- Icon content -->
  <text 
    x="50%" 
    y="50%" 
    font-family="Arial, sans-serif" 
    font-size="${fontSize}" 
    font-weight="bold" 
    fill="${TEXT_COLOR}" 
    text-anchor="middle" 
    dominant-baseline="central"
  >${text}</text>
  
  <!-- Border for better visibility -->
  <rect 
    width="${size}" 
    height="${size}" 
    fill="none" 
    stroke="rgba(0,0,0,0.1)" 
    stroke-width="${strokeWidth}" 
    rx="${size * 0.15}"
  />
</svg>`;
}

/**
 * Generate shortcut icon with specific symbol
 */
function generateShortcutIcon(size, symbol, label) {
  const fontSize = Math.floor(size * 0.5);
  const labelFontSize = Math.floor(size * 0.15);
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <!-- Background -->
  <rect width="${size}" height="${size}" fill="${PRIMARY_COLOR}" rx="${size * 0.2}"/>
  
  <!-- Symbol -->
  <text 
    x="50%" 
    y="45%" 
    font-family="Arial, sans-serif" 
    font-size="${fontSize}" 
    font-weight="bold" 
    fill="${TEXT_COLOR}" 
    text-anchor="middle" 
    dominant-baseline="central"
  >${symbol}</text>
  
  <!-- Label -->
  <text 
    x="50%" 
    y="85%" 
    font-family="Arial, sans-serif" 
    font-size="${labelFontSize}" 
    fill="${TEXT_COLOR}" 
    text-anchor="middle" 
    dominant-baseline="central"
  >${label}</text>
</svg>`;
}

/**
 * Generate favicon ICO (simplified - just create a small PNG)
 */
function generateFavicon() {
  return generateSVGIcon(32, 'X');
}

/**
 * Main execution
 */
function main() {
  const iconsDir = path.join(__dirname, '..', 'public', 'icons');
  const publicDir = path.join(__dirname, '..', 'public');
  
  // Ensure icons directory exists
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }
  
  console.log('🎨 Generating PWA icons...\n');
  
  // Generate main app icons
  ICON_SIZES.forEach(size => {
    const filename = `icon-${size}x${size}.png.svg`;
    const filepath = path.join(iconsDir, filename);
    const svg = generateSVGIcon(size, 'X');
    fs.writeFileSync(filepath, svg);
    console.log(`✓ Generated ${filename}`);
  });
  
  // Generate shortcut icons
  const shortcuts = [
    { symbol: '+', label: 'Create', filename: 'shortcut-create.png.svg' },
    { symbol: '₦', label: 'Bets', filename: 'shortcut-bets.png.svg' },
    { symbol: '💰', label: 'Wallet', filename: 'shortcut-wallet.png.svg' },
  ];
  
  shortcuts.forEach(({ symbol, label, filename }) => {
    const filepath = path.join(iconsDir, filename);
    const svg = generateShortcutIcon(SHORTCUT_SIZE, symbol, label);
    fs.writeFileSync(filepath, svg);
    console.log(`✓ Generated ${filename}`);
  });
  
  // Generate Apple Touch Icon
  const appleTouchIcon = generateSVGIcon(APPLE_TOUCH_ICON_SIZE, 'X');
  fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.svg'), appleTouchIcon);
  console.log(`✓ Generated apple-touch-icon.svg`);
  
  // Generate main icon.svg
  const mainIcon = generateSVGIcon(512, 'X');
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), mainIcon);
  console.log(`✓ Generated icon.svg`);
  
  // Generate favicon
  const favicon = generateFavicon();
  fs.writeFileSync(path.join(publicDir, 'favicon.svg'), favicon);
  console.log(`✓ Generated favicon.svg`);
  
  console.log('\n✅ PWA icons generated successfully!');
  console.log('\n📝 Note: These are placeholder SVG icons.');
  console.log('   For production, replace with professionally designed PNG icons.');
  console.log('   You can use tools like:');
  console.log('   - https://realfavicongenerator.net/');
  console.log('   - https://www.pwabuilder.com/imageGenerator');
  console.log('   - Adobe Illustrator/Photoshop with export scripts\n');
}

// Run the script
main();
