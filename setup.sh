#!/bin/bash

echo "🎤📚 Voice RAG Assistant Setup Script"
echo "===================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js found: $(node --version)"

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    echo "Please upgrade Node.js from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version is compatible"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env.local if it doesn't exist
if [ ! -f .env.local ]; then
    echo "🔑 Creating .env.local file..."
    cat > .env.local << EOF
# Google Gemini API Configuration
# Get your API key from: https://aistudio.google.com/app/apikey

GEMINI_API_KEY=your_actual_api_key_here

# Instructions:
# 1. Replace 'your_actual_api_key_here' with your real API key
# 2. Restart the development server
# 3. Or set the key in browser localStorage for development
EOF
    echo "✅ Created .env.local file"
    echo "⚠️  Please edit .env.local and add your Google Gemini API key"
    echo "   Get your key from: https://aistudio.google.com/app/apikey"
else
    echo "✅ .env.local already exists"
fi

# Create .gitignore if it doesn't exist
if [ ! -f .gitignore ]; then
    echo "📝 Creating .gitignore file..."
    cat > .gitignore << EOF
# Dependencies
node_modules/

# Environment variables
.env
.env.local
.env.production

# Build output
dist/
build/

# Logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Runtime data
pids
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/

# nyc test coverage
.nyc_output

# Dependency directories
jspm_packages/

# Optional npm cache directory
.npm

# Optional REPL history
.node_repl_history

# Output of 'npm pack'
*.tgz

# Yarn Integrity file
.yarn-integrity

# dotenv environment variables file
.env

# IDE files
.vscode/
.idea/
*.swp
*.swo

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db
EOF
    echo "✅ Created .gitignore file"
else
    echo "✅ .gitignore already exists"
fi

echo ""
echo "🚀 Setup complete! Next steps:"
echo "1. Edit .env.local and add your Gemini API key"
echo "2. Or set the key in browser localStorage:"
echo "   localStorage.setItem('GEMINI_API_KEY', 'your_key_here')"
echo "3. Run: npm run dev"
echo "4. Open: https://localhost:5173"
echo "5. Allow microphone access when prompted"
echo "6. Upload some documents and start asking questions!"
echo ""
echo "📚 Happy document Q&A with Voice RAG Assistant!" 