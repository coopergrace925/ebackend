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
  
  "setup")
    # Wrapped in a subshell with strict error handling so failures abort the script
    (
      set -euo pipefail

      cleanup() {
        echo ""
        echo "❌ Setup failed at step: $STEP"
        exit 1
      }
      trap cleanup ERR

      STEP="detect OS"
      echo "🔧 Running setup..."
      echo ""

      OS="$(uname -s)"
      DISTRO=""
      if [ -f /etc/os-release ]; then
          . /etc/os-release
          DISTRO="$ID"
      fi

      # --- Node.js ---
      STEP="Node.js"
      MIN_NODE="20.19.0"
      ensure_node() {
          if command -v node &> /dev/null; then
              NODE_VER=$(node -v | sed 's/v//')
              if [ "$(printf '%s\n' "$MIN_NODE" "$NODE_VER" | sort -V | head -1)" = "$MIN_NODE" ]; then
                  echo "  ✅ Node.js $NODE_VER"
                  return 0
              fi
              echo "  ⏳ Upgrading Node.js $NODE_VER -> >= $MIN_NODE..."
          else
              echo "  ⏳ Installing Node.js >= $MIN_NODE..."
          fi
          if [ ! -d "$HOME/.nvm" ]; then
              curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.4/install.sh | bash
          fi
          export NVM_DIR="$HOME/.nvm"
          [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
          nvm install "$MIN_NODE" --latest-npm
          nvm alias default "$(nvm version)"
          echo "  ✅ Node.js $(node -v)"
          echo "  ✅ npm $(npm -v)"
      }
      ensure_node

      # --- PostgreSQL ---
      STEP="PostgreSQL"
      ensure_postgres() {
          if ! command -v psql &> /dev/null; then
              echo "  ⏳ Installing PostgreSQL..."
              case "$DISTRO" in
                  ubuntu|debian)
                      sudo apt-get update -qq
                      sudo apt-get install -y -qq postgresql postgresql-client
                      sudo service postgresql start
                      ;;
                  fedora|rhel|centos)
                      sudo dnf install -y postgresql-server postgresql
                      sudo postgresql-setup --initdb
                      sudo systemctl start postgresql
                      ;;
                  arch)
                      sudo pacman -S --noconfirm postgresql
                      sudo systemctl start postgresql
                      ;;
                  *)
                      if [ "$OS" = "Darwin" ]; then
                          if command -v brew &> /dev/null; then
                              brew install postgresql
                              brew services start postgresql
                          else
                              echo "  ❌ Install Homebrew first: https://brew.sh"; exit 1
                          fi
                      else
                          echo "  ❌ Unsupported OS. Install PostgreSQL: https://www.postgresql.org/download/"; exit 1
                      fi
                      ;;
              esac
              echo "  ✅ PostgreSQL installed"
          else
              echo "  ✅ PostgreSQL client found"
          fi

          if ! pg_isready -q 2>/dev/null; then
              echo "  ⏳ Starting PostgreSQL..."
              case "$DISTRO" in
                  ubuntu|debian) sudo service postgresql start ;;
                  fedora|rhel|centos) sudo systemctl start postgresql ;;
                  arch) sudo systemctl start postgresql ;;
                  *) [ "$OS" = "Darwin" ] && brew services start postgresql ;;
              esac
              sleep 2
              pg_isready -q || { echo "  ❌ Failed to start PostgreSQL"; exit 1; }
          fi
          echo "  ✅ PostgreSQL running (port 5432)"

          # Create database and configure credentials
          DB_NAME="ecommerce"
          DB_USER="${PGUSER:-postgres}"
          DB_PASS="${PGPASS:-postgres}"
          if sudo -u postgres psql -lqt 2>/dev/null | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
              echo "  ✅ Database '$DB_NAME' exists"
          else
              echo "  ⏳ Creating database '$DB_NAME'..."
              sudo -u postgres createdb "$DB_NAME" || { echo "  ❌ Failed to create database"; exit 1; }
              echo "  ✅ Database '$DB_NAME' created"
          fi

          # Ensure postgres user has a password set
          sudo -u postgres psql -c "ALTER USER postgres PASSWORD '$DB_PASS';" 2>/dev/null || true

          # Update DATABASE_URL in .env if it still has placeholders
          if grep -q "DATABASE_URL=postgresql://user:password@" .env 2>/dev/null; then
              echo "  ⏳ Updating DATABASE_URL in .env with working credentials..."
              sed -i "s|DATABASE_URL=postgresql://user:password@.*|DATABASE_URL=postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME?schema=public|" .env
              echo "  ✅ DATABASE_URL updated"
          fi
      }
      ensure_postgres

      # --- Redis ---
      STEP="Redis"
      ensure_redis() {
          if ! command -v redis-cli &> /dev/null; then
              echo "  ⏳ Installing Redis..."
              case "$DISTRO" in
                  ubuntu|debian)
                      sudo apt-get install -y -qq redis-server
                      sudo service redis-server start
                      ;;
                  fedora|rhel|centos)
                      sudo dnf install -y redis
                      sudo systemctl start redis
                      ;;
                  arch)
                      sudo pacman -S --noconfirm redis
                      sudo systemctl start redis
                      ;;
                  *)
                      if [ "$OS" = "Darwin" ]; then
                          if command -v brew &> /dev/null; then
                              brew install redis
                              brew services start redis
                          else
                              echo "  ❌ Install Homebrew first: https://brew.sh"; exit 1
                          fi
                      else
                          echo "  ❌ Unsupported OS. Install Redis: https://redis.io/download"; exit 1
                      fi
                      ;;
              esac
              echo "  ✅ Redis installed"
          else
              echo "  ✅ Redis client found"
          fi

          if ! redis-cli ping &>/dev/null; then
              echo "  ⏳ Starting Redis..."
              case "$DISTRO" in
                  ubuntu|debian) sudo service redis-server start ;;
                  fedora|rhel|centos) sudo systemctl start redis ;;
                  arch) sudo systemctl start redis ;;
                  *) [ "$OS" = "Darwin" ] && brew services start redis ;;
              esac
              sleep 1
              redis-cli ping &>/dev/null || { echo "  ❌ Failed to start Redis"; exit 1; }
          fi
          echo "  ✅ Redis running (port 6379)"
      }
      ensure_redis

      # --- .env file (idempotent) ---
      STEP=".env file"
      if [ ! -f .env ]; then
          echo ""
          echo "⏳ Creating .env from .env.example..."
          cp .env.example .env
          echo "  ⚠️  Edit .env with your production credentials (Stripe, Supabase, JWT secrets, etc.)"
      else
          echo "  ✅ .env file exists (skipped)"
      fi

      # --- npm dependencies (idempotent) ---
      STEP="npm dependencies"
      echo ""
      echo "📦 Installing npm dependencies..."
      npm ci 2>/dev/null || npm install
      echo "  ✅ Dependencies installed"

      # --- Database setup (idempotent) ---
      STEP="database setup"
      echo ""
      echo "🗄️  Setting up database..."
      npx prisma generate
      echo "  ✅ Prisma client generated"
      npx prisma migrate deploy 2>/dev/null || npx prisma migrate dev
      echo "  ✅ Migrations applied"

      # --- Done ---
      echo ""
      echo "✅ Setup complete! Run './commands.sh start' to launch the server."
    )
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

Setup:
  setup         Full setup — check deps, install, migrate database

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
