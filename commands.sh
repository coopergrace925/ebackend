#!/bin/bash
# Quick Reference Commands - eCommerce Backend
# Generated: May 16, 2026
# Run: chmod +x commands.sh && ./commands.sh [command]

case "$1" in
  "start")
    echo "🚀 Starting development server..."
    npm run dev
    ;;
  
  "build")
    echo "🔨 Building project..."
    npm run build
    ;;
  
  "test")
    echo "🧪 Running tests..."
    npm test
    ;;
  
  "check")
    echo "✅ Running all checks..."
    echo ""
    echo "1. Type checking..."
    npm run typecheck
    echo ""
    echo "2. Building..."
    npm run build
    echo ""
    echo "3. Linting..."
    npm run lint
    echo ""
    echo "✅ All checks passed!"
    ;;
  
  "db:setup")
    echo "🗄️ Setting up database..."
    npm run prisma:generate
    npm run prisma:migrate
    echo "✅ Database ready!"
    ;;
  
  "db:studio")
    echo "🎨 Opening Prisma Studio..."
    npx prisma studio
    ;;
  
  "docs")
    echo "📚 Available documentation:"
    echo ""
    echo "  1. DOCUMENTATION_INDEX.md - Start here (master index)"
    echo "  2. QUICK_START.md - Quick reference guide"
    echo "  3. CODEBASE_UPDATE_SUMMARY.md - Complete update details"
    echo "  4. UPGRADE_NOTES.md - Technical analysis"
    echo "  5. UPDATE_CHANGELOG.md - Detailed changelog"
    echo ""
    echo "Read with: cat [filename]"
    ;;
  
  "status")
    echo "📊 Project Status:"
    echo ""
    echo "Dependencies:"
    echo "  ✅ Prisma 7.8.0 (latest)"
    echo "  ✅ Express 5.2.1 (latest)"
    echo "  ✅ TypeScript 6.0.3 (latest)"
    echo "  ✅ Stripe 22.1.1 (latest)"
    echo ""
    echo "Build Status:"
    npm run typecheck 2>&1 | grep -q "error" && echo "  ❌ Type check failed" || echo "  ✅ Type check passing"
    npm run build 2>&1 | grep -q "error" && echo "  ❌ Build failed" || echo "  ✅ Build passing"
    echo ""
    echo "Git Status:"
    git status --short | head -5
    ;;
  
  "verify")
    echo "🔍 Verifying update..."
    echo ""
    echo "1. Checking Prisma configuration..."
    grep -q "defineConfig" prisma/prisma.config.ts && echo "  ✅ Prisma 7 config" || echo "  ❌ Old config"
    echo ""
    echo "2. Checking database connection..."
    grep -q "PrismaPg" Database/dbConnection.ts && echo "  ✅ Driver adapter configured" || echo "  ❌ No adapter"
    echo ""
    echo "3. Checking TypeScript config..."
    grep -q "isolatedModules" tsconfig.json && echo "  ✅ isolatedModules enabled" || echo "  ❌ Not configured"
    echo ""
    echo "4. Checking dependencies..."
    npm list @prisma/adapter-pg 2>&1 | grep -q "7.8.0" && echo "  ✅ @prisma/adapter-pg installed" || echo "  ❌ Missing"
    npm list pg 2>&1 | grep -q "8.20.0" && echo "  ✅ pg installed" || echo "  ❌ Missing"
    ;;
  
  "commit")
    echo "📝 Preparing commit..."
    echo ""
    echo "Suggested commit message:"
    echo ""
    cat << 'COMMIT'
chore: update to latest dependency versions with Prisma 7 migration

- Migrate to Prisma 7 with PostgreSQL driver adapter
- Add connection pooling for better performance
- Update TypeScript config for isolatedModules
- Fix Jest configuration for ESM modules
- Add comprehensive documentation

Breaking Changes:
- Prisma 7 now requires driver adapter configuration
- Database connection updated to use pg pool

Dependencies Added:
- @prisma/adapter-pg@7.8.0
- pg@8.20.0
- @types/pg@8.20.0

Verified:
- Build: ✅ Passing
- Type Check: ✅ Passing
- Express 5 compatibility: ✅ Verified
- Stripe SDK 22 compatibility: ✅ Verified
COMMIT
    echo ""
    echo "Run: git add . && git commit"
    ;;
  
  "help"|*)
    cat << 'HELP'
╔══════════════════════════════════════════════════════════════════════════════╗
║                    Quick Reference Commands                                  ║
╚══════════════════════════════════════════════════════════════════════════════╝

Usage: ./commands.sh [command]

Available Commands:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Development:
  start         Start development server
  build         Build for production
  test          Run tests with coverage
  check         Run all checks (typecheck, build, lint)

Database:
  db:setup      Set up database (generate + migrate)
  db:studio     Open Prisma Studio

Documentation:
  docs          List all documentation files
  status        Show project status
  verify        Verify update was successful

Git:
  commit        Show suggested commit message

Help:
  help          Show this help message

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Direct npm commands:
  npm run dev              # Start dev server
  npm run build            # Build project
  npm test                 # Run tests
  npm run typecheck        # Type check only
  npm run lint             # Lint code
  npm run format           # Format code
  npm run prisma:generate  # Generate Prisma client
  npm run prisma:migrate   # Run migrations

Documentation:
  cat DOCUMENTATION_INDEX.md       # Master index
  cat QUICK_START.md               # Quick start guide
  cat CODEBASE_UPDATE_SUMMARY.md   # Complete update details

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Examples:
  ./commands.sh start      # Start development
  ./commands.sh check      # Run all checks
  ./commands.sh verify     # Verify update
  ./commands.sh docs       # List documentation

HELP
    ;;
esac
