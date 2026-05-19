# XStake Social Betting Platform

A Progressive Web App (PWA) that transforms Twitter/X arguments into structured wagers with escrow and neutral umpire arbitration.

## 🚀 Features

- **Progressive Web App (PWA)** - Installable, offline-capable, app-like experience
- **Secure Escrow System** - Funds safely held until bet resolution
- **Neutral Umpire Arbitration** - Trusted community members resolve disputes
- **Social Integration** - Share bet proposals and results on social media
- **Nigerian Payment Integration** - Paystack, Flutterwave, and Opay support
- **Real-time Updates** - Live bet status and notifications
- **Mobile-First Design** - Optimized for mobile devices and low-bandwidth connections

## 🛠 Tech Stack

- **Frontend**: Next.js 16+ with TypeScript 5+
- **Styling**: Tailwind CSS 4
- **Backend**: Supabase (PostgreSQL + Edge Functions)
- **PWA**: next-pwa with Workbox
- **Authentication**: Supabase Auth with Twitter/X OAuth
- **Payments**: Nigerian payment providers (Paystack, Flutterwave, Opay)
- **Real-time**: Supabase Realtime subscriptions

## 📋 Requirements Addressed

This implementation addresses the following key requirements:

- **Requirement 14.4**: Mobile Application Performance - Optimized for devices with minimum 2GB RAM and Android 8.0/iOS 12.0
- **Requirement 14.6**: 99.5% uptime during peak usage hours (6 PM - 11 PM WAT)

## 🏗 Project Structure

```
xstake-platform/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── layout.tsx         # Root layout with PWA metadata
│   │   ├── page.tsx           # Home page
│   │   └── offline/           # Offline fallback page
│   ├── lib/
│   │   ├── supabase/          # Supabase client configuration
│   │   ├── constants.ts       # Application constants
│   │   └── utils.ts           # Utility functions
│   ├── types/
│   │   ├── index.ts           # Core type definitions
│   │   └── next-pwa.d.ts      # PWA type declarations
│   └── middleware.ts          # Authentication middleware
├── public/
│   ├── manifest.json          # PWA manifest
│   ├── sw.js                  # Service worker
│   └── icons/                 # PWA icons (placeholder)
├── next.config.ts             # Next.js configuration with PWA
├── package.json               # Dependencies and scripts
└── .env.local.example         # Environment variables template
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- Twitter Developer account (for OAuth)
- Nigerian payment provider accounts (Paystack, Flutterwave, Opay)

### Installation

1. **Clone and install dependencies:**
   ```bash
   cd xstake-platform
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.local.example .env.local
   ```
   
   Fill in your environment variables:
   - Supabase URL and keys
   - Twitter OAuth credentials
   - Payment provider keys
   - SMS verification service keys

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

### Build and Deploy

```bash
# Type check
npm run type-check

# Build for production
npm run build

# Start production server
npm start
```

## 🔧 Configuration

### PWA Configuration

The PWA is configured with:
- **Offline Support**: Service worker with intelligent caching strategies
- **Install Prompts**: Native app-like installation experience
- **Background Sync**: Offline actions sync when connection is restored
- **Push Notifications**: Real-time bet updates and notifications

### Performance Optimizations

- **Image Optimization**: WebP/AVIF formats with Next.js Image component
- **Code Splitting**: Automatic route-based code splitting
- **Caching Strategies**: Intelligent service worker caching
- **Bundle Optimization**: Tree shaking and dead code elimination

### Security Features

- **Content Security Policy**: XSS protection headers
- **HTTPS Enforcement**: Secure connections required
- **Input Validation**: Comprehensive form validation
- **Authentication Middleware**: Route protection and session management

## 📱 PWA Features

### Offline Functionality

- View bet history and profile information
- Cache critical app data
- Background sync for offline actions
- Graceful degradation when offline

### Installation

Users can install the app on their devices:
- **Android**: "Add to Home Screen" prompt
- **iOS**: "Add to Home Screen" via Safari
- **Desktop**: Install prompt in supported browsers

### Performance Targets

- **Load Time**: < 2 seconds on 3G networks
- **First Contentful Paint**: < 1.5 seconds
- **Largest Contentful Paint**: < 2.5 seconds
- **Cumulative Layout Shift**: < 0.1

## 🔐 Environment Variables

Required environment variables (see `.env.local.example`):

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Twitter OAuth
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret

# Payment Providers
PAYSTACK_PUBLIC_KEY=your_paystack_public_key
FLUTTERWAVE_PUBLIC_KEY=your_flutterwave_public_key
OPAY_PUBLIC_KEY=your_opay_public_key

# SMS Verification
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=your_twilio_sid
```

## 🧪 Testing

```bash
# Run type checking
npm run type-check

# Run linting
npm run lint

# Build and test
npm run build
```

## 📦 Deployment

The application is optimized for deployment on:

- **Vercel** (recommended for Next.js)
- **Netlify**
- **Railway**
- **Self-hosted** with Node.js

### Deployment Checklist

- [ ] Set up production Supabase instance
- [ ] Configure production environment variables
- [ ] Set up payment provider production credentials
- [ ] Configure domain and SSL certificates
- [ ] Set up monitoring and analytics
- [ ] Test PWA installation on target devices

## 🔄 Next Steps

This foundational setup provides:

1. ✅ **PWA Infrastructure** - Complete PWA setup with offline support
2. ✅ **TypeScript Configuration** - Type-safe development environment
3. ✅ **Supabase Integration** - Backend infrastructure ready
4. ✅ **Service Worker** - Caching and offline functionality
5. ✅ **Project Structure** - Organized, scalable codebase

**Ready for next tasks:**
- Database schema implementation
- Authentication system
- Payment integration
- Betting engine development

## 📄 License

This project is part of the XStake Social Betting Platform implementation.

## 🤝 Contributing

This is a spec-driven implementation. Please refer to the requirements and design documents in `.kiro/specs/xstake-social-betting-platform/` for development guidelines.

---

**Built with ❤️ for the Nigerian betting community**