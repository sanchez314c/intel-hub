#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ── Source API Keys ──
if [ -f "$HOME/.api-keys" ]; then
	set -a
	source "$HOME/.api-keys" 2>/dev/null || true
	set +a
elif [ -f "$HOME/.bashrc" ]; then
	source "$HOME/.bashrc" 2>/dev/null || true
fi

# ── Override from .env ──
if [ -f ".env" ]; then
	set -a
	source .env 2>/dev/null || true
	set +a
fi

# ── Port Configuration ──
INTEL_PORT=${WEB_PORT:-47391}

# ── Colors ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m'

print_header() {
	echo -e "${CYAN}"
	echo "  ██╗███╗   ██╗████████╗███████╗██╗         ██╗  ██╗██╗   ██╗██████╗ "
	echo "  ██║████╗  ██║╚══██╔══╝██╔════╝██║         ██║  ██║██║   ██║██╔══██╗"
	echo "  ██║██╔██╗ ██║   ██║   █████╗  ██║         ███████║██║   ██║██████╔╝"
	echo "  ██║██║╚██╗██║   ██║   ██╔══╝  ██║         ██╔══██║██║   ██║██╔══██╗"
	echo "  ██║██║ ╚████║   ██║   ███████╗███████╗    ██║  ██║╚██████╔╝██████╔╝"
	echo "  ╚═╝╚═╝  ╚═══╝   ╚═╝   ╚══════╝╚══════╝    ╚═╝  ╚═╝ ╚═════╝ ╚═════╝"
	echo -e "${NC}"
	echo -e "${GREEN}  Systematic Intelligence Gathering Toolset${NC}"
	echo ""
}

kill_stale_processes() {
	echo -e "${BLUE}[CLEANUP]${NC} Checking for stale processes..."
	local killed=0

	# Kill by port
	local port_pids
	port_pids=$(lsof -ti ":${INTEL_PORT}" 2>/dev/null || true)
	if [ -n "$port_pids" ]; then
		for pid in $port_pids; do
			local pname
			pname=$(ps -p "$pid" -o comm= 2>/dev/null || echo "unknown")
			echo -e "  ${YELLOW}[KILL]${NC} PID $pid ($pname) on port ${INTEL_PORT}"
			kill -9 "$pid" 2>/dev/null || true
			killed=$((killed + 1))
		done
	fi

	# Kill by process name
	local tsx_pids
	tsx_pids=$(pgrep -f "tsx.*intel-hub/src/index" 2>/dev/null || true)
	if [ -n "$tsx_pids" ]; then
		for pid in $tsx_pids; do
			echo -e "  ${YELLOW}[KILL]${NC} PID $pid — tsx intel-hub process"
			kill -9 "$pid" 2>/dev/null || true
			killed=$((killed + 1))
		done
	fi

	if [ "$killed" -gt 0 ]; then
		sleep 1
		echo -e "  ${GREEN}[OK]${NC} Killed $killed stale processes."
	else
		echo -e "  ${GREEN}[OK]${NC} No stale processes. Port ${INTEL_PORT} is free."
	fi
	echo ""
}

check_dependencies() {
	echo -e "${BLUE}[CHECK]${NC} Verifying dependencies..."

	if ! command -v node &>/dev/null; then
		echo -e "${RED}[ERROR]${NC} Node.js not found. Install Node.js 20+."
		exit 1
	fi
	echo -e "  ${GREEN}[OK]${NC} Node.js $(node --version)"

	if [ ! -d "node_modules" ]; then
		echo -e "  ${YELLOW}[SETUP]${NC} Installing dependencies..."
		npm install
	fi

	# Check SearXNG
	if curl -s "http://localhost:36694/search?q=test&format=json" > /dev/null 2>&1; then
		echo -e "  ${GREEN}[OK]${NC} SearXNG reachable at localhost:36694"
	else
		echo -e "  ${YELLOW}[WARN]${NC} SearXNG not reachable — web search will be unavailable"
	fi

	echo ""
}

count_providers() {
	local count=0
	local list=""

	check_key() {
		local key_name="$1"
		local provider_name="$2"
		if [ -n "${!key_name:-}" ]; then
			count=$((count + 1))
			list="${list}${provider_name}, "
		fi
	}

	check_key "GROQ_API_KEY" "Groq"
	check_key "DEEPSEEK_API_KEY" "DeepSeek"
	check_key "ZAI_API_KEY" "GLM"
	check_key "MISTRAL_API_KEY" "Mistral"
	check_key "ALPACA_API_KEY_ID" "Alpaca"
	check_key "NEWSAPI_KEY" "NewsAPI"

	list="${list%, }"

	echo -e "  ${CYAN}LLM Providers:${NC} ${count}"
	if [ -n "$list" ]; then
		echo -e "  ${CYAN}Available:${NC} ${list}"
	fi
}

# ═══ MAIN ═══
print_header

echo -e "${MAGENTA}━━━ CLEANUP ━━━${NC}"
kill_stale_processes

echo -e "${MAGENTA}━━━ VERIFICATION ━━━${NC}"
check_dependencies

echo -e "${MAGENTA}━━━ LAUNCH ━━━${NC}"
echo -e "  ${CYAN}Dashboard:${NC} http://localhost:${INTEL_PORT}"
count_providers
echo ""
echo -e "  ${GREEN}[START]${NC} Launching Intel Hub..."
echo ""

exec npx tsx src/index.ts "$@"
